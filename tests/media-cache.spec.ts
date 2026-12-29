import type { Page } from "@playwright/test";

import { expect, test } from "playwright-test-coverage";

import { clickThroughModal, expectImage, media } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
});

async function expectMark(page: Page, name: string | null): Promise<void> {
  expect(
    await media(page).evaluate((element) => element.dataset["mark"] ?? null),
  ).toBe(name);
}

async function mark(page: Page, name: string): Promise<void> {
  await media(page).evaluate((element, value) => {
    element.dataset["mark"] = value;
  }, name);
}

test("keeps the most recently shown images and drops older ones", async ({
  page,
}) => {
  await page.goto("/options.html");
  await page.getByTestId("cached-images-1").click();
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

test("keeps no images with cachedImages set to 0", async ({ page }) => {
  await page.goto("/options.html");
  await page.getByTestId("uncached-images-1").click();
  await expectImage(page, "images/demo1.jpg");
  await mark(page, "first");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo2.jpg");
  await page.keyboard.press("ArrowLeft");
  await expectImage(page, "images/demo1.jpg");
  await expectMark(page, null);
});

test("loads a failed image again when it is shown again", async ({ page }) => {
  let requests = 0;
  await page.route("**/images/demo4.jpg?retried", async (route) => {
    requests++;
    await (requests === 1 ? route.abort() : route.continue());
  });
  await page.goto("/options.html");
  const errors = await page.evaluateHandle(() => {
    const fired: Array<string> = [];
    document.addEventListener("ilb:error", () => {
      fired.push("ilb:error");
    });
    return fired;
  });
  await page.getByTestId("cached-images-4").click();
  await expect
    .poll(async () => errors.jsonValue())
    .toStrictEqual(["ilb:error"]);
  await page.keyboard.press("ArrowLeft");
  await expectImage(page, "images/demo3.jpg?cached");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo4.jpg?retried");
  await expect(media(page)).toHaveCSS("opacity", "1");
  expect(requests).toBe(2);
});

test("preloads the first image from the last one when quitOnEnd is disabled", async ({
  page,
}) => {
  await page.goto("/options.html");
  const firstHref = await page.getByTestId("quit-1").getAttribute("href");
  const preloaded = page.waitForRequest((request) =>
    request.url().endsWith(`/${firstHref ?? ""}`),
  );
  await page.getByTestId("quit-3").click();
  await preloaded;
  await expectImage(page, "images/demo3.jpg");
});

test("preloads an image added after the last one while that is open", async ({
  page,
}) => {
  await page.goto("/api.html");
  await page.getByTestId("dynamic-3").click();
  await expect(page.getByRole("status")).toContainText("Image 3 of 3");
  const preloaded = page.waitForRequest("**/images/demo4.jpg");
  await clickThroughModal(page, ".add_image");
  await preloaded;
  await expectImage(page, "images/demo3.jpg");
});
