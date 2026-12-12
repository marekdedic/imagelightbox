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
