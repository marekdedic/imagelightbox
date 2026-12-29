import type { Page } from "@playwright/test";

import { expect, test } from "playwright-test-coverage";

import { image, media, settle, video } from "./helpers";

interface WithErrors {
  ilbErrors: Array<string>;
  ilbEvents: Array<string>;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
  await page.addInitScript(() => {
    const reported: Array<string> = [];
    const fired: Array<string> = [];
    (window as unknown as WithErrors).ilbErrors = reported;
    (window as unknown as WithErrors).ilbEvents = fired;
    document.addEventListener("ilb:error", (e) => {
      const { anchor, target } = (
        e as CustomEvent<{ anchor: HTMLAnchorElement; target: Element }>
      ).detail;
      const set = anchor.dataset["imagelightbox"] ?? "";
      const index = Array.from(
        document.querySelectorAll(`a[data-imagelightbox="${set}"]`),
      ).indexOf(anchor);
      reported.push(
        `${target.tagName} ${target.isConnected.toString()} ${set}/${index.toString()}`,
      );
    });
    for (const type of ["ilb:error", "ilb:next", "ilb:start"]) {
      document.addEventListener(type, () => {
        fired.push(type);
      });
    }
  });
});

// The video starts loading when the page is set up, so this has to come before page.goto
async function blockVideo(page: Page, search: string): Promise<void> {
  await page.route(
    (url) =>
      url.pathname.endsWith("/images/video.m4v") && url.search === search,
    async (route) => {
      await route.abort();
    },
  );
}

async function errors(page: Page): Promise<Array<string>> {
  return page.evaluate(() => (window as unknown as WithErrors).ilbErrors);
}

async function events(page: Page): Promise<Array<string>> {
  return page.evaluate(() => (window as unknown as WithErrors).ilbEvents);
}

async function expectFailedVideo(page: Page): Promise<void> {
  await expect(page.locator("#ilb-activity-indicator")).toBeHidden();
  await expect(media(page)).toHaveCount(0);
  // The lightbox is still usable afterwards
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
}

test("reports a video whose sources fail to load", async ({ page }) => {
  await blockVideo(page, "?video");
  await page.goto("/video.html");
  await page.getByTestId("video-2").click();
  await expect
    .poll(async () => errors(page))
    .toStrictEqual(["VIDEO false video/1"]);
  await expectFailedVideo(page);
  // Each time the video is opened, as it is requested again
  await page.getByTestId("video-2").click();
  await expect
    .poll(async () => errors(page))
    .toStrictEqual(["VIDEO false video/1", "VIDEO false video/1"]);
  await expectFailedVideo(page);
});

test("loads a failed video again when it is opened again", async ({ page }) => {
  let failing = true;
  await page.route(
    (url) =>
      url.pathname.endsWith("/images/video.m4v") && url.search === "?video",
    async (route) => {
      await (failing ? route.abort() : route.continue());
    },
  );
  const preloadFailed = page.waitForEvent("requestfailed", (request) =>
    request.url().endsWith("m4v?video"),
  );
  await page.goto("/video.html");
  await preloadFailed;
  failing = false;
  await page.getByTestId("video-2").click();
  await expect(video(page)).toBeVisible();
  await settle();
  expect(await errors(page)).toStrictEqual([]);
});

test("keeps the indicator of the item an error listener moves on to", async ({
  page,
}) => {
  await blockVideo(page, "?video");
  // The next image never loads, so its indicator has to stay up
  await page.route("**/images/demo3.jpg", () => undefined);
  await page.addInitScript(() => {
    document.addEventListener("ilb:error", () => {
      for (const type of ["keydown", "keyup"]) {
        document.dispatchEvent(new KeyboardEvent(type, { key: "ArrowRight" }));
      }
    });
  });
  await page.goto("/video.html");
  await page.getByTestId("video-2").click();
  await expect
    .poll(async () => events(page))
    .toStrictEqual(["ilb:start", "ilb:error", "ilb:next"]);
  await settle();
  await expect(page.locator("#ilb-activity-indicator")).toBeVisible();
});

test("reports a video given by src that fails to load", async ({ page }) => {
  await blockVideo(page, "?src");
  await page.goto("/video.html");
  await page.getByTestId("src-video-1").click();
  await expect
    .poll(async () => errors(page))
    .toStrictEqual(["VIDEO false src-video/0"]);
  await expectFailedVideo(page);
});

test("reports a video with preload none that fails to load", async ({
  page,
}) => {
  await blockVideo(page, "?preload-none-missing");
  await page.goto("/video.html");
  await page.getByTestId("preload-none-video-3").click();
  await expect
    .poll(async () => errors(page))
    .toStrictEqual(["VIDEO false preload-none-video/2"]);
  await expectFailedVideo(page);
});

test("shows a video whose first source fails", async ({ page }) => {
  await blockVideo(page, "?broken");
  await page.goto("/video.html");
  await page.getByTestId("fallback-source-video-1").click();
  await expect(video(page)).toBeVisible();
  await settle();
  expect(await errors(page)).toStrictEqual([]);
});

test("doesn't load the href of a video link as an image", async ({ page }) => {
  const requested: Array<string> = [];
  page.on("request", (request) => {
    requested.push(request.url());
  });
  await page.goto("/video.html");
  // The video is next, so it would be preloaded as an image
  await page.getByTestId("video-with-href-1").click();
  await expect(image(page)).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(video(page)).toBeVisible();
  await settle();
  expect(requested.filter((url) => url.includes("video-href"))).toStrictEqual(
    [],
  );
  expect(await errors(page)).toStrictEqual([]);
});

test("sets up a gallery with a video with malformed options", async ({
  page,
}) => {
  const requested: Array<string> = [];
  page.on("request", (request) => {
    requested.push(request.url());
  });
  const pageErrors: Array<Error> = [];
  page.on("pageerror", (error) => {
    pageErrors.push(error);
  });
  await page.goto("/video.html");
  await page.getByTestId("malformed-video-1").click();
  await expect(image(page)).toBeVisible();
  expect(pageErrors).toStrictEqual([]);
  // What was applied before the options turned out malformed isn't loaded
  expect(requested.filter((url) => url.includes("partial"))).toStrictEqual([]);
});

for (const [index, kind] of [
  [1, "invalid JSON"],
  [2, "an attribute of the wrong type"],
  [3, "no source"],
] as const) {
  test(`reports a video with ${kind}`, async ({ page }) => {
    await page.goto("/video.html");
    await page.getByTestId(`malformed-video-${(index + 1).toString()}`).click();
    await expect
      .poll(async () => errors(page))
      .toStrictEqual([`VIDEO false malformed-video/${index.toString()}`]);
    await expectFailedVideo(page);
  });
}
