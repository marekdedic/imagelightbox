import type { Page } from "@playwright/test";

import { expect, test } from "playwright-test-coverage";

interface FullscreenRecorder {
  ilbFullscreenCalls: Array<string>;
  ilbGrantExit: (() => void) | null;
  ilbGrantFullscreen: (() => void) | null;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
});

interface FakeFullscreenOptions {
  // Requests wait for `grantFullscreen`
  deferred?: boolean;
  // Exits wait for `grantExit`
  deferredExit?: boolean;
  // The page is already fullscreen on its own
  initial?: "body" | "html";
  // Only the prefixed API, which returns nothing and reports with events
  legacy?: boolean;
}

/**
 * The "v" key makes the lightbox video fullscreen, like its own controls would.
 * The native controls can't be clicked by Playwright, and a key press counts as
 * the user gesture the browser requires.
 */
async function addVideoFullscreenKey(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.addEventListener("keydown", (e) => {
      if (e.key === "v") {
        void document.querySelector("video#ilb-image")?.requestFullscreen();
      }
    });
  });
}

/**
 * Records the calls instead of entering fullscreen. Like the real API, it keeps
 * a stack of fullscreen elements and fires change events.
 */
async function fakeFullscreenAPI(
  page: Page,
  options: FakeFullscreenOptions = {},
): Promise<void> {
  await page.evaluate(
    ({ deferred = false, deferredExit = false, initial, legacy = false }) => {
      const recorder = globalThis as unknown as FullscreenRecorder;
      recorder.ilbFullscreenCalls = [];
      recorder.ilbGrantExit = null;
      recorder.ilbGrantFullscreen = null;
      const root = document.documentElement;
      const changeEvent = legacy
        ? "webkitfullscreenchange"
        : "fullscreenchange";
      const initialElement =
        initial === undefined ? null : document.querySelector(initial);
      const stack: Array<Element> =
        initialElement === null ? [] : [initialElement];
      Object.defineProperty(document, "fullscreenElement", {
        configurable: true,
        get: () => (stack.length > 0 ? stack[stack.length - 1] : null),
      });
      const change = (): void => {
        document.dispatchEvent(new Event(changeEvent));
      };
      const request = async (): Promise<void> => {
        recorder.ilbFullscreenCalls.push(`request:${root.tagName}`);
        if (deferred) {
          await new Promise<void>((resolve) => {
            recorder.ilbGrantFullscreen = resolve;
          });
        } else {
          await Promise.resolve();
        }
        stack.push(root);
        change();
      };
      const exit = async (): Promise<void> => {
        recorder.ilbFullscreenCalls.push("exit");
        if (deferredExit) {
          await new Promise<void>((resolve) => {
            recorder.ilbGrantExit = resolve;
          });
        } else {
          await Promise.resolve();
        }
        stack.pop();
        change();
      };
      const legacyDocument = document as unknown as Record<string, unknown>;
      const legacyRoot = root as unknown as Record<string, unknown>;
      if (legacy) {
        legacyRoot["requestFullscreen"] = undefined;
        legacyDocument["exitFullscreen"] = undefined;
        legacyRoot["webkitRequestFullScreen"] = (): void => {
          void request();
        };
        legacyDocument["webkitExitFullscreen"] = (): void => {
          void exit();
        };
      } else {
        root.requestFullscreen = request;

        document.exitFullscreen = exit;
      }
    },
    options,
  );
}

async function fullscreenCalls(page: Page): Promise<Array<string>> {
  return await page.evaluate(
    () => (globalThis as unknown as FullscreenRecorder).ilbFullscreenCalls,
  );
}

async function grantExit(page: Page): Promise<void> {
  await page.evaluate(() => {
    (globalThis as unknown as FullscreenRecorder).ilbGrantExit?.();
  });
}

async function grantFullscreen(page: Page): Promise<void> {
  await page.evaluate(() => {
    (globalThis as unknown as FullscreenRecorder).ilbGrantFullscreen?.();
  });
}

async function realFullscreenElement(page: Page): Promise<string | null> {
  return await page.evaluate(
    // eslint-disable-next-line compat/compat -- Only checking the browser under test
    () => document.fullscreenElement?.tagName ?? null,
  );
}

test("makes the page fullscreen and back with the fullscreen button", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Toggle fullscreen" }),
  ).toBeVisible();
  await fakeFullscreenAPI(page);

  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  await expect
    .poll(async () => await fullscreenCalls(page))
    .toStrictEqual(["request:HTML"]);

  // A second click leaves fullscreen instead of requesting it again
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  await expect
    .poll(async () => await fullscreenCalls(page))
    .toStrictEqual(["request:HTML", "exit"]);
});

test("keeps the lightbox open when clicking the fullscreen button", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await fakeFullscreenAPI(page);
  // The button click must not bubble up to the quitOnDocClick handler
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await expect(page.locator("#ilb-image")).toHaveAttribute(
    "src",
    "images/demo1.jpg",
  );
});

test("removes the fullscreen button when the lightbox closes", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expect(
    page.getByRole("button", { name: "Toggle fullscreen" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Toggle fullscreen" }),
  ).toHaveCount(0);
});

test("leaves fullscreen when the lightbox closes", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await fakeFullscreenAPI(page);
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Toggle fullscreen" }),
  ).toHaveCount(0);
  await expect
    .poll(async () => await fullscreenCalls(page))
    .toStrictEqual(["request:HTML", "exit"]);
});

test("doesn't leave a fullscreen it didn't enter when the lightbox closes", async ({
  page,
}) => {
  await page.goto("/");
  await fakeFullscreenAPI(page, { initial: "html" });
  await page.getByTestId("basic").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Toggle fullscreen" }),
  ).toHaveCount(0);
  expect(await fullscreenCalls(page)).toStrictEqual([]);
});

test("does nothing when the page is already fullscreen on its own", async ({
  page,
}) => {
  await page.goto("/");
  await fakeFullscreenAPI(page, { initial: "html" });
  await page.getByTestId("basic").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Toggle fullscreen" }),
  ).toHaveCount(0);
  expect(await fullscreenCalls(page)).toStrictEqual([]);
});

test("makes the page fullscreen over another fullscreen element", async ({
  page,
}) => {
  await page.goto("/");
  await fakeFullscreenAPI(page, { initial: "body" });
  await page.getByTestId("basic").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  await expect
    .poll(async () => await fullscreenCalls(page))
    .toStrictEqual(["request:HTML"]);
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  await expect
    .poll(async () => await fullscreenCalls(page))
    .toStrictEqual(["request:HTML", "exit"]);
});

test("survives the browser throwing from the fullscreen API", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await page.evaluate(() => {
    // The legacy API throws synchronously instead of returning a rejected promise
    document.documentElement.requestFullscreen = ((): void => {
      throw new Error("Refused");
    }) as () => Promise<void>;
  });
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("keeps the lightbox over the page in real fullscreen", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  await expect.poll(async () => await realFullscreenElement(page)).toBe("HTML");
  // The button can only be clicked again if the lightbox is drawn over the page
  await page
    .getByRole("button", { name: "Toggle fullscreen" })
    .click({ timeout: 5000 });
  await expect.poll(async () => await realFullscreenElement(page)).toBeNull();
});

test("leaves real fullscreen when the lightbox closes", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  await expect.poll(async () => await realFullscreenElement(page)).toBe("HTML");
  // Escape is left to the browser in real fullscreen, so the close button is used instead
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect.poll(async () => await realFullscreenElement(page)).toBeNull();
});

test("leaves fullscreen granted after the lightbox closed", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await fakeFullscreenAPI(page, { deferred: true });
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(await fullscreenCalls(page)).toStrictEqual(["request:HTML"]);
  await grantFullscreen(page);
  await expect
    .poll(async () => await fullscreenCalls(page))
    .toStrictEqual(["request:HTML", "exit"]);
});

test("ignores clicks while waiting for fullscreen", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await fakeFullscreenAPI(page, { deferred: true });
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  expect(await fullscreenCalls(page)).toStrictEqual(["request:HTML"]);
  await grantFullscreen(page);
  await page.keyboard.press("Escape");
  await expect
    .poll(async () => await fullscreenCalls(page))
    .toStrictEqual(["request:HTML", "exit"]);
});

test("keeps the focus on the fullscreen button in real fullscreen", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await page.getByRole("button", { name: "Toggle fullscreen" }).focus();
  await page.keyboard.press("Enter");
  await expect.poll(async () => await realFullscreenElement(page)).toBe("HTML");
  await expect(
    page.getByRole("button", { name: "Toggle fullscreen" }),
  ).toBeFocused();
});

test("keeps a video in real fullscreen over the lightbox", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("video").locator("a").nth(1).click();
  await expect(page.locator("video#ilb-image")).toBeVisible();
  await addVideoFullscreenKey(page);
  await page.keyboard.press("v");
  await expect
    .poll(async () => await realFullscreenElement(page))
    .toBe("VIDEO");
  // Nothing of the lightbox may be drawn over the video
  await expect
    .poll(
      async () =>
        await page.evaluate(
          () => document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.id,
        ),
    )
    .toBe("ilb-image");
});

test("leaves real fullscreen after a video was fullscreen on top of it", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("video").locator("a").nth(1).click();
  await expect(page.locator("video#ilb-image")).toBeVisible();
  await addVideoFullscreenKey(page);
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  await expect.poll(async () => await realFullscreenElement(page)).toBe("HTML");
  await page.keyboard.press("v");
  await expect
    .poll(async () => await realFullscreenElement(page))
    .toBe("VIDEO");
  await page.evaluate(async () => {
    // eslint-disable-next-line compat/compat -- Only checking the browser under test
    await document.exitFullscreen();
  });
  await expect.poll(async () => await realFullscreenElement(page)).toBe("HTML");
  await page.getByRole("button", { name: "Close" }).click();
  await expect.poll(async () => await realFullscreenElement(page)).toBeNull();
});

test("waits for the legacy API to grant fullscreen", async ({ page }) => {
  await page.clock.install();
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await fakeFullscreenAPI(page, { deferred: true, legacy: true });
  // Paused, so that the request can't give up on its timeout
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 100);
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  // The legacy API returns nothing, so the request is still pending
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  await page.keyboard.press("Escape");
  expect(await fullscreenCalls(page)).toStrictEqual(["request:HTML"]);
  await grantFullscreen(page);
  await expect
    .poll(async () => await fullscreenCalls(page))
    .toStrictEqual(["request:HTML", "exit"]);
  await page.clock.resume();
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("enters fullscreen again after its fullscreen over another element was left", async ({
  page,
}) => {
  await page.goto("/");
  await fakeFullscreenAPI(page, { initial: "body" });
  await page.getByTestId("basic").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  await expect
    .poll(async () => await fullscreenCalls(page))
    .toStrictEqual(["request:HTML"]);
  // The page leaves only the lightbox's layer
  await page.evaluate(async () => {
    // eslint-disable-next-line compat/compat -- Only calling the faked fullscreen API
    await document.exitFullscreen();
  });
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  await expect
    .poll(async () => await fullscreenCalls(page))
    .toStrictEqual(["request:HTML", "exit", "request:HTML"]);
});

test("leaves real fullscreen when closed while a video is fullscreen", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("video").locator("a").nth(1).click();
  await expect(page.locator("video#ilb-image")).toBeVisible();
  await addVideoFullscreenKey(page);
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  await expect.poll(async () => await realFullscreenElement(page)).toBe("HTML");
  await page.keyboard.press("v");
  await expect
    .poll(async () => await realFullscreenElement(page))
    .toBe("VIDEO");
  // Closed from code (as with history or the API), the video covers the close button
  await page.evaluate(() => {
    document.getElementById("ilb-close-button")?.click();
  });
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect.poll(async () => await realFullscreenElement(page)).toBeNull();
});

test("notices the legacy fullscreen being left", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await fakeFullscreenAPI(page, { legacy: true });
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  await expect
    .poll(async () => await fullscreenCalls(page))
    .toStrictEqual(["request:HTML"]);
  // The user leaves fullscreen, which is only reported with the prefixed event
  await page.evaluate(() => {
    (
      document as unknown as { webkitExitFullscreen(): void }
    ).webkitExitFullscreen();
  });
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  await expect
    .poll(async () => await fullscreenCalls(page))
    .toStrictEqual(["request:HTML", "exit", "request:HTML"]);
});

test("ignores clicks while the previous fullscreen is being left", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await fakeFullscreenAPI(page, { deferredExit: true });
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  // Reopened while the page is still leaving the previous fullscreen
  await page.getByTestId("basic").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  await grantExit(page);
  await expect
    .poll(async () => await fullscreenCalls(page))
    .toStrictEqual(["request:HTML", "exit"]);
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  await expect
    .poll(async () => await fullscreenCalls(page))
    .toStrictEqual(["request:HTML", "exit", "request:HTML"]);
});

test("gives up on a legacy request the browser never answers", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await fakeFullscreenAPI(page, { deferred: true, legacy: true });
  await page.getByRole("button", { name: "Toggle fullscreen" }).click();
  // Clicks are ignored until the legacy timeout
  await expect(async () => {
    await page.getByRole("button", { name: "Toggle fullscreen" }).click();
    expect(await fullscreenCalls(page)).toStrictEqual([
      "request:HTML",
      "request:HTML",
    ]);
  }).toPass();
});
