import type { Page } from "@playwright/test";

import { expect, test } from "playwright-test-coverage";

import { expectImage, settle } from "./helpers";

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

async function open(
  page: Page,
  gallery: string,
  index = 0,
  path = "/",
): Promise<void> {
  await page.goto(path);
  await page.getByTestId(`${gallery}-${(index + 1).toString()}`).click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await settle();
}

test("moves one image forward when tapping the right arrow", async ({
  page,
}) => {
  await open(page, "basic");
  await page.getByRole("button", { name: "Next image" }).tap();
  await settle();
  await expectImage(page, "images/demo2.jpg");
});

test("moves one image back when tapping the left arrow", async ({ page }) => {
  await open(page, "basic", 2);
  await page.getByRole("button", { name: "Previous image" }).tap();
  await settle();
  await expectImage(page, "images/demo2.jpg");
});

test("moves one image forward when tapping the image", async ({ page }) => {
  await open(page, "basic");
  await page.locator("#ilb-image").tap();
  await settle();
  await expectImage(page, "images/demo2.jpg");
});

test("changes the image when tapping a navigation item", async ({ page }) => {
  await open(page, "navigation");
  await page.getByRole("button", { exact: true, name: "Image 3" }).tap();
  await settle();
  await expectImage(page, "images/demo3.jpg");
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

test("stays open when tapping the caption", async ({ page }) => {
  await open(page, "caption-fallback", 0, "/fixtures.html");
  await page.getByRole("dialog").getByText("A caption").tap();
  await settle();
  await expect(page.locator("#ilb-image")).toBeVisible();
});

test("stays open when tapping the fullscreen button", async ({ page }) => {
  await open(page, "basic");
  await page.getByRole("button", { name: "Toggle fullscreen" }).tap();
  await settle();
  await expect(page.locator("#ilb-image")).toBeVisible();
});

test("closes when tapping the background", async ({ page }) => {
  await open(page, "basic");
  await page.getByRole("dialog").tap({ position: { x: 1, y: 1 } });
  await expect(page.locator("#ilb-image")).toBeHidden();
});
