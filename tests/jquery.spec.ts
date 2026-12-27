import { expect, test } from "playwright-test-coverage";

import { clickThroughModal, expectImage, media, settle } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("/jquery.html");
});

test("starts on the first image by default", async ({ page }) => {
  await clickThroughModal(page, ".jquery_start");
  await expectImage(page, "images/demo1.jpg");
});

test("starts on a given image", async ({ page }) => {
  await clickThroughModal(page, ".jquery_start_third");
  await expectImage(page, "images/demo3.jpg");
});

test("ignores starting on an empty jQuery object", async ({ page }) => {
  await clickThroughModal(page, ".jquery_start_empty");
  await settle();
  await expect(media(page)).toHaveCount(0);
  await expect(page.getByRole("dialog")).toBeHidden();
  // The gallery still works normally afterwards
  await clickThroughModal(page, ".jquery_start");
  await expectImage(page, "images/demo1.jpg");
});

test("reports a broken image without calling window.onerror", async ({
  page,
}) => {
  const messages: Array<string> = [];
  page.on("console", (message) => messages.push(message.text()));
  await page.route("**/images/demo1.jpg", async (route) => route.abort());
  await page.evaluate(() => {
    window.onerror = (): void => {
      // eslint-disable-next-line no-console -- Read by the test
      console.log("window.onerror");
    };
  });
  await clickThroughModal(page, ".jquery_start");
  await expect.poll(() => messages).toContain("error.ilb2 jquery-1");
  await settle();
  expect(messages).not.toContain("window.onerror");
});
