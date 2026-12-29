import type { Page } from "@playwright/test";

import { expect, test } from "playwright-test-coverage";

import { expectImage, media } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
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
  await new Promise((resolve) => {
    setTimeout(resolve, 1500);
  });
  await expect(page.getByRole("dialog")).toHaveAccessibleDescription(
    "A caption",
  );
});

for (const [gallery, description] of [
  ["slow-transition", "while it fades out"],
  // Any gallery that closes at once under test
  ["no-keyboard", "once it is closed"],
]) {
  test(`keeps a lightbox closed straight after opening faded out ${description}`, async ({
    page,
  }) => {
    // In one go, so that the lightbox is closed before it starts fading in
    await page.evaluate((name) => {
      document
        .querySelector<HTMLAnchorElement>(`a[data-imagelightbox="${name}"]`)
        ?.click();
      document.getElementById("ilb-container")?.click();
    }, gallery);
    // Past the start of the fade-in
    await new Promise((resolve) => {
      setTimeout(resolve, 200);
    });
    expect(
      await page
        .getByRole("dialog", { includeHidden: true })
        .evaluate((container) => container.style.opacity),
    ).toBe("0");
  });
}

for (const [reducedMotion, duration] of [
  ["no-preference", "1s"],
  ["reduce", "0s"],
] as const) {
  test(`fades the buttons on hover for the animation speed, with reduced motion set to ${reducedMotion}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await page.getByTestId("slow-transition-1").click();
    await expectImage(page, "images/demo1.jpg");
    await expect(page.getByRole("button", { name: "Close" })).toHaveCSS(
      "transition-duration",
      duration,
    );
    await expect(page.getByRole("button", { name: "Next image" })).toHaveCSS(
      "transition-duration",
      duration,
    );
  });
}

test("doesn't animate when the user prefers reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByTestId("slow-transition-1").click();
  await expectImage(page, "images/demo1.jpg");
  await expect(media(page)).toHaveCSS("transition-duration", "0s, 0s");
  await expect(page.getByRole("dialog")).toHaveCSS("transition-duration", "0s");
  await page.keyboard.press("ArrowRight");
  // At once, not after the second the gallery is set to
  await expectImage(page, "images/demo2.jpg");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden({ timeout: 500 });
});

test("animates again once the user no longer prefers reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByTestId("slow-transition-1").click();
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByTestId("slow-transition-1").click();
  await expectImage(page, "images/demo1.jpg");
  await expect(media(page)).toHaveCSS("transition-duration", "1s, 1s");
});

test("stops the activity indicator pulsing when the user prefers reduced motion", async ({
  page,
}) => {
  let release: () => void = () => undefined;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  // Held, so that the activity indicator stays up
  await page.route("**/images/demo1.jpg", async (route) => {
    await released;
    await route.continue();
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByTestId("slow-transition-1").click();
  await expect(page.locator("#ilb-activity-indicator div")).toHaveCSS(
    "animation-name",
    "none",
  );
  release();
  await expectImage(page, "images/demo1.jpg");
});
