import { expect, test } from "playwright-test-coverage";

import { expectImage, media, settle } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
});

test("omits all decorations when they are disabled", async ({ page }) => {
  await page.goto("/options.html");
  await page.getByTestId("minimal-1").click();
  await expect(media(page)).toBeVisible();
  await expect(page.locator("#ilb-activity-indicator")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Previous image" }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Next image" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Close" })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Toggle fullscreen" }),
  ).toHaveCount(0);
  await expect(page.getByRole("dialog")).not.toHaveClass("ilb-overlay");
});

test("shows the page behind the image when the overlay is disabled", async ({
  page,
}) => {
  await page.goto("/options.html");
  await page.getByTestId("minimal-1").click();
  await expect(media(page)).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCSS(
    "background-color",
    "rgba(0, 0, 0, 0)",
  );
});

test("stays open on document click when quitOnDocClick is disabled", async ({
  page,
}) => {
  await page.goto("/options.html");
  await page.getByTestId("minimal-1").click();
  await expectImage(page, "images/demo1.jpg");
  await page.getByRole("dialog").dispatchEvent("click");
  await expectImage(page, "images/demo1.jpg");
  // Keyboard navigation still works, so the lightbox is genuinely still open
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo2.jpg");
});

test("quits at both ends of the gallery when quitOnEnd is enabled", async ({
  page,
}) => {
  await page.goto("/options.html");
  await page.getByTestId("basic-1").click();
  await expect(media(page)).toBeVisible();
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo2.jpg");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo3.jpg");
  await page.keyboard.press("ArrowRight");
  await expect(media(page)).toBeHidden();
  await page.getByTestId("basic-1").click();
  await expect(media(page)).toBeVisible();
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("ArrowLeft");
  await expect(media(page)).toBeHidden();
});

test("stays on the only item of a gallery when quitOnEnd is disabled", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const fired: Array<string> = [];
    (window as unknown as { ilbEvents: Array<string> }).ilbEvents = fired;
    for (const type of ["ilb:loaded", "ilb:next", "ilb:previous"]) {
      document.addEventListener(type, () => {
        fired.push(type);
      });
    }
  });
  await page.goto("/options.html");
  await page.getByTestId("single-item").getByRole("link").click();
  await expectImage(page, "images/demo1.jpg");
  await media(page).evaluate((image) => {
    image.dataset["marked"] = "";
  });
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  await settle();
  await expect(media(page)).toHaveAttribute("data-marked");
  expect(
    await page.evaluate(
      () => (window as unknown as { ilbEvents: Array<string> }).ilbEvents,
    ),
  ).toStrictEqual(["ilb:loaded"]);
});

test("quits instead of navigating when quitOnImgClick is enabled", async ({
  page,
}) => {
  await page.goto("/options.html");
  await page.getByTestId("quit-2").click();
  await expectImage(page, "images/demo2.jpg");
  await settle();
  // Without quitOnImgClick, a click on the right third would go to the next image
  await media(page).click({ position: { x: 100, y: 32 } });
  await expect(media(page)).toBeHidden();
});

test("requires a dot before an allowedTypes extension", async ({ page }) => {
  await page.goto("/options.html");
  await page.getByTestId("allowedtypes-extension-1").click();
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("Escape");
  await expect(media(page)).toHaveCount(0);
  await page.getByTestId("allowedtypes-extension-2").click();
  await expect(page).toHaveURL(/images\/notjpg$/u);
  await expect(media(page)).toHaveCount(0);
});

test("ignores the query and the fragment when matching allowedTypes", async ({
  page,
}) => {
  await page.goto("/options.html");
  await page.getByTestId("allowedtypes-extension-3").click();
  await expectImage(page, "images/demo2.jpg?v=2");
  await page.keyboard.press("Escape");
  await expect(media(page)).toHaveCount(0);
  await page.getByTestId("allowedtypes-extension-4").click();
  await expectImage(page, "images/demo3.jpg#a");
  await page.keyboard.press("Escape");
  await expect(media(page)).toHaveCount(0);
  await page.getByTestId("allowedtypes-extension-5").click();
  await expect(page).toHaveURL(/images\/notjpg\?file=demo1\.jpg$/u);
  await expect(media(page)).toHaveCount(0);
});

test("falls back to the defaults of options set to undefined", async ({
  page,
}) => {
  await page.goto("/options.html");
  await page.getByTestId("undefined-options-1").click();
  await expectImage(page, "images/demo1.jpg");
  await expect(page.getByRole("dialog", { name: "Image gallery" })).toHaveCSS(
    "transition-duration",
    "0.25s",
  );
  await page.keyboard.press("Escape");
  await expect(media(page)).toHaveCount(0);
  // The page isn't left inert, so another gallery can be opened
  await page.getByTestId("basic-1").click();
  await expectImage(page, "images/demo1.jpg");
});
