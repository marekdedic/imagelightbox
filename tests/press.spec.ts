import type { Locator, Page } from "@playwright/test";

import { expect, test } from "playwright-test-coverage";

import { expectImage, media, settle, video } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
});

// A corner of the lightbox with nothing but the background
const background = { x: 5, y: 5 };

async function centre(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await locator.boundingBox();
  return {
    x: (box?.x ?? 0) + (box?.width ?? 0) / 2,
    y: (box?.y ?? 0) + (box?.height ?? 0) / 2,
  };
}

async function drag(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
}

async function openCaption(page: Page): Promise<Locator> {
  await page.goto("/options.html");
  await page.getByTestId("caption-1").click();
  await expectImage(page, "images/demo1.jpg");
  await settle();
  return page.getByRole("dialog").getByText("Sunset in Tanzania");
}

test("stays open when a press on the caption is released outside of it", async ({
  page,
}) => {
  const caption = await openCaption(page);
  await drag(page, await centre(caption), background);
  await settle();
  await expectImage(page, "images/demo1.jpg");
  // Only that click is ignored
  await page.mouse.click(background.x, background.y);
  await expect(media(page)).toBeHidden();
});

test("stays open when a press on an arrow is released outside of it", async ({
  page,
}) => {
  await openCaption(page);
  const arrow = page.getByRole("button", { name: "Next image" });
  await drag(page, await centre(arrow), background);
  await settle();
  await expectImage(page, "images/demo1.jpg");
});

for (const [part, fromBottom] of [
  ["picture", 100],
  ["native controls", 10],
] as const) {
  test(`stays open when a press on the ${part} of a video is released outside of it`, async ({
    page,
  }) => {
    await page.goto("/video.html");
    await page.getByTestId("video-2").click();
    await expect(video(page)).toBeVisible();
    await settle();
    const box = await video(page).boundingBox();
    const start = {
      x: (box?.x ?? 0) + (box?.width ?? 0) / 2,
      y: (box?.y ?? 0) + (box?.height ?? 0) - fromBottom,
    };
    await drag(page, start, background);
    await settle();
    await expect(video(page)).toBeVisible();
    await page.mouse.click(background.x, background.y);
    await expect(media(page)).toBeHidden();
  });
}

test("closes when a press on the background is released elsewhere", async ({
  page,
}) => {
  const caption = await openCaption(page);
  await drag(page, background, await centre(caption));
  await expect(media(page)).toBeHidden();
});

test("closes on a click made by a script after a press was dragged out", async ({
  page,
}) => {
  const caption = await openCaption(page);
  await drag(page, await centre(caption), background);
  await page.getByRole("dialog").evaluate((dialog: HTMLElement) => {
    dialog.click();
  });
  await expect(media(page)).toBeHidden();
});
