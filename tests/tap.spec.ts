import type { Page } from "@playwright/test";

import { expect, test } from "playwright-test-coverage";

import { expectImage, media, settle } from "./helpers";

/*
 * Real taps, unlike synthetic touch events, are followed by the compatibility
 * click the browser dispatches, which is what a tap handler can fire twice on.
 */
test.use({ hasTouch: true });

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
});

async function open(page: Page, gallery: string, index = 0): Promise<void> {
  await page.goto("/options.html");
  await page.getByTestId(`${gallery}-${(index + 1).toString()}`).click();
  await expect(media(page)).toBeVisible();
  await settle();
}

test("moves one image forward when tapping the image", async ({ page }) => {
  await open(page, "basic");
  await media(page).tap();
  await settle();
  await expectImage(page, "images/demo2.jpg");
});

test("stays open when tapping the navigation strip", async ({ page }) => {
  await open(page, "navigation");
  // Halfway between the strip's edge and its first button
  const position = await page
    .getByRole("group", { name: "Choose an image" })
    .evaluate((strip) => {
      const stripBox = strip.getBoundingClientRect();
      const buttonBox = strip.children[0].getBoundingClientRect();
      return {
        x: (buttonBox.left - stripBox.left) / 2,
        y: buttonBox.top - stripBox.top + buttonBox.height / 2,
      };
    });
  // Fails loudly instead of tapping a button if the strip ever loses its padding
  expect(position.x).toBeGreaterThan(0);
  await page.getByRole("group", { name: "Choose an image" }).tap({ position });
  await settle();
  await expectImage(page, "images/demo1.jpg");
});
