import type { Page } from "@playwright/test";

import { expect, test } from "playwright-test-coverage";

import { expectImage, media, settle, video } from "./helpers";

const playbackState = async (page: Page): Promise<PlaybackState> =>
  await video(page).evaluate((element: HTMLVideoElement) => ({
    currentTime: element.currentTime,
    paused: element.paused,
  }));

interface PlaybackState {
  currentTime: number;
  paused: boolean;
}

async function sources(
  page: Page,
): Promise<Array<{ src: string | null; type: string | null }>> {
  return video(page).evaluate((element) =>
    Array.from(element.getElementsByTagName("source"), (source) => ({
      src: source.getAttribute("src"),
      type: source.getAttribute("type"),
    })),
  );
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
});

test("shows a video instead of an image", async ({ page }) => {
  await page.goto("/video.html");
  await page.getByTestId("video-2").click();
  await expect(video(page)).toBeVisible();
  await expect(video(page)).toHaveAttribute("controls", "controls");
  expect(await sources(page)).toStrictEqual([
    { src: "images/video.m4v?video", type: "video/mp4" },
  ]);
});

test("leaves controls and loop off when they are set to false", async ({
  page,
}) => {
  await page.goto("/video.html");
  await page.getByTestId("controls-off-video-1").click();
  await expect(video(page)).toBeVisible();
  await expect(video(page)).toHaveJSProperty("controls", false);
  await expect(video(page)).toHaveJSProperty("loop", false);
});

test("leaves controls and loop off when they are set to the string false", async ({
  page,
}) => {
  await page.goto("/video.html");
  await page.getByTestId("controls-off-video-2").click();
  await expect(video(page)).toBeVisible();
  await expect(video(page)).toHaveJSProperty("controls", false);
  await expect(video(page)).toHaveJSProperty("loop", false);
});

test("leaves controls and loop off when they are set to null", async ({
  page,
}) => {
  await page.goto("/video.html");
  await page.getByTestId("controls-off-video-3").click();
  await expect(video(page)).toBeVisible();
  await expect(video(page)).toHaveJSProperty("controls", false);
  await expect(video(page)).toHaveJSProperty("loop", false);
});

test("leaves out attributes that are set to null", async ({ page }) => {
  await page.goto("/video.html");
  await page.getByTestId("null-attributes-video-1").click();
  await expect(video(page)).toBeVisible();
  await expect(video(page)).not.toHaveAttribute("poster");
  await expect(video(page)).toHaveAttribute("preload", "metadata");
});

test("leaves out attributes of a source that are set to null", async ({
  page,
}) => {
  await page.goto("/video.html");
  await page.getByTestId("null-attributes-video-2").click();
  await expect(video(page)).toBeVisible();
  await expect(video(page)).not.toHaveAttribute("src");
  expect(await sources(page)).toStrictEqual([
    { src: "images/video.m4v?null-type", type: null },
  ]);
});

// The videos are created up front together, so by the time this one is answered, one with preload none would have been requested too. Not requestfinished, as the browser may cancel the request once it has the metadata.
async function gotoAfterVideosPreloaded(page: Page): Promise<void> {
  const preloaded = page.waitForResponse((response) =>
    response.url().endsWith("m4v?src"),
  );
  await page.goto("/video.html");
  await preloaded;
}

test("doesn't load a video with preload none before it is opened", async ({
  browserName,
  page,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- A browser limitation, not a failure of the lightbox
  test.skip(
    browserName === "webkit",
    "Playwright's WebKit sends an empty request even for a video with preload none outside of the lightbox",
  );
  const requested: Array<string> = [];
  page.on("request", (request) => {
    requested.push(request.url());
  });
  await gotoAfterVideosPreloaded(page);
  expect(
    requested.filter((url) => url.includes("m4v?preload-none")),
  ).toStrictEqual([]);
});

test("shows a video with preload none once it is opened", async ({ page }) => {
  await page.goto("/video.html");
  await page.getByTestId("preload-none-video-2").click();
  await expect(video(page)).toBeVisible();
  await expect(video(page)).toHaveAttribute("preload", "metadata");
});

test("loads a video with preload none when it is next", async ({ page }) => {
  await gotoAfterVideosPreloaded(page);
  const videoRequested = page.waitForRequest((request) =>
    request.url().endsWith("m4v?preload-none"),
  );
  await page.getByTestId("preload-none-video-1").click();
  await expectImage(page, "images/demo1.jpg?preload-none");
  await videoRequested;
});

test("leaves the arrow keys to a focused video", async ({ page }) => {
  await page.goto("/video.html");
  await page.getByTestId("video-2").click();
  await expect(video(page)).toBeVisible();
  await video(page).focus();
  await page.keyboard.press("ArrowRight");
  await settle();
  await expect(video(page)).toBeVisible();
  await expect(media(page)).toHaveCount(1);
  await video(page).blur();
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo3.jpg");
});

test("navigates with the arrow keys from a focused video without controls", async ({
  page,
}) => {
  await page.goto("/video.html");
  await page.getByTestId("video-2").click();
  await expect(video(page)).toBeVisible();
  await video(page).evaluate((element: HTMLVideoElement) => {
    element.controls = false;
    element.tabIndex = 0;
  });
  await video(page).focus();
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo3.jpg");
});

test("closes on escape from a focused video", async ({ page }) => {
  await page.goto("/video.html");
  await page.getByTestId("video-2").click();
  await expect(video(page)).toBeVisible();
  await video(page).focus();
  await page.keyboard.press("Escape");
  await expect(media(page)).toHaveCount(0);
});

test("reuses the same preloaded video element", async ({ page }) => {
  await page.goto("/video.html");
  await page.getByTestId("video-2").click();
  await expect(video(page)).toBeVisible();
  await video(page).evaluate((element) => {
    element.dataset["ilbTestMarker"] = "marked";
  });
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo3.jpg");
  await page.keyboard.press("ArrowLeft");
  await expect(video(page)).toHaveAttribute("data-ilb-test-marker", "marked");
});

for (const link of ["video-2", "autoplay-off-video-1"]) {
  test(`doesn't autoplay a video with autoplay disabled (${link})`, async ({
    page,
  }) => {
    await page.goto("/video.html");
    await page.getByTestId(link).click();
    await expect(video(page)).toBeVisible();
    await settle();
    expect(await playbackState(page)).toStrictEqual({
      currentTime: 0,
      paused: true,
    });
  });
}

for (const link of ["autoplay-video-1", "autoplay-video-2"]) {
  test(`autoplays a video with autoplay enabled (${link})`, async ({
    page,
  }) => {
    await page.goto("/video.html");
    await page.getByTestId(link).click();
    await expect(video(page)).toBeVisible();
    /*
     * Playback making progress is the signal to wait for - paused flips to false
     * a moment before currentTime actually starts moving.
     */
    await expect
      .poll(async () => (await playbackState(page)).currentTime)
      .toBeGreaterThan(0);
  });
}

test("handles autoplay blocked by the browser", async ({ page }) => {
  const errors: Array<string> = [];
  page.on("pageerror", (error) => {
    errors.push(error.message);
  });
  // The browsers run by Playwright don't all block autoplay
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = async (): Promise<void> =>
      Promise.reject(new DOMException("Autoplay blocked", "NotAllowedError"));
  });
  await page.goto("/video.html");
  await page.getByTestId("autoplay-video-1").click();
  await expect(video(page)).toBeVisible();
  await settle();
  await expect(video(page)).toHaveJSProperty("paused", true);
  expect(errors).toStrictEqual([]);
});

test("mutes a video with muted enabled", async ({ page }) => {
  await page.goto("/video.html");
  await page.getByTestId("autoplay-video-1").click();
  await expect(video(page)).toHaveJSProperty("muted", true);
});

for (const link of ["unmuted-video-1", "unmuted-video-2", "unmuted-video-3"]) {
  test(`doesn't mute a video with muted disabled (${link})`, async ({
    page,
  }) => {
    await page.goto("/video.html");
    await page.getByTestId(link).click();
    await expect(video(page)).toHaveJSProperty("muted", false);
  });
}

test("stays open when clicking the video", async ({ page }) => {
  await page.goto("/video.html");
  await page.getByTestId("video-2").click();
  await expect(video(page)).toBeVisible();
  await settle();
  await video(page).click();
  await settle();
  await expect(video(page)).toBeVisible();
});

test("opens a video link given to two galleries", async ({ page }) => {
  await page.goto("/video.html");
  await page.getByTestId("shared-video-1").click();
  expect(await sources(page)).toStrictEqual([
    { src: "images/video.m4v", type: "video/mp4" },
  ]);
});
