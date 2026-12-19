import type { Page } from "@playwright/test";

import { expect, test } from "playwright-test-coverage";

import { settle } from "./helpers";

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
  await expect(page.locator("#ilb-image")).toHaveCount(0);
  // The lightbox is still usable afterwards
  await page.keyboard.press("Escape");
  await expect(page.locator("#ilb-container")).toBeHidden();
}

async function failVideo(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as unknown as { ilbSource: Element }).ilbSource.dispatchEvent(
      new Event("error"),
    );
  });
}

/*
 * The video never finishes loading, and failVideo fails it with a synthetic
 * error on its source. Failing a request held by page.route instead isn't
 * reported by Chromium once the lightbox has been opened and closed, though a
 * real connection dropped at that point is.
 */
async function holdVideo(page: Page): Promise<void> {
  await page.addInitScript(() => {
    // eslint-disable-next-line @typescript-eslint/unbound-method -- It is called with its this below
    const { setAttribute } = HTMLSourceElement.prototype;
    HTMLSourceElement.prototype.setAttribute = function (
      this: HTMLSourceElement,
      name: string,
      value: string,
    ): void {
      (window as unknown as { ilbSource: Element }).ilbSource = this;
      setAttribute.call(this, name, value);
    };
  });
  await page.route(
    (url) => url.pathname.endsWith("/images/video.m4v") && url.search === "",
    () => undefined,
  );
}

test("doesn't report an error for a video that loads", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("video").locator("a").nth(1).click();
  await expect(page.locator("video#ilb-image")).toBeVisible();
  await settle();
  expect(await errors(page)).toStrictEqual([]);
});

test("reports a video whose sources fail to load", async ({ page }) => {
  await blockVideo(page, "");
  await page.goto("/");
  await page.getByTestId("video").locator("a").nth(1).click();
  await expect
    .poll(async () => errors(page))
    .toStrictEqual(["VIDEO false video/1"]);
  await expectFailedVideo(page);
  // Each time the video is opened, as it is requested again
  await page.getByTestId("video").locator("a").nth(1).click();
  await expect
    .poll(async () => errors(page))
    .toStrictEqual(["VIDEO false video/1", "VIDEO false video/1"]);
  await expectFailedVideo(page);
});

test("loads a failed video again when it is opened again", async ({ page }) => {
  let failing = true;
  await page.route(
    (url) => url.pathname.endsWith("/images/video.m4v") && url.search === "",
    async (route) => {
      await (failing ? route.abort() : route.continue());
    },
  );
  const preloadFailed = page.waitForEvent("requestfailed");
  await page.goto("/");
  await preloadFailed;
  failing = false;
  await page.getByTestId("video").locator("a").nth(1).click();
  await expect(page.locator("video#ilb-image")).toBeVisible();
  await settle();
  expect(await errors(page)).toStrictEqual([]);
});

// A listener may move the lightbox on, so it must not hear of the error before the lightbox has taken the video on
test("reports an already failed video only once it is the current item", async ({
  page,
}) => {
  await blockVideo(page, "");
  const preloadFailed = page.waitForEvent("requestfailed");
  await page.goto("/");
  await preloadFailed;
  await page.getByTestId("video").locator("a").nth(1).click();
  await expect
    .poll(async () => events(page))
    .toStrictEqual(["ilb:start", "ilb:error"]);
  await page.keyboard.press("Escape");
  await expect(page.locator("#ilb-container")).toBeHidden();
  await page.getByTestId("video").locator("a").first().click();
  await expect(page.locator("img#ilb-image")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect
    .poll(async () => events(page))
    .toStrictEqual([
      "ilb:start",
      "ilb:error",
      "ilb:start",
      "ilb:next",
      "ilb:error",
    ]);
});

test("reports a video that fails while opened twice only once", async ({
  page,
}) => {
  await holdVideo(page);
  // The held video would hold up the load event
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByTestId("video").locator("a").nth(1).click();
  await page.keyboard.press("Escape");
  await expect(page.locator("#ilb-container")).toBeHidden();
  await page.getByTestId("video").locator("a").nth(1).click();
  await failVideo(page);
  await expect
    .poll(async () => errors(page))
    .toStrictEqual(["VIDEO false video/1"]);
  await settle();
  expect(await errors(page)).toStrictEqual(["VIDEO false video/1"]);
  await expectFailedVideo(page);
});

test("keeps the indicator of the item an error listener moves on to", async ({
  page,
}) => {
  await blockVideo(page, "");
  // The next image never loads, so its indicator has to stay up
  await page.route("**/images/demo3.jpg", () => undefined);
  await page.addInitScript(() => {
    document.addEventListener("ilb:error", () => {
      document.dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowRight" }));
    });
  });
  await page.goto("/");
  await page.getByTestId("video").locator("a").nth(1).click();
  await expect
    .poll(async () => events(page))
    .toStrictEqual(["ilb:start", "ilb:error", "ilb:next"]);
  await settle();
  await expect(page.locator("#ilb-activity-indicator")).toBeVisible();
});

test("reports a video given by src that fails to load", async ({ page }) => {
  await blockVideo(page, "?src");
  await page.goto("/fixtures.html");
  await page.getByTestId("src-video").locator("a").click();
  await expect
    .poll(async () => errors(page))
    .toStrictEqual(["VIDEO false src-video/0"]);
  await expectFailedVideo(page);
});

test("reports a video with preload none that fails to load", async ({
  page,
}) => {
  await blockVideo(page, "?preload-none-missing");
  await page.goto("/fixtures.html");
  await page.getByTestId("preload-none-video").locator("a").nth(2).click();
  await expect
    .poll(async () => errors(page))
    .toStrictEqual(["VIDEO false preload-none-video/2"]);
  await expectFailedVideo(page);
});

test("shows a video whose first source fails", async ({ page }) => {
  await blockVideo(page, "?broken");
  await page.goto("/fixtures.html");
  await page.getByTestId("fallback-source-video").locator("a").click();
  await expect(page.locator("video#ilb-image")).toBeVisible();
  await settle();
  expect(await errors(page)).toStrictEqual([]);
});

test("doesn't load the href of a video link as an image", async ({ page }) => {
  const requested: Array<string> = [];
  page.on("request", (request) => {
    requested.push(request.url());
  });
  await page.goto("/fixtures.html");
  // The video is next, so it would be preloaded as an image
  await page.getByTestId("video-with-href").locator("a").first().click();
  await expect(page.locator("img#ilb-image")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("video#ilb-image")).toBeVisible();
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
  await page.goto("/fixtures.html");
  await page.getByTestId("malformed-video").locator("a").first().click();
  await expect(page.locator("img#ilb-image")).toBeVisible();
  expect(pageErrors).toStrictEqual([]);
  // What was applied before the options turned out malformed isn't loaded
  expect(requested.filter((url) => /partial|bad-key/u.test(url))).toStrictEqual(
    [],
  );
});

for (const [index, kind] of [
  [1, "invalid JSON"],
  [2, "options that aren't an object"],
  [3, "an attribute of the wrong type"],
  [4, "a source with an invalid attribute name"],
  [5, "no source"],
  [6, "an empty list of sources"],
] as const) {
  test(`reports a video with ${kind}`, async ({ page }) => {
    await page.goto("/fixtures.html");
    await page.getByTestId("malformed-video").locator("a").nth(index).click();
    await expect
      .poll(async () => errors(page))
      .toStrictEqual([`VIDEO false malformed-video/${index.toString()}`]);
    await expectFailedVideo(page);
  });
}
