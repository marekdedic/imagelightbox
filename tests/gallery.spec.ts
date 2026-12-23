import { expect, test } from "playwright-test-coverage";

import { expectImage, media } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
});

test("can add images dynamically", async ({ page }) => {
  await page.goto("/api.html");
  await page.getByRole("button", { name: "Add another image" }).click();
  await expect(page.getByTestId("dynamic-4")).toBeVisible();
  await page.getByTestId("dynamic-4").click();
  await expect(media(page)).toBeVisible();
  await expectImage(page, "images/demo4.jpg");
});

test("uses srcset and sizes for responsive images", async ({ page }) => {
  await page.goto("/options.html");
  await page.getByTestId("responsive-1").click();
  await expect(media(page)).toBeVisible();
  await expect(media(page)).toHaveAttribute("srcset", "images/demo1.jpg 1200w");
  await expect(media(page)).toHaveAttribute(
    "sizes",
    "(min-width: 30px) 1200px",
  );
  // Responsive images have no href to fall back on
  await expect(media(page)).toHaveAttribute("src", "");
});
