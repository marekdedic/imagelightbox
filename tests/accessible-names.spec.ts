import type { Page } from "@playwright/test";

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
  await expect(
    container
      .getByRole("group", { name: "Choose an image" })
      .getByRole("button"),
  ).toHaveCount(3);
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
  await expect(
    container.getByRole("group", { name: "Výběr obrázku" }),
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

test("announces an image that takes long to load", async ({ page }) => {
  const release = await holdImage(page, "images/demo2.jpg");
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").nth(1).click();
  await expect(page.getByRole("status")).toHaveText("Loading");
  release();
  await expectImage(page, "images/demo2.jpg");
  await expect(page.getByRole("status")).toHaveText("Image 2 of 3");
});

test("announces loading with the labels option", async ({ page }) => {
  const release = await holdImage(page, "images/demo1.jpg");
  await page.goto("/fixtures.html");
  await page.getByTestId("custom-labels").getByRole("link").first().click();
  await expect(page.getByRole("status")).toHaveText("Načítání");
  release();
  await expectImage(page, "images/demo1.jpg");
});

test("doesn't announce loading for an image that loads at once", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  // Past the delay of the loading announcement
  await new Promise((resolve) => {
    setTimeout(resolve, 1500);
  });
  await expect(page.getByRole("status")).toHaveText("Image 1 of 3");
});

test("doesn't announce loading without the activity indicator", async ({
  page,
}) => {
  const release = await holdImage(page, "images/demo1.jpg");
  await page.goto("/");
  await page.getByTestId("minimal").getByRole("link").first().click();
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
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").nth(1).click();
  await expect(page.getByRole("status")).toHaveText("Loading");
  await expect(page.getByRole("status")).toHaveText("");
});

test("doesn't announce loading while the lightbox closes", async ({ page }) => {
  const release = await holdImage(page, "images/demo2.jpg");
  await page.goto("/fixtures.html");
  // A slow gallery, so that the loading announcement would come during the closing transition
  await page.getByTestId("slow-transition").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await page.evaluate(() => {
    const texts: Array<string> = [];
    const status = document.getElementById("ilb-status");
    if (status !== null) {
      new MutationObserver(() => {
        texts.push(status.textContent);
      }).observe(status, {
        characterData: true,
        childList: true,
        subtree: true,
      });
    }
    (window as unknown as { statusTexts: Array<string> }).statusTexts = texts;
  });
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await expect(page.locator("#ilb-container")).toBeHidden();
  expect(
    await page.evaluate(
      () => (window as unknown as { statusTexts: Array<string> }).statusTexts,
    ),
  ).not.toContain("Loading");
  release();
});
