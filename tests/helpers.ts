import { expect, type Locator, type Page } from "@playwright/test";

type Outcome = "fail" | "load";

interface WithEvents {
  ilbEvents: Array<string>;
}

/**
 * The container is a modal dialog, so while the lightbox is open the page behind
 * it is inert and its buttons cannot be clicked for real. Clicking them from a
 * script stands in for the surrounding application driving the lightbox.
 */
export async function clickThroughModal(
  page: Page,
  selector: string,
): Promise<void> {
  await page.evaluate((target) => {
    document.querySelector<HTMLButtonElement>(target)?.click();
  }, selector);
}

// Waits for the outgoing image or video to be gone as well
export async function expectImage(page: Page, src: string): Promise<void> {
  await expect
    .poll(async () =>
      media(page).evaluateAll((elements) =>
        elements.map((element) => element.getAttribute("src")),
      ),
    )
    .toStrictEqual([src]);
}

/**
 * The activity indicator is removed once the image or video has transitioned in
 * and can be swiped. Needs a gallery with `activity`, and the image to have been
 * opened or changed already.
 */
export async function expectShown(page: Page): Promise<void> {
  await expect(page.locator("#ilb-activity-indicator")).toHaveCount(0);
}

/**
 * Requests for the image are held until the returned function is called, so
 * that the lightbox can be driven while the image is still loading.
 */
export async function holdImage(
  page: Page,
  src: string,
): Promise<(outcome?: Outcome) => void> {
  let release: (outcome?: Outcome) => void = () => undefined;
  const released = new Promise<Outcome>((resolve) => {
    release = (outcome = "load"): void => {
      resolve(outcome);
    };
  });
  await page.route(`**/${src}`, async (route) => {
    if ((await released) === "load") {
      await route.continue();
    } else {
      await route.abort();
    }
  });
  return release;
}

/**
 * The images in the lightbox, of which there are two during a transition, as
 * the outgoing one stays until it finishes. One that nothing describes has an
 * empty alt, and with it the presentation role.
 */
export function image(page: Page): Locator {
  const dialog = lightbox(page);
  return dialog
    .getByRole("img", { includeHidden: true })
    .or(dialog.getByRole("presentation", { includeHidden: true }));
}

export function media(page: Page): Locator {
  return image(page).or(video(page));
}

/**
 * The quit gallery is used because it has quitOnEnd disabled, so a swipe in
 * either direction from the middle image stays inside the gallery.
 */
export async function openMiddleImage(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.getByTestId("quit-2").click();
  await expectImage(page, "images/demo2.jpg");
  await expectShown(page);
}

/**
 * Stands in for the browser moving to history entries with the given URLs, one
 * after another in the same task, which a real Back or Forward cannot do.
 */
export async function popTo(page: Page, ...urls: Array<string>): Promise<void> {
  await page.evaluate((targets) => {
    for (const target of targets) {
      window.history.replaceState(null, "", target);
      window.dispatchEvent(new PopStateEvent("popstate"));
    }
  }, urls);
}

export async function recordedEvents(page: Page): Promise<Array<string>> {
  return page.evaluate(() => (window as unknown as WithEvents).ilbEvents);
}

/**
 * Records the types of the given events from the next navigation on, to be read
 * by `recordedEvents`. They are recorded while capturing, so that an event comes
 * before those that its listeners lead to.
 */
export async function recordEvents(
  page: Page,
  types: Array<string>,
): Promise<void> {
  await page.addInitScript((recordedTypes) => {
    const events: Array<string> = [];
    (window as unknown as WithEvents).ilbEvents = events;
    for (const type of recordedTypes) {
      window.addEventListener(
        type,
        () => {
          events.push(type);
        },
        true,
      );
    }
  }, types);
}

/**
 * Stands in for a navigation that swaps the body, such as that of Turbo. Of the
 * old one, only the element with the test id is kept, with its listeners.
 */
export async function replaceBody(page: Page, kept: string): Promise<void> {
  await page.getByTestId(kept).evaluate((element) => {
    const body = document.createElement("body");
    body.append(element);
    document.body.replaceWith(body);
  });
}

/**
 * Only for what nothing signals: that something doesn't happen, or that the next
 * image has been preloaded.
 */
export async function settle(duration = 500): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, duration);
  });
}

/**
 * A video has no role, so it is located by the description that all the
 * videos of the test pages share, except for those testing the description itself.
 */
export function video(page: Page): Locator {
  return lightbox(page).getByLabel("A lake at sunset");
}

// Even while closed, so that media left behind in it is found as well
function lightbox(page: Page): Locator {
  return page.getByRole("dialog", { includeHidden: true });
}
