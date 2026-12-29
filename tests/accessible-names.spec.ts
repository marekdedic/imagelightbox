import type { Page } from "@playwright/test";

import { expect, test } from "playwright-test-coverage";

import { clickThroughModal, expectImage, media } from "./helpers";

/*
 * Requests for the image are held until the returned function is called, so
 * that it stays loading.
 */
async function holdImage(page: Page, src: string): Promise<() => void> {
  let release: () => void = () => undefined;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(`**/${src}`, async (route) => {
    await released;
    await route.continue();
  });
  return release;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
});

test("names the lightbox and its buttons by default", async ({ page }) => {
  await page.goto("/options.html");
  await page.getByTestId("navigation-1").click();
  await expectImage(page, "images/demo1.jpg");
  const container = page.getByRole("dialog", { name: "Image gallery" });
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
  await expect(
    container
      .getByRole("group", { name: "Choose an image" })
      .getByRole("button"),
  ).toHaveCount(3);
});

test("uses the labels option, keeping the defaults of the labels left out", async ({
  page,
}) => {
  const release = await holdImage(page, "images/demo1.jpg");
  await page.goto("/options.html");
  await page.getByTestId("custom-labels-1").click();
  await expect(page.getByRole("status")).toHaveText("Načítání");
  release();
  await expectImage(page, "images/demo1.jpg");
  await expect(page.getByRole("status")).toHaveText(
    "Obrázek 1 z 2The sun setting behind a tree",
  );
  const container = page.getByRole("dialog", { name: "Galerie" });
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
  await expect(
    container.getByRole("group", { name: "Výběr obrázku" }),
  ).toBeVisible();
});

test("takes the alt text from the thumbnail, then from the caption", async ({
  page,
}) => {
  await page.goto("/options.html");
  await page.getByTestId("alt-text-1").click();
  await expectImage(page, "images/demo1.jpg");
  await expect(media(page)).toHaveAttribute("alt", "A thumbnail alt");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo2.jpg");
  await expect(media(page)).toHaveAttribute("alt", "A caption");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo3.jpg");
  await expect(media(page)).toHaveAttribute("alt", "");
});

test("marks the current navigation dot", async ({ page }) => {
  await page.goto("/options.html");
  await page.getByTestId("navigation-1").click();
  await expectImage(page, "images/demo1.jpg");
  const container = page.getByRole("dialog");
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
  await page.goto("/options.html");
  await page.getByTestId("caption-1").click();
  await expectImage(page, "images/demo1.jpg");
  const status = page.getByRole("status");
  await expect(status).toHaveText("Image 1 of 3The sun setting behind a tree");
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

test("announces the new number of images when some are added to an open gallery", async ({
  page,
}) => {
  await page.goto("/api.html");
  await page.getByTestId("dynamic-3").click();
  const status = page.getByRole("status");
  await expect(status).toHaveText(
    "Image 3 of 3A path through dry grass under a cloudy sky",
  );
  await clickThroughModal(page, ".add_image");
  await expect(status).toHaveText(
    "Image 3 of 4A path through dry grass under a cloudy sky",
  );
});

test("doesn't announce an image that is still loading when others are added", async ({
  page,
}) => {
  const release = await holdImage(page, "images/demo3.jpg");
  await page.goto("/api.html");
  await page.getByTestId("dynamic-3").click();
  const status = page.getByRole("status");
  await expect(status).toHaveText("Loading");
  await clickThroughModal(page, ".add_image");
  await expect(status).toHaveText("Loading");
  release();
  await expect(status).toHaveText(
    "Image 3 of 4A path through dry grass under a cloudy sky",
  );
});

test("leaves a video without a description unnamed", async ({ page }) => {
  await page.goto("/video.html");
  await page.getByTestId("video-description-2").click();
  // Nothing to locate the video by, which is the point
  await expect(page.getByRole("status")).toHaveText("Image 2 of 2");
  expect(
    await page.evaluate(() =>
      document.querySelector("dialog video")?.getAttribute("aria-label"),
    ),
  ).toBeNull();
});

test("doesn't announce loading for an image that loads at once", async ({
  page,
}) => {
  await page.goto("/options.html");
  await page.getByTestId("basic-1").click();
  await expectImage(page, "images/demo1.jpg");
  // Past the delay of the loading announcement
  await new Promise((resolve) => {
    setTimeout(resolve, 1500);
  });
  await expect(page.getByRole("status")).toHaveText(
    "Image 1 of 3The sun setting behind a tree",
  );
});

test("doesn't announce loading without the activity indicator", async ({
  page,
}) => {
  const release = await holdImage(page, "images/demo1.jpg");
  await page.goto("/options.html");
  await page.getByTestId("minimal-1").click();
  await new Promise((resolve) => {
    setTimeout(resolve, 1500);
  });
  await expect(page.getByRole("status")).toHaveText("");
  release();
  await expectImage(page, "images/demo1.jpg");
});

test("stops announcing loading when the image fails", async ({ page }) => {
  await page.route("**/images/demo2.jpg", async (route) => {
    await new Promise((resolve) => {
      setTimeout(resolve, 1500);
    });
    await route.abort();
  });
  await page.goto("/options.html");
  await page.getByTestId("basic-2").click();
  await expect(page.getByRole("status")).toHaveText("Loading");
  await expect(page.getByRole("status")).toHaveText("");
});
