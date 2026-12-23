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

test("preloads video metadata before the video is opened", async ({ page }) => {
  await page.goto("/video.html");
  // The video element is created up front, outside of the DOM
  await page.getByTestId("video-2").click();
  await expect(video(page)).toHaveAttribute("preload", "metadata");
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

test("can navigate between images and videos", async ({ page }) => {
  await page.goto("/video.html");
  await page.getByTestId("video-1").click();
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("ArrowRight");
  await expect(video(page)).toBeVisible();
  await expect(media(page)).toHaveCount(1);
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo3.jpg");
  await page.keyboard.press("ArrowLeft");
  await expect(video(page)).toBeVisible();
  await expect(media(page)).toHaveCount(1);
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

test("doesn't autoplay a video with autoplay disabled", async ({ page }) => {
  await page.goto("/video.html");
  await page.getByTestId("video-2").click();
  await expect(video(page)).toBeVisible();
  await settle();
  expect(await playbackState(page)).toStrictEqual({
    currentTime: 0,
    paused: true,
  });
});

test("autoplays a video with autoplay enabled", async ({ page }) => {
  await page.goto("/video.html");
  await page.getByTestId("autoplay-video-1").click();
  await expect(video(page)).toBeVisible();
  /*
   * Playback making progress is the signal to wait for - paused flips to false
   * a moment before currentTime actually starts moving.
   */
  await expect
    .poll(async () => (await playbackState(page)).currentTime)
    .toBeGreaterThan(0);
});

test("mutes a video with muted enabled", async ({ page }) => {
  await page.goto("/video.html");
  await page.getByTestId("autoplay-video-1").click();
  await expect(video(page)).toHaveJSProperty("muted", true);
});

for (const link of ["unmuted-video-1", "unmuted-video-2"]) {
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

test("stays open when clicking the video as soon as it is shown", async ({
  page,
}) => {
  await page.goto("/video.html");
  // The click has to land before the video's transition in has finished
  await page.evaluate(() => {
    const container = document.getElementById("ilb-container");
    if (container === null) {
      return;
    }
    new MutationObserver((_, observer) => {
      const element = container.querySelector("video");
      if (element !== null) {
        observer.disconnect();
        element.click();
      }
    }).observe(container, { childList: true, subtree: true });
    document
      .querySelectorAll<HTMLAnchorElement>('[data-testid="video"] a')
      .item(1)
      .click();
  });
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

test("tells apart two videos in one gallery", async ({ page }) => {
  // Videos used to be looked up by a random id, which a constant Math.random made collide
  await page.addInitScript(() => {
    Math.random = (): number => 0.5;
  });
  await page.goto("/video.html");
  await page.getByTestId("two-videos-2").click();
  expect(await sources(page)).toStrictEqual([
    { src: "images/video.m4v?other", type: "video/mp4" },
  ]);
});
