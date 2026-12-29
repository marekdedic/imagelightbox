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

test("can be navigated and closed through its methods, which fire jQuery events", async ({
  page,
}) => {
  const events: Array<string> = [];
  page.on("console", (message) => {
    if (message.text().includes(".ilb2")) {
      events.push(message.text());
    }
  });
  await clickThroughModal(page, ".jquery_start");
  await expectImage(page, "images/demo1.jpg");
  await clickThroughModal(page, ".jquery_next");
  await expectImage(page, "images/demo2.jpg");
  await clickThroughModal(page, ".jquery_previous");
  await expectImage(page, "images/demo1.jpg");
  await clickThroughModal(page, ".jquery_quit");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect
    .poll(() => events)
    .toStrictEqual([
      "start.ilb2 jquery-1",
      "loaded.ilb2",
      "next.ilb2 jquery-2",
      "loaded.ilb2",
      "previous.ilb2 jquery-1",
      "loaded.ilb2",
      "quit.ilb2",
    ]);
});

test("opens images added to it", async ({ page }) => {
  await page.getByTestId("jquery-history-1").click();
  await expectImage(page, "images/demo1.jpg");
});

test("can open history links", async ({ page }) => {
  await page.goto(
    "/jquery.html?imageLightboxIndex=1&imageLightboxSet=jquery-history",
  );
  await expectImage(page, "images/demo2.jpg");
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
