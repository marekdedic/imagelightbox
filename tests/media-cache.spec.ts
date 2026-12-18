import type { Page } from "@playwright/test";

import { expect, test } from "playwright-test-coverage";

import { expectImage } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
});

async function expectMark(page: Page, name: string | null): Promise<void> {
  expect(
    await page
      .locator("#ilb-image")
      .evaluate((element) => element.dataset["mark"] ?? null),
  ).toBe(name);
}

async function mark(page: Page, name: string): Promise<void> {
  await page.locator("#ilb-image").evaluate((element, value) => {
    element.dataset["mark"] = value;
  }, name);
}

test("keeps the most recently shown images and drops older ones", async ({
  page,
}) => {
  await page.goto("/fixtures.html");
  await page.getByTestId("cached-images").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg?cached");
  await mark(page, "first");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo2.jpg?cached");
  await mark(page, "second");
  // The cap is 2, so showing a third image drops the first
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo3.jpg?cached");
  await page.keyboard.press("ArrowLeft");
  await expectImage(page, "images/demo2.jpg?cached");
  await expectMark(page, "second");
  await page.keyboard.press("ArrowLeft");
  await expectImage(page, "images/demo1.jpg?cached");
  await expectMark(page, null);
});

for (const gallery of ["uncached-images", "negative-cache"]) {
  test(`keeps no images with cachedImages in ${gallery}`, async ({ page }) => {
    await page.goto("/fixtures.html");
    await page.getByTestId(gallery).getByRole("link").first().click();
    await expectImage(page, "images/demo1.jpg");
    await mark(page, "first");
    await page.keyboard.press("ArrowRight");
    await expectImage(page, "images/demo2.jpg");
    await page.keyboard.press("ArrowLeft");
    await expectImage(page, "images/demo1.jpg");
    await expectMark(page, null);
  });
}

test("loads a failed image again when it is shown again", async ({ page }) => {
  let requests = 0;
  await page.route("**/images/demo4.jpg?retried", async (route) => {
    requests++;
    await (requests === 1 ? route.abort() : route.continue());
  });
  await page.goto("/fixtures.html");
  const errors = await page.evaluateHandle(() => {
    const fired: Array<string> = [];
    document.addEventListener("ilb:error", () => {
      fired.push("ilb:error");
    });
    return fired;
  });
  await page.getByTestId("cached-images").getByRole("link").nth(3).click();
  await expect
    .poll(async () => errors.jsonValue())
    .toStrictEqual(["ilb:error"]);
  await page.keyboard.press("ArrowLeft");
  await expectImage(page, "images/demo3.jpg?cached");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo4.jpg?retried");
  await expect(page.locator("#ilb-image")).toHaveCSS("opacity", "1");
  expect(requests).toBe(2);
});
