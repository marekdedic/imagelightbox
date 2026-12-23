import { expect, test } from "playwright-test-coverage";

import { expectImage, media, settle } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
});

test("shows an activity indicator while the image loads", async ({ page }) => {
  await page.goto("/options.html");
  await page.getByTestId("basic-1").click();
  await expect(page.locator("#ilb-activity-indicator")).toBeVisible();
  await expect(media(page)).toBeVisible();
  // It is taken down again once the image is there
  await expect(page.locator("#ilb-activity-indicator")).toBeHidden();
  await expectImage(page, "images/demo1.jpg");
});

test("shows the overlay", async ({ page }) => {
  await page.goto("/options.html");
  await page.getByTestId("basic-1").click();
  await expect(media(page)).toBeVisible();
  await expectImage(page, "images/demo1.jpg");
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveClass("ilb-overlay");
  await page.getByRole("dialog").dispatchEvent("click");
  await expect(media(page)).toBeHidden();
});

test("can be closed with the close button", async ({ page }) => {
  await page.goto("/options.html");
  await page.getByTestId("basic-1").click();
  await expect(media(page)).toBeVisible();
  await expectImage(page, "images/demo1.jpg");
  await expect(page.getByRole("button", { name: "Close" })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).dispatchEvent("click");
  await expect(media(page)).toBeHidden();
});

test("shows a caption", async ({ page }) => {
  await page.goto("/options.html");
  await page.getByTestId("caption-1").click();
  await expect(media(page)).toBeVisible();
  await expectImage(page, "images/demo1.jpg");
  await expect(page.getByRole("dialog")).toHaveAccessibleDescription(
    "Sunset in Tanzania",
  );
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo2.jpg");
  await expect(page.getByRole("dialog")).toHaveAccessibleDescription("");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo3.jpg");
  await expect(page.getByRole("dialog")).toHaveAccessibleDescription(
    "Just another sunset in Tanzania",
  );
});

test("stays open when clicking the caption", async ({ page }) => {
  await page.goto("/options.html");
  await page.getByTestId("caption-fallback-1").click();
  await expect(media(page)).toBeVisible();
  await expect(page.getByRole("dialog").getByText("A caption")).toBeVisible();
  // The caption sits inside the container, but its clicks must not quit
  await page.getByRole("dialog").getByText("A caption").click();
  await settle();
  await expect(media(page)).toBeVisible();
  await expectImage(page, "images/demo1.jpg");
});

test("clears the caption when there is nothing to fall back on", async ({
  page,
}) => {
  await page.goto("/options.html");
  await page.getByTestId("caption-fallback-1").click();
  await expectImage(page, "images/demo1.jpg");
  await expect(page.getByRole("dialog")).toHaveAccessibleDescription(
    "A caption",
  );
  await page.getByRole("button", { name: "Next image" }).click();
  await expectImage(page, "images/demo2.jpg");
  // The second link has neither a caption attribute nor an image to take an alt from
  await expect(page.getByRole("dialog")).toHaveAccessibleDescription("");
});

test("clears the caption when the next image fails to load", async ({
  page,
}) => {
  await page.route("**/images/demo2.jpg", async (route) => {
    await route.abort();
  });
  await page.goto("/options.html");
  await page.getByTestId("caption-1").click();
  await expectImage(page, "images/demo1.jpg");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleDescription("Sunset in Tanzania");
  await page.keyboard.press("ArrowRight");
  await expect(media(page)).toHaveCount(0);
  await expect(dialog).toHaveAccessibleDescription("");
  await expect(dialog.getByText("Sunset in Tanzania")).toBeHidden();
  await page.keyboard.press("ArrowLeft");
  await expectImage(page, "images/demo1.jpg");
  await expect(dialog).toHaveAccessibleDescription("Sunset in Tanzania");
});

test("keeps the page's button styles out of the lightbox", async ({ page }) => {
  await page.goto("/options.html");
  await page.addStyleTag({
    content:
      "button { padding: 3rem; margin: 3rem; border: 5px solid red; font-size: 3rem; text-transform: uppercase; box-shadow: 0 0 10px red; }",
  });
  await page.getByTestId("navigation-1").click();
  await expectImage(page, "images/demo1.jpg");
  const styles = await page.evaluate(() =>
    [
      "#ilb-arrow-left",
      "#ilb-close-button",
      "#ilb-fullscreen-button",
      ".ilb-navigation button",
    ].map((selector) => {
      const element = document.querySelector(selector);
      if (element === null) {
        return { selector };
      }
      const computed = getComputedStyle(element);
      return {
        boxShadow: computed.boxShadow,
        padding: computed.padding,
        selector,
        textTransform: computed.textTransform,
      };
    }),
  );
  for (const style of styles) {
    expect(style).toStrictEqual({
      boxShadow: "none",
      padding: "0px",
      selector: style.selector,
      textTransform: "none",
    });
  }
  await expect(page.getByRole("button", { name: "Previous image" })).toHaveCSS(
    "border-style",
    "none",
  );
  await expect(page.getByRole("button", { name: "Previous image" })).toHaveCSS(
    "width",
    "64px",
  );
});

test("keeps the buttons' own styles over the reset", async ({ page }) => {
  await page.goto("/options.html");
  await page.getByTestId("basic-1").click();
  await expectImage(page, "images/demo1.jpg");
  // The reset coming after the arrows' styles would leave them unpositioned
  await expect(page.getByRole("button", { name: "Previous image" })).toHaveCSS(
    "position",
    "absolute",
  );
  await expect(page.getByRole("button", { name: "Close" })).toHaveCSS(
    "position",
    "absolute",
  );
});

test("lets the page override the arrows' styles", async ({ page }) => {
  await page.goto("/options.html");
  await page.addStyleTag({ content: ".ilb-arrow { top: 80%; }" });
  await page.getByTestId("basic-1").click();
  await expectImage(page, "images/demo1.jpg");
  const { arrowTop, containerHeight } = await page.evaluate(() => ({
    arrowTop: parseFloat(
      getComputedStyle(document.getElementById("ilb-arrow-left") as Element)
        .top,
    ),
    // Which the arrows are positioned in
    containerHeight:
      document.getElementById("ilb-container")?.clientHeight ?? 0,
  }));
  expect(arrowTop).toBeCloseTo(containerHeight * 0.8, 0);
});

test("fills exactly the viewport", async ({ page }) => {
  await page.goto("/options.html");
  await page.getByTestId("caption-fallback-1").click();
  await expectImage(page, "images/demo1.jpg");
  const viewport = { height: page.viewportSize()?.height, x: 0, y: 0 };
  expect(await page.getByRole("dialog").boundingBox()).toStrictEqual({
    ...viewport,
    width: page.viewportSize()?.width,
  });
  // The caption sits at the bottom edge, so it is the first to be pushed out of view
  const caption = await page
    .getByRole("dialog")
    .getByText("A caption")
    .boundingBox();
  expect((caption?.y ?? Infinity) + (caption?.height ?? 0)).toBe(
    viewport.height,
  );
});
