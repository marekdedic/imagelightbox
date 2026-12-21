import { expect, test } from "playwright-test-coverage";

import { currentImage, expectImage } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
});

test("names the buttons by default", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("navigation").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  const container = page.locator("#ilb-container");
  await expect(container.getByRole("button", { name: "Close" })).toBeVisible();
  await expect(
    container.getByRole("button", { name: "Previous image" }),
  ).toBeVisible();
  await expect(
    container.getByRole("button", { name: "Next image" }),
  ).toBeVisible();
  await expect(
    container.getByRole("button", { name: "Toggle fullscreen" }),
  ).toBeVisible();
  await expect(
    container.getByRole("button", { exact: true, name: "Image 1" }),
  ).toBeVisible();
  await expect(
    container.getByRole("button", { exact: true, name: "Image 3" }),
  ).toBeVisible();
});

test("names the buttons with the labels option, keeping the defaults of the labels left out", async ({
  page,
}) => {
  await page.goto("/fixtures.html");
  await page.getByTestId("custom-labels").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  const container = page.locator("#ilb-container");
  await expect(container.getByRole("button", { name: "Zavřít" })).toBeVisible();
  await expect(container.getByRole("button", { name: "Další" })).toBeVisible();
  await expect(
    container.getByRole("button", { name: "Previous image" }),
  ).toBeVisible();
  await expect(
    container.getByRole("button", { name: "Toggle fullscreen" }),
  ).toBeVisible();
  await expect(
    container.getByRole("button", { exact: true, name: "Obrázek 2" }),
  ).toBeVisible();
});

test("takes the alt text from the thumbnail first", async ({ page }) => {
  await page.goto("/fixtures.html");
  await page.getByTestId("alt-text").getByRole("link").nth(0).click();
  await expectImage(page, "images/demo1.jpg");
  await expect(currentImage(page)).toHaveAttribute("alt", "A thumbnail alt");
});

test("takes the alt text from the caption when the thumbnail has none", async ({
  page,
}) => {
  await page.goto("/fixtures.html");
  await page.getByTestId("alt-text").getByRole("link").nth(1).click();
  await expectImage(page, "images/demo2.jpg");
  await expect(currentImage(page)).toHaveAttribute("alt", "A caption");
});

test("leaves the alt text empty when there is nothing to take it from", async ({
  page,
}) => {
  await page.goto("/fixtures.html");
  await page.getByTestId("alt-text").getByRole("link").nth(2).click();
  await expectImage(page, "images/demo3.jpg");
  await expect(currentImage(page)).toHaveAttribute("alt", "");
});

test("names the lightbox", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await expect(
    page.getByRole("dialog", { name: "Image gallery" }),
  ).toBeVisible();
});

test("names the lightbox with the labels option", async ({ page }) => {
  await page.goto("/fixtures.html");
  await page.getByTestId("custom-labels").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await expect(page.getByRole("dialog", { name: "Galerie" })).toBeVisible();
});

test("describes the lightbox by the caption", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("caption").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  const dialog = page.getByRole("dialog", { name: "Image gallery" });
  await expect(dialog).toHaveAccessibleDescription("Sunset in Tanzania");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo2.jpg");
  // The second image has no caption to fall back on, so its caption is taken down
  await expect(page.locator("#ilb-caption")).toHaveCount(0);
  await expect(dialog).toHaveAccessibleDescription("");
});

test("marks the current navigation dot", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("navigation").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  const container = page.locator("#ilb-container");
  const first = container.getByRole("button", { exact: true, name: "Image 1" });
  const second = container.getByRole("button", {
    exact: true,
    name: "Image 2",
  });
  await expect(first).toHaveAttribute("aria-current", "true");
  await expect(second).not.toHaveAttribute("aria-current");
  await second.click();
  await expectImage(page, "images/demo2.jpg");
  await expect(first).not.toHaveAttribute("aria-current");
  await expect(second).toHaveAttribute("aria-current", "true");
});

test("announces the position and description of each image", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("caption").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  const status = page.getByRole("status");
  await expect(status).toHaveText("Image 1 of 3Sunset in Tanzania");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo2.jpg");
  // Nothing describes the second image
  await expect(status).toHaveText("Image 2 of 3");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo3.jpg");
  await expect(status).toHaveText(
    "Image 3 of 3Just another sunset in Tanzania",
  );
});

test("announces the position with the labels option", async ({ page }) => {
  await page.goto("/fixtures.html");
  await page.getByTestId("custom-labels").getByRole("link").nth(1).click();
  await expectImage(page, "images/demo2.jpg");
  await expect(page.getByRole("status")).toHaveText("Obrázek 2 z 2");
});

test("tells that the links open a dialog", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByTestId("basic").getByRole("link").first(),
  ).toHaveAttribute("aria-haspopup", "dialog");
});

test("names a video by its description", async ({ page }) => {
  await page.goto("/fixtures.html");
  await page.getByTestId("video-description").locator("a").first().click();
  await expect(page.getByRole("dialog").locator("video")).toHaveAttribute(
    "aria-label",
    "A video thumbnail alt",
  );
});

test("leaves a video without a description unnamed", async ({ page }) => {
  await page.goto("/");
  // A video link has no href, so it has no link role
  await page.getByTestId("video").locator("a").nth(1).click();
  await expect(page.locator("video#ilb-image")).toBeVisible();
  await expect(page.locator("video#ilb-image")).not.toHaveAttribute(
    "aria-label",
  );
});
