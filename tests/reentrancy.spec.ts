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

test.describe("keeps the history state of the page on a permalink to a broken image", () => {
  async function openBrokenPermalink(
    page: Page,
    button: string,
  ): Promise<void> {
    await page.route("**/images/demo1.jpg", async (route) => route.abort());
    await page.addInitScript((selector) => {
      window.history.replaceState({ router: 1 }, "");
      document.addEventListener("ilb:error", () => {
        document.querySelector<HTMLButtonElement>(selector)?.click();
      });
    }, button);
    await page.goto(
      "/api.html?imageLightboxIndex=0&imageLightboxSet=destroyed",
    );
  }

  test("skipped by an ilb:error listener", async ({ page }) => {
    await openBrokenPermalink(page, ".destroyed_next");
    await expectImage(page, "images/demo2.jpg");
    await expect(page).toHaveURL(/imageLightboxIndex=1/u);
    expect(
      await page.evaluate((): unknown => window.history.state),
    ).toStrictEqual({ router: 1 });
  });

  test("closed by an ilb:error listener", async ({ page }) => {
    await openBrokenPermalink(page, ".destroyed_close");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page).not.toHaveURL(/imageLightboxIndex/u);
    expect(
      await page.evaluate((): unknown => window.history.state),
    ).toStrictEqual({ router: 1 });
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

for (const [description, hook] of [
  ["a navigate listener", "navigate"],
  ["a router, before the entry is written", "before"],
  ["a router, after the entry is written", "after"],
] as const) {
  test.describe(`writing a history entry runs ${description}`, () => {
    // Clicks the button once, while the next entry is being written
    async function clickOnWrite(page: Page, action: string): Promise<void> {
      await page.evaluate(
        ([when, selector]) => {
          const click = (): void => {
            document.querySelector<HTMLButtonElement>(selector)?.click();
          };
          if (when === "navigate") {
            (
              window as unknown as { navigation: EventTarget }
            ).navigation.addEventListener("navigate", click, { once: true });
            return;
          }
          const pushState = window.history.pushState.bind(window.history);
          window.history.pushState = (...args): void => {
            window.history.pushState = pushState;
            if (when === "before") {
              click();
            }
            pushState(...args);
            if (when === "after") {
              click();
            }
          };
        },
        [hook, `.destroyed_${action}`] as const,
      );
    }

    async function expectClosed(page: Page): Promise<void> {
      await settle();
      await expect(page.getByRole("dialog")).toBeHidden();
      await expect(media(page)).toHaveCount(0);
    }

    const errors: Array<string> = [];

    test.beforeEach(({ page }) => {
      errors.length = 0;
      page.on("pageerror", (error) => {
        errors.push(error.message);
      });
    });

    test.afterEach(() => {
      expect(errors).toStrictEqual([]);
    });

    test("destroys the gallery while opening", async ({ page }) => {
      const events = await collectEvents(page);
      await clickOnWrite(page, "destroy");
      await page.getByTestId("destroyed-1").click();
      await expectClosed(page);
      expect(await events()).toStrictEqual([]);
      await page.getByTestId("basic-1").click();
      await expectImage(page, "images/demo1.jpg");
    });

    test("closes the gallery while opening", async ({ page }) => {
      const events = await collectEvents(page);
      await clickOnWrite(page, "close");
      await page.getByTestId("destroyed-1").click();
      await expectClosed(page);
      expect(await events()).toStrictEqual([]);
      await expect(page).not.toHaveURL(/imageLightbox/u);
      await page.getByTestId("destroyed-1").click();
      await expectImage(page, "images/demo1.jpg");
    });

    test("destroys the gallery while changing the image", async ({ page }) => {
      const events = await collectEvents(page);
      await page.getByTestId("destroyed-1").click();
      await expectImage(page, "images/demo1.jpg");
      await clickOnWrite(page, "destroy");
      await page.keyboard.press("ArrowRight");
      await expectClosed(page);
      expect(await events()).toStrictEqual([
        "ilb:start",
        "ilb:loaded",
        "ilb:quit",
      ]);
      await page.getByTestId("basic-1").click();
      await expectImage(page, "images/demo1.jpg");
    });

    test("closes the gallery while changing the image", async ({ page }) => {
      const events = await collectEvents(page);
      await page.getByTestId("destroyed-1").click();
      await expectImage(page, "images/demo1.jpg");
      await clickOnWrite(page, "close");
      await page.keyboard.press("ArrowRight");
      await expectClosed(page);
      expect(await events()).toStrictEqual([
        "ilb:start",
        "ilb:loaded",
        "ilb:quit",
      ]);
      await expect(page).not.toHaveURL(/imageLightbox/u);
      await page.getByTestId("destroyed-1").click();
      await expectImage(page, "images/demo1.jpg");
    });

    test("changes the image while changing it", async ({ page }) => {
      const events = await collectEvents(page);
      await page.getByTestId("destroyed-1").click();
      await expectImage(page, "images/demo1.jpg");
      await clickOnWrite(page, "next");
      await page.keyboard.press("ArrowRight");
      await expectImage(page, "images/demo2.jpg");
      await expect(page).toHaveURL(/imageLightboxIndex=1&/u);
      await expect
        .poll(events)
        .toStrictEqual(["ilb:start", "ilb:loaded", "ilb:next", "ilb:loaded"]);
    });

    if (hook === "after") {
      test("replaces the gallery while opening, which reopens the image", async ({
        page,
      }) => {
        await clickOnWrite(page, "replace");
        await page.getByTestId("destroyed-1").click();
        // The links are in the reverse order
        await expectImage(page, "images/demo3.jpg");
        await expect(page.getByRole("dialog")).toBeVisible();
        await expect(page).toHaveURL(/imageLightboxIndex=0&/u);
      });
    }
  });
}

test("abandons the opening when a router replaces the body and opens another gallery", async ({
  page,
}) => {
  const events = await collectEvents(page);
  await page.evaluate(() => {
    const pushState = window.history.pushState.bind(window.history);
    window.history.pushState = (...args): void => {
      window.history.pushState = pushState;
      pushState(...args);
      const body = document.createElement("body");
      body.append(
        ...document.querySelectorAll(
          '[data-testid="basic"], [data-testid="destroyed"]',
        ),
      );
      document.body.replaceWith(body);
      document
        .querySelector<HTMLAnchorElement>('[data-testid="basic-2"]')
        ?.click();
    };
  });
  await page.getByTestId("destroyed-1").click();
  await settle();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(media(page)).toHaveCount(0);
  expect(await events()).toStrictEqual([]);
  await expect(page).not.toHaveURL(/imageLightbox/u);
  await page.getByTestId("basic-2").click();
  await expectImage(page, "images/demo2.jpg");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByTestId("destroyed-1").click();
  await expectImage(page, "images/demo1.jpg");
});

test("keeps the URL in step when a router changes to another image before the entry is written", async ({
  page,
}) => {
  await page.getByTestId("destroyed-2").click();
  await expectImage(page, "images/demo2.jpg");
  await page.evaluate(() => {
    const pushState = window.history.pushState.bind(window.history);
    window.history.pushState = (...args): void => {
      window.history.pushState = pushState;
      // The gallery is still at the second image, so this goes to the third one
      document.querySelector<HTMLButtonElement>(".destroyed_next")?.click();
      pushState(...args);
    };
  });
  await page.keyboard.press("ArrowLeft");
  await expectImage(page, "images/demo3.jpg");
  await expect(page).toHaveURL(/imageLightboxIndex=2&/u);
});

test("works with a router that dispatches popstate after writing an entry", async ({
  page,
}) => {
  const events = await collectEvents(page);
  await page.evaluate(() => {
    const pushState = window.history.pushState.bind(window.history);
    window.history.pushState = (...args): void => {
      pushState(...args);
      window.dispatchEvent(new PopStateEvent("popstate"));
    };
  });
  await page.getByTestId("destroyed-1").click();
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo2.jpg");
  await expect(page).toHaveURL(/imageLightboxIndex=1&/u);
  await page.goBack();
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page).not.toHaveURL(/imageLightbox/u);
  expect(await events()).toStrictEqual([
    "ilb:start",
    "ilb:loaded",
    "ilb:next",
    "ilb:loaded",
    "ilb:loaded",
    "ilb:quit",
  ]);
});
