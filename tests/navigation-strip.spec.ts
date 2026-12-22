import type { Locator, Page } from "@playwright/test";

import { expect, test } from "playwright-test-coverage";

import { clickThroughModal, expectImage, media, settle } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
});

function item(page: Page, imageNumber: number): Locator {
  return page.getByRole("button", {
    exact: true,
    name: `Image ${imageNumber.toString()}`,
  });
}

function items(page: Page): Locator {
  return page.getByRole("button", { name: /^Image \d+$/u });
}

test("can be controlled with the navigation", async ({ page }) => {
  await page.goto("/options.html");
  await page.getByTestId("navigation-1").click();
  await expect(media(page)).toBeVisible();
  await expectImage(page, "images/demo1.jpg");
  await expect(item(page, 1)).toBeVisible();
  await expect(item(page, 2)).toBeVisible();
  await expect(item(page, 3)).toBeVisible();
  await item(page, 3).click();
  await expectImage(page, "images/demo3.jpg");
  await item(page, 2).click();
  await expectImage(page, "images/demo2.jpg");
  // Clicking the already active item changes nothing
  await item(page, 2).click();
  await expect(media(page)).toBeVisible();
  await expectImage(page, "images/demo2.jpg");
});

test("keeps the navigation strip intact across reopening", async ({ page }) => {
  await page.goto("/options.html");
  await page.getByTestId("navigation-1").click();
  await expectImage(page, "images/demo1.jpg");
  await expect(items(page)).toHaveCount(3);
  await page.keyboard.press("Escape");
  await expect(media(page)).toBeHidden();
  await expect(items(page)).toHaveCount(0);
  // Reopening must neither lose the items nor duplicate them
  await page.getByTestId("navigation-2").click();
  await expectImage(page, "images/demo2.jpg");
  await expect(items(page)).toHaveCount(3);
  await expect(item(page, 2)).toHaveClass(/ilb-navigation-active/u);
  await item(page, 3).click();
  await expectImage(page, "images/demo3.jpg");
});

test("doesn't show navigation items from an unrelated gallery", async ({
  page,
}) => {
  await page.goto("/api.html");
  await page.getByTestId("dynamic-navigation-1").click();
  await expectImage(page, "images/demo1.jpg");
  await expect(items(page)).toHaveCount(2);
  /*
   * The plain dynamic gallery is a separate instance with navigation disabled,
   * so adding an image to it must not touch the open gallery's strip.
   */
  await clickThroughModal(page, ".add_image");
  await expect(page.getByTestId("dynamic").getByRole("link")).toHaveCount(4);
  await expect(items(page)).toHaveCount(2);
});

test("shows a navigation item for an image added while closed", async ({
  page,
}) => {
  await page.goto("/api.html");
  await expect(items(page)).toHaveCount(0);
  await page
    .getByRole("button", { name: "Add image to the navigation gallery" })
    .click();
  await page.getByTestId("dynamic-navigation-1").click();
  await expectImage(page, "images/demo1.jpg");
  await expect(items(page)).toHaveCount(3);
  await item(page, 3).click();
  await expectImage(page, "images/demo3.jpg");
});

test("updates the navigation strip for an image added while open", async ({
  page,
}) => {
  await page.goto("/api.html");
  await page.getByTestId("dynamic-navigation-1").click();
  await expectImage(page, "images/demo1.jpg");
  await expect(items(page)).toHaveCount(2);
  await clickThroughModal(page, ".add_image_navigation");
  await expect(items(page)).toHaveCount(3);
  await settle();
  // The newly added item has to actually navigate to the new image
  await item(page, 3).click();
  await expectImage(page, "images/demo3.jpg");
  await expect(item(page, 3)).toHaveClass(/ilb-navigation-active/u);
});

test("ignores links repeated within one array", async ({ page }) => {
  await page.goto("/api.html");
  await page.getByTestId("repeated-1").click();
  await expectImage(page, "images/demo1.jpg");
  await expect(items(page)).toHaveCount(2);
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo2.jpg");
  await clickThroughModal(page, ".add_image_repeated");
  await expect(items(page)).toHaveCount(3);
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo3.jpg");
});
