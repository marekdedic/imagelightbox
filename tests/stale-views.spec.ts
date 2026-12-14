import type { Page } from "@playwright/test";

import { expect, test } from "playwright-test-coverage";

import { currentImage, expectImage, settle } from "./helpers";

type Outcome = "fail" | "load";

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
  await page.addInitScript(() => {
    const fired: Array<string> = [];
    (window as unknown as { ilbEvents: Array<string> }).ilbEvents = fired;
    for (const type of ["ilb:error", "ilb:loaded", "ilb:quit"]) {
      document.addEventListener(type, () => {
        fired.push(type);
      });
    }
  });
});

async function clickImage(page: Page, side: "left" | "right"): Promise<void> {
  const box = await currentImage(page).boundingBox();
  if (box === null) {
    throw new Error("The image is not displayed");
  }
  await currentImage(page).click({
    position: { x: side === "left" ? 5 : box.width - 5, y: box.height / 2 },
  });
}

async function events(page: Page): Promise<Array<string>> {
  return page.evaluate(
    () => (window as unknown as { ilbEvents: Array<string> }).ilbEvents,
  );
}

/*
 * Requests for the image are held until the returned function is called, so
 * that the lightbox can be driven while the image is still loading.
 */
async function holdImage(
  page: Page,
  src: string,
): Promise<(outcome: Outcome) => void> {
  let release: (outcome: Outcome) => void = () => undefined;
  const released = new Promise<Outcome>((resolve) => {
    release = resolve;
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

async function openProgrammatic(page: Page, index: number): Promise<void> {
  await page.getByTestId("programmatic").getByRole("link").nth(index).click();
}

test("ignores an image that loads after the lightbox moved past it", async ({
  page,
}) => {
  const release = await holdImage(page, "images/demo2.jpg");
  await page.goto("/fixtures.html");
  await openProgrammatic(page, 0);
  await expectImage(page, "images/demo1.jpg");
  await settle();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo3.jpg");
  await settle();
  release("load");
  await settle();
  await expectImage(page, "images/demo3.jpg");
  await expect
    .poll(async () => events(page))
    .toStrictEqual(["ilb:loaded", "ilb:loaded"]);
  // A second set of click handlers would go back two images
  await clickImage(page, "left");
  await expectImage(page, "images/demo2.jpg");
});

test("ignores an image that fails after the lightbox moved past it", async ({
  page,
}) => {
  const releaseSecond = await holdImage(page, "images/demo2.jpg");
  const releaseThird = await holdImage(page, "images/demo3.jpg");
  await page.goto("/fixtures.html");
  await openProgrammatic(page, 0);
  await expectImage(page, "images/demo1.jpg");
  await settle();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const failed = page.waitForEvent("requestfailed", (request) =>
    request.url().endsWith("images/demo2.jpg"),
  );
  releaseSecond("fail");
  // Otherwise the image could fail only after the check below
  await failed;
  await settle();
  // The third image is still loading
  await expect(page.locator("#ilb-activity-indicator")).toBeVisible();
  expect(await events(page)).toStrictEqual(["ilb:loaded"]);
  releaseThird("load");
  await expectImage(page, "images/demo3.jpg");
  await expect
    .poll(async () => events(page))
    .toStrictEqual(["ilb:loaded", "ilb:loaded"]);
  // It is requested again, and reported once it fails as the current item
  await page.keyboard.press("ArrowLeft");
  await expect
    .poll(async () => events(page))
    .toStrictEqual(["ilb:loaded", "ilb:loaded", "ilb:error"]);
  await expect(page.locator("#ilb-activity-indicator")).toBeHidden();
});

test("ignores an image of a closed gallery that fails while another one is open", async ({
  page,
}) => {
  const releaseClosed = await holdImage(page, "images/demo3.jpg");
  const releaseOpen = await holdImage(page, "images/demo1.jpg");
  await page.goto("/fixtures.html");
  await openProgrammatic(page, 2);
  await page.keyboard.press("Escape");
  await expect(page.locator("#ilb-container")).toBeHidden();
  await page.getByTestId("no-keyboard").getByRole("link").first().click();
  const failed = page.waitForEvent("requestfailed", (request) =>
    request.url().endsWith("images/demo3.jpg"),
  );
  releaseClosed("fail");
  // Otherwise the image could fail only after the check below
  await failed;
  await settle();
  await expect(page.locator("#ilb-activity-indicator")).toBeVisible();
  expect(await events(page)).toStrictEqual(["ilb:quit"]);
  releaseOpen("load");
  await expectImage(page, "images/demo1.jpg");
  await expect
    .poll(async () => events(page))
    .toStrictEqual(["ilb:quit", "ilb:loaded"]);
});

test("ignores an image that loads after its gallery was closed and reopened", async ({
  page,
}) => {
  const release = await holdImage(page, "images/demo3.jpg");
  await page.goto("/fixtures.html");
  await openProgrammatic(page, 2);
  await page.keyboard.press("Escape");
  await expect(page.locator("#ilb-container")).toBeHidden();
  await openProgrammatic(page, 0);
  await expectImage(page, "images/demo1.jpg");
  await settle();
  release("load");
  await settle();
  await expectImage(page, "images/demo1.jpg");
  await expect
    .poll(async () => events(page))
    .toStrictEqual(["ilb:quit", "ilb:loaded"]);
  // A second set of click handlers would skip the second image
  await clickImage(page, "right");
  await expectImage(page, "images/demo2.jpg");
});

test("ignores an image that the lightbox moved past while adding it", async ({
  page,
}) => {
  const release = await holdImage(page, "images/demo2.jpg");
  await page.goto("/fixtures.html");
  // The image is transitioned in 50 ms after it is added, so this runs before that
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      if (document.querySelector(".ilb-image-container") !== null) {
        observer.disconnect();
        document.dispatchEvent(
          new KeyboardEvent("keyup", { key: "ArrowRight" }),
        );
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await openProgrammatic(page, 0);
  await settle();
  await expect(page.locator("#ilb-activity-indicator")).toBeVisible();
  await expect.poll(async () => events(page)).toStrictEqual([]);
  release("load");
  await expectImage(page, "images/demo2.jpg");
  await expect.poll(async () => events(page)).toStrictEqual(["ilb:loaded"]);
});

test("ignores an image that the lightbox moved past while transitioning it in", async ({
  page,
}) => {
  const release = await holdImage(page, "images/demo2.jpg");
  await page.goto("/fixtures.html");
  await page.evaluate(() => {
    document.addEventListener(
      "ilb:loaded",
      () => {
        document.dispatchEvent(
          new KeyboardEvent("keyup", { key: "ArrowRight" }),
        );
      },
      { once: true },
    );
  });
  await openProgrammatic(page, 0);
  await settle();
  await expect(page.locator("#ilb-activity-indicator")).toBeVisible();
  release("load");
  await expectImage(page, "images/demo2.jpg");
});

/*
 * Both gestures are dispatched in one task, so that the second one reaches the
 * outgoing image before its transition out has finished.
 */
test("keeps navigating on a second click on the outgoing image", async ({
  page,
}) => {
  await page.goto("/fixtures.html");
  await openProgrammatic(page, 0);
  await expectImage(page, "images/demo1.jpg");
  await settle();
  await page.evaluate(() => {
    const image = document.getElementById("ilb-image");
    if (image === null) {
      return;
    }
    const { right, top } = image.getBoundingClientRect();
    for (let i = 0; i < 2; i++) {
      image.dispatchEvent(
        new MouseEvent("click", {
          bubbles: true,
          clientX: right - 5,
          clientY: top + 5,
        }),
      );
    }
  });
  await expectImage(page, "images/demo3.jpg");
  await settle();
  await expect(page.locator("#ilb-container")).toBeVisible();
  expect(await events(page)).not.toContain("ilb:quit");
});

test("keeps navigating on a second swipe on the outgoing image", async ({
  page,
}) => {
  await page.goto("/fixtures.html");
  await openProgrammatic(page, 0);
  await expectImage(page, "images/demo1.jpg");
  await settle();
  await page.evaluate(() => {
    const image = document.getElementById("ilb-image");
    // Synthetic pointers aren't on the screen, and capturing one throws
    if (image !== null) {
      image.setPointerCapture = (): void => undefined;
    }
    for (let i = 0; i < 2; i++) {
      for (const [type, x] of [
        ["pointerdown", 300],
        ["pointermove", 100],
        ["pointerup", 100],
      ] as const) {
        image?.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            clientX: x,
            isPrimary: true,
            pointerId: 1,
            pointerType: "touch",
          }),
        );
      }
    }
  });
  await expectImage(page, "images/demo3.jpg");
  await settle();
  await expect(page.locator("#ilb-container")).toBeVisible();
  expect(await events(page)).not.toContain("ilb:quit");
});

test("ignores the shown image loading again", async ({ page }) => {
  await page.goto("/fixtures.html");
  await openProgrammatic(page, 0);
  await expectImage(page, "images/demo1.jpg");
  await settle();
  // Stands in for the image switching to another srcset candidate, which browsers don't do reliably on a resize
  await page.evaluate(() => {
    document.getElementById("ilb-image")?.dispatchEvent(new Event("load"));
  });
  await settle();
  expect(await events(page)).toStrictEqual(["ilb:loaded"]);
  // A second set of click handlers would go forward two images
  await clickImage(page, "right");
  await expectImage(page, "images/demo2.jpg");
});

test("shows an image that loads another srcset candidate after failing", async ({
  browserName,
  page,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- A browser limitation, not a failure of the lightbox
  test.skip(
    browserName === "webkit",
    "WebKit doesn't select another candidate for an image that failed",
  );
  await page.route("**/images/demo1.jpg?narrow", async (route) => {
    await route.abort();
  });
  await page.setViewportSize({ height: 600, width: 200 });
  await page.goto("/fixtures.html");
  await page.getByTestId("srcset-fallback").getByRole("link").click();
  await expect.poll(async () => events(page)).toStrictEqual(["ilb:error"]);
  await expect(page.locator("#ilb-activity-indicator")).toBeHidden();
  await page.setViewportSize({ height: 600, width: 1800 });
  await expect(currentImage(page)).toBeVisible();
  await expect
    .poll(async () => events(page))
    .toStrictEqual(["ilb:error", "ilb:loaded"]);
});

test("doesn't report a failure overtaken by a load", async ({ page }) => {
  // The request never finishes, so the outcome comes only from the synthetic events below
  await page.route("**/images/demo1.jpg", () => undefined);
  await page.addInitScript(() => {
    // eslint-disable-next-line @typescript-eslint/unbound-method -- It is called with its this below
    const { setAttribute } = HTMLImageElement.prototype;
    HTMLImageElement.prototype.setAttribute = function (
      this: HTMLImageElement,
      name: string,
      value: string,
    ): void {
      if (name === "src" && value === "images/demo1.jpg") {
        (window as unknown as { ilbImage: Element }).ilbImage = this;
      }
      setAttribute.call(this, name, value);
    };
  });
  await page.goto("/fixtures.html", { waitUntil: "domcontentloaded" });
  await openProgrammatic(page, 0);
  // Both within one task, before the lightbox handles either
  await page.evaluate(() => {
    const image = (window as unknown as { ilbImage: Element }).ilbImage;
    image.dispatchEvent(new Event("error"));
    image.dispatchEvent(new Event("load"));
  });
  await expect.poll(async () => events(page)).toStrictEqual(["ilb:loaded"]);
  await settle();
  expect(await events(page)).toStrictEqual(["ilb:loaded"]);
});
