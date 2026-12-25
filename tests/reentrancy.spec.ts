import type { Page } from "@playwright/test";

import { expect, test } from "playwright-test-coverage";

import { expectImage, media, popTo, settle } from "./helpers";

interface WithEvents {
  ilbEvents: Array<string>;
}

async function collectEvents(
  page: Page,
): Promise<() => Promise<Array<string>>> {
  await page.evaluate(() => {
    const events: Array<string> = [];
    for (const type of [
      "ilb:start",
      "ilb:quit",
      "ilb:loaded",
      "ilb:previous",
      "ilb:next",
    ]) {
      // Capturing, so that an event is recorded before the fixture's listener fires a nested one
      window.addEventListener(
        type,
        () => {
          events.push(type);
        },
        true,
      );
    }
    (window as unknown as WithEvents).ilbEvents = events;
  });
  return async () =>
    page.evaluate(() => (window as unknown as WithEvents).ilbEvents);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
  await page.goto("/api.html");
});

test("closes when an ilb:start listener closes the gallery", async ({
  page,
}) => {
  const events = await collectEvents(page);
  await page.getByTestId("reentrant-1").click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await settle();
  await expect(media(page)).toHaveCount(0);
  expect(await events()).toStrictEqual(["ilb:start", "ilb:quit"]);
});

test("moves on when an ilb:start listener changes the image", async ({
  page,
}) => {
  const events = await collectEvents(page);
  await page.getByTestId("reentrant-2").click();
  await expectImage(page, "images/demo1.jpg");
  await expect
    .poll(events)
    .toStrictEqual(["ilb:start", "ilb:previous", "ilb:loaded"]);
});

test("skips an image whose ilb:next listener calls next", async ({ page }) => {
  const events = await collectEvents(page);
  await page.getByTestId("reentrant-3").click();
  await expectImage(page, "images/demo3.jpg");
  await expect.poll(events).toStrictEqual(["ilb:start", "ilb:loaded"]);
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo1.jpg");
  await expect
    .poll(events)
    .toStrictEqual([
      "ilb:start",
      "ilb:loaded",
      "ilb:next",
      "ilb:next",
      "ilb:loaded",
    ]);
});

test("leaves a single history entry when an ilb:start listener closes the gallery", async ({
  page,
}) => {
  const historyLength = await page.evaluate(() => window.history.length);
  await page.getByTestId("reentrant-history-1").click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page).not.toHaveURL(/imageLightboxIndex/u);
  expect(await page.evaluate(() => window.history.length)).toBe(
    historyLength + 1,
  );
});

test("keeps the forward history when an ilb:start listener closes a gallery opened from it", async ({
  page,
}) => {
  const historyLength = await page.evaluate(() => window.history.length);
  await popTo(
    page,
    "/api.html?imageLightboxIndex=0&imageLightboxSet=reentrant-history",
  );
  await expect(page.getByRole("dialog")).toBeHidden();
  await settle();
  await expect(page).not.toHaveURL(/imageLightboxIndex/u);
  expect(await page.evaluate(() => window.history.length)).toBe(historyLength);
});

test("keeps the URL fragment when an ilb:start listener closes the gallery", async ({
  page,
}) => {
  await page.goto("/api.html?foo=1#gallery");
  await page.getByTestId("reentrant-history-1").click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page).toHaveURL("/api.html?foo=1#gallery");
});

test("leaves no history entry for a skipped image", async ({ page }) => {
  await page.getByTestId("reentrant-history-3").click();
  await expectImage(page, "images/demo3.jpg");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo1.jpg");
  await page.goBack();
  await expectImage(page, "images/demo3.jpg");
  await page.goBack();
  await expect(page.getByRole("dialog")).toBeHidden();
});

test.describe("leaves no history entry for a broken image", () => {
  async function openBrokenSecondImage(
    page: Page,
    button: string,
  ): Promise<void> {
    await page.route("**/images/demo2.jpg", async (route) => route.abort());
    await page.evaluate((selector) => {
      document.addEventListener("ilb:error", () => {
        document.querySelector<HTMLButtonElement>(selector)?.click();
      });
    }, button);
    await page.getByTestId("destroyed-1").click();
    await expectImage(page, "images/demo1.jpg");
    await page.keyboard.press("ArrowRight");
  }

  test("skipped by an ilb:error listener", async ({ page }) => {
    await openBrokenSecondImage(page, ".destroyed_next");
    await expectImage(page, "images/demo3.jpg");
    await page.goBack();
    await expectImage(page, "images/demo1.jpg");
    await page.goBack();
    await expect(page.getByRole("dialog")).toBeHidden();
  });

  test("closed by an ilb:error listener", async ({ page }) => {
    await openBrokenSecondImage(page, ".destroyed_close");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page).not.toHaveURL(/imageLightboxIndex/u);
    await page.goBack();
    await expectImage(page, "images/demo1.jpg");
  });
});

test("ignores a call to open while the dialog is being shown", async ({
  page,
}) => {
  await page.goto("/api.html");
  await page.getByTestId("basic-1").focus();
  await page.evaluate(() => {
    // Showing the dialog moves the focus, which fires this before it returns
    document.activeElement?.addEventListener("blur", () => {
      document
        .querySelector<HTMLButtonElement>(".programmatic_open_third")
        ?.click();
    });
  });
  await page.keyboard.press("Enter");
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo2.jpg");
});

test.describe("closing while the dialog is being shown", () => {
  async function closeOnBlur(page: Page, link: string): Promise<void> {
    await page.getByTestId(link).focus();
    await page.evaluate(() => {
      document.activeElement?.addEventListener(
        "blur",
        () => {
          document
            .querySelector<HTMLButtonElement>(".destroyed_close")
            ?.click();
        },
        { once: true },
      );
    });
  }

  test("closes the gallery, which can be opened again", async ({ page }) => {
    const events = await collectEvents(page);
    const historyLength = await page.evaluate(() => window.history.length);
    await closeOnBlur(page, "destroyed-1");
    await page.keyboard.press("Enter");
    await settle();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(media(page)).toHaveCount(0);
    expect(await events()).toStrictEqual([]);
    await expect(page).not.toHaveURL(/imageLightboxIndex/u);
    expect(await page.evaluate(() => window.history.length)).toBe(
      historyLength,
    );
    await page.getByTestId("destroyed-1").click();
    await expectImage(page, "images/demo1.jpg");
  });

  test("removes an image opened from the history from the URL", async ({
    page,
  }) => {
    const historyLength = await page.evaluate(() => window.history.length);
    await closeOnBlur(page, "destroyed-1");
    await popTo(
      page,
      "/api.html?imageLightboxIndex=0&imageLightboxSet=destroyed",
    );
    await settle();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page).not.toHaveURL(/imageLightboxIndex/u);
    expect(await page.evaluate(() => window.history.length)).toBe(
      historyLength,
    );
  });
});
