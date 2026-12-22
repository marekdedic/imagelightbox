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

test("doesn't add the same image to a gallery twice", async ({ page }) => {
  await page.goto("/api.html");
  await page.getByRole("button", { name: "Add another image" }).click();
  await expect(page.getByTestId("dynamic-4")).toBeVisible();
  await page.getByTestId("dynamic-1").click();
  await expectImage(page, "images/demo1.jpg");
  /*
   * `addImages` was called with the pre-existing links as well, so if they were
   * added again the gallery would hold seven images instead of four.
   */
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo2.jpg");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo3.jpg");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo4.jpg");
  await page.keyboard.press("ArrowRight");
  await expect(media(page)).toBeHidden();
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

test("survives a gallery whose selector matches nothing", async ({ page }) => {
  const errors: Array<string> = [];
  page.on("pageerror", (error) => {
    errors.push(error.message);
  });
  await page.goto("/api.html");
  // The empty gallery is constructed on load, so the rest only works if it did not throw
  await page.getByTestId("programmatic-1").click();
  await expectImage(page, "images/demo1.jpg");
  expect(errors).toStrictEqual([]);
});
