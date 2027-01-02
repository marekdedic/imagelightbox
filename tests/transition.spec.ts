import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { expectImage, holdImage, media, settle } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("/options.html");
});

/*
 * By coordinates, as a locator click waits for the image to stop moving. All
 * the images are the same size, so the point is on whichever one is on top. The
 * default offset is clear of the activity indicator in the middle.
 */
async function clickRightOfCentre(page: Page, offset = 100): Promise<void> {
  const viewport = page.viewportSize();
  if (viewport === null) {
    throw new Error("The page has no viewport");
  }
  await page.mouse.click(viewport.width / 2 + offset, viewport.height / 2);
}

async function imageBox(
  page: Page,
): Promise<{ height: number; width: number; x: number; y: number }> {
  const box = await media(page).boundingBox();
  if (box === null) {
    throw new Error("The image is not displayed");
  }
  return box;
}

test("navigates twice on a quick double click", async ({ page }) => {
  await page.getByTestId("slow-transition-1").click();
  await expect(media(page)).toHaveCSS("opacity", "1");
  await clickRightOfCentre(page);
  await expect(media(page)).toHaveCount(2);
  await clickRightOfCentre(page);
  await expectImage(page, "images/demo3.jpg");
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("navigates on a click through the activity indicator", async ({
  page,
}) => {
  await page.getByTestId("slow-transition-1").click();
  await expect(media(page)).toHaveCSS("opacity", "1");
  await page.keyboard.press("ArrowRight");
  await expect(media(page)).toHaveCount(2);
  await expect(page.locator("#ilb-activity-indicator")).toBeVisible();
  await clickRightOfCentre(page, 0);
  await expectImage(page, "images/demo3.jpg");
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("splits a click on a sliding image by where it comes to rest", async ({
  page,
}) => {
  await page.getByTestId("slow-transition-1").click();
  await expect(media(page)).toHaveCSS("opacity", "1");
  const box = await imageBox(page);
  await page.keyboard.press("ArrowRight");
  await expect(media(page)).toHaveCount(2);
  // Just right of the boundary at rest, but left of it on the image still sliding in from the right
  await page.mouse.click(box.x + box.width / 3 + 30, box.y + box.height / 2);
  await expectImage(page, "images/demo3.jpg");
});

test("keeps a caption set while the previous one fades out", async ({
  page,
}) => {
  const loaded = page.evaluate(
    async () =>
      new Promise<void>((resolve) => {
        document.addEventListener(
          "ilb:loaded",
          () => {
            resolve();
          },
          { once: true },
        );
      }),
  );
  await page.getByTestId("slow-caption-1").click();
  // The first image has set its empty caption, which is now fading out
  await loaded;
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("dialog")).toHaveAccessibleDescription(
    "A caption",
  );
  // Past the fade-out of the first image's empty caption
  await settle(1500);
  await expect(page.getByRole("dialog")).toHaveAccessibleDescription(
    "A caption",
  );
});

test("keeps a lightbox closed straight after opening faded out", async ({
  page,
}) => {
  // In one go, so that the lightbox is closed before it starts fading in
  await page.evaluate(() => {
    document
      .querySelector<HTMLAnchorElement>(
        'a[data-imagelightbox="slow-transition"]',
      )
      ?.click();
    document.getElementById("ilb-container")?.click();
  });
  // Past the start of the fade-in
  await settle(200);
  expect(
    await page
      .getByRole("dialog", { includeHidden: true })
      .evaluate((container) => container.style.opacity),
  ).toBe("0");
});

test("fades the buttons on hover for the animation speed", async ({ page }) => {
  await page.getByTestId("slow-transition-1").click();
  await expectImage(page, "images/demo1.jpg");
  await expect(page.getByRole("button", { name: "Close" })).toHaveCSS(
    "transition-duration",
    "1s",
  );
});

test("doesn't animate when the user prefers reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByTestId("slow-transition-1").click();
  await expectImage(page, "images/demo1.jpg");
  await expect(media(page)).toHaveCSS("transition-duration", "0s, 0s");
  await expect(page.getByRole("dialog")).toHaveCSS("transition-duration", "0s");
  await expect(page.getByRole("button", { name: "Close" })).toHaveCSS(
    "transition-duration",
    "0s",
  );
  await page.keyboard.press("ArrowRight");
  // At once, not after the second the gallery is set to
  await expectImage(page, "images/demo2.jpg");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden({ timeout: 500 });
});

test("stops the activity indicator pulsing when the user prefers reduced motion", async ({
  page,
}) => {
  // So that the activity indicator stays up
  const release = await holdImage(page, "images/demo1.jpg");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByTestId("slow-transition-1").click();
  await expect(page.locator("#ilb-activity-indicator div")).toHaveCSS(
    "animation-name",
    "none",
  );
  release();
  await expectImage(page, "images/demo1.jpg");
});

test.describe("fades in", () => {
  test("the lightbox", async ({ page }) => {
    expect(
      await page
        .getByTestId("slow-transition-1")
        .evaluate((link: HTMLElement) => {
          link.click();
          return document
            .getElementById("ilb-container")
            ?.getAnimations()
            .map(
              (animation) => (animation as CSSTransition).transitionProperty,
            );
        }),
    ).toStrictEqual(["opacity"]);
  });

  test("the caption", async ({ page }) => {
    expect(
      await page.getByTestId("slow-caption-2").evaluate(
        async (link: HTMLElement) =>
          new Promise((resolve) => {
            document.addEventListener("ilb:loaded", () => {
              resolve(
                document
                  .getElementById("ilb-caption")
                  ?.getAnimations()
                  .map(
                    (animation) =>
                      (animation as CSSTransition).transitionProperty,
                  ),
              );
            });
            link.click();
          }),
      ),
    ).toStrictEqual(["opacity"]);
  });
});
