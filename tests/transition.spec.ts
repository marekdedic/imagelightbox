import type { Page } from "@playwright/test";

import { expect, test } from "playwright-test-coverage";

import { expectImage } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
  await page.goto("/fixtures.html");
});

/*
 * By coordinates, as a locator click waits for the image to stop moving. All
 * the images are the same size, so the point is on whichever one is on top,
 * and clear of the activity indicator in the middle.
 */
async function clickRightOfCentre(page: Page): Promise<void> {
  const viewport = page.viewportSize();
  if (viewport === null) {
    throw new Error("The page has no viewport");
  }
  await page.mouse.click(viewport.width / 2 + 100, viewport.height / 2);
}

async function imageBox(
  page: Page,
): Promise<{ height: number; width: number; x: number; y: number }> {
  const box = await page.locator("#ilb-image").boundingBox();
  if (box === null) {
    throw new Error("The image is not displayed");
  }
  return box;
}

test("navigates on a click while the image is transitioning in on open", async ({
  page,
}) => {
  await page.getByTestId("slow-transition").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toBeAttached();
  await clickRightOfCentre(page);
  await expectImage(page, "images/demo2.jpg");
  await expect(page.locator("#ilb-container")).toBeVisible();
});

test("navigates twice on a quick double click", async ({ page }) => {
  await page.getByTestId("slow-transition").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toHaveCSS("opacity", "1");
  await clickRightOfCentre(page);
  await expect(page.locator("#ilb-image")).toHaveCount(2);
  await clickRightOfCentre(page);
  await expectImage(page, "images/demo3.jpg");
  await expect(page.locator("#ilb-container")).toBeVisible();
});

test("splits a click on a sliding image by where it comes to rest", async ({
  page,
}) => {
  await page.getByTestId("slow-transition").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toHaveCSS("opacity", "1");
  const box = await imageBox(page);
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#ilb-image")).toHaveCount(2);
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
  await page.getByTestId("slow-caption").getByRole("link").first().click();
  // The first image has set its empty caption, which is now fading out
  await loaded;
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#ilb-caption")).toHaveText("A caption");
  // Past the fade-out of the first image's empty caption
  await new Promise((resolve) => {
    setTimeout(resolve, 1500);
  });
  await expect(page.locator("#ilb-caption")).toHaveText("A caption");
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
        .locator("#ilb-container")
        .evaluate((container) => container.style.opacity),
    ).toBe("0");
  });
}
