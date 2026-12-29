import type { Page } from "@playwright/test";

import { expect, test } from "playwright-test-coverage";

import {
  clickThroughModal,
  expectImage,
  media,
  popTo,
  replaceBody,
  settle,
} from "./helpers";

interface WithEvents {
  ilbEvents: Array<string>;
}

/**
 * Opens the gallery and stands in for the page becoming fullscreen, with the
 * buttons clicked once the focus returns to the link.
 */
async function becomeFullscreen(
  page: Page,
  buttons: Array<string>,
): Promise<void> {
  const link = page.getByTestId("destroyed-1");
  await link.focus();
  await page.keyboard.press("Enter");
  await expectImage(page, "images/demo1.jpg");
  await link.evaluate((element, selectors) => {
    element.addEventListener("focus", () => {
      for (const selector of selectors) {
        document.querySelector<HTMLButtonElement>(selector)?.click();
      }
    });
    Object.defineProperty(document, "fullscreenElement", {
      value: document.documentElement,
    });
    document.dispatchEvent(new Event("fullscreenchange"));
  }, buttons);
}

async function bodyOverflow(page: Page): Promise<string> {
  return page.evaluate(() => getComputedStyle(document.body).overflow);
}

async function events(page: Page): Promise<Array<string>> {
  return page.evaluate(() => (window as unknown as WithEvents).ilbEvents);
}

async function historyLength(page: Page): Promise<number> {
  return page.evaluate(() => window.history.length);
}

async function press(page: Page, action: string): Promise<void> {
  await clickThroughModal(page, `.destroyed_${action}`);
}

/**
 * Focuses the link and replaces the gallery once a dialog being shown takes the
 * focus from it.
 */
async function replaceOnBlur(page: Page, link: string): Promise<void> {
  await page.getByTestId(link).focus();
  await page.evaluate(() => {
    document.activeElement?.addEventListener(
      "blur",
      () => {
        document
          .querySelector<HTMLButtonElement>(".destroyed_replace")
          ?.click();
      },
      { once: true },
    );
  });
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
  await page.addInitScript(() => {
    const recorded: Array<string> = [];
    for (const type of ["ilb:start", "ilb:quit"]) {
      document.addEventListener(type, () => {
        recorded.push(type);
      });
    }
    (window as unknown as WithEvents).ilbEvents = recorded;
  });
  await page.goto("/api.html");
});

test("leaves the links to the page", async ({ page }) => {
  const link = page.getByTestId("destroyed-1");
  await expect(link).toHaveAttribute("aria-haspopup", "dialog");
  await press(page, "destroy");
  await expect(link).not.toHaveAttribute("aria-haspopup");
  await link.click();
  await expect(page).toHaveURL(/\/images\/demo1\.jpg$/u);
});

test("leaves the links of another gallery to it", async ({ page }) => {
  const link = page.getByTestId("destroyed-shared-1");
  await press(page, "shared_destroy");
  await expect(link).toHaveAttribute("aria-haspopup", "dialog");
  await link.click();
  await expectImage(page, "images/demo1.jpg");
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("leaves links without an href as they were once no gallery has them", async ({
  page,
}) => {
  const link = page.getByTestId("destroyed-no-href-1");
  const customized = page.getByTestId("destroyed-no-href-2");
  await press(page, "no_href_destroy");
  await expect(link).toHaveAttribute("role", "button");
  await expect(link).toHaveAttribute("tabindex", "0");
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();

  await expect(link).toBeFocused();
  await press(page, "no_href_destroy");
  await expect(link).not.toHaveAttribute("role");
  await expect(link).not.toHaveAttribute("tabindex");
  await expect(customized).toHaveAttribute("role", "link");
  await expect(customized).toHaveAttribute("tabindex", "-1");
  await link.dispatchEvent("keydown", { key: "Enter" });
  await settle();
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("makes the methods do nothing", async ({ page }) => {
  await press(page, "destroy");
  await press(page, "destroy");
  await press(page, "add");
  await press(page, "open");
  await press(page, "next");
  await press(page, "close");
  await settle();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByTestId("destroyed-1")).not.toHaveAttribute(
    "aria-haspopup",
  );
  expect(await events(page)).toStrictEqual([]);
});

test("takes an open lightbox down at once and keeps the URL", async ({
  page,
}) => {
  await page.getByTestId("destroyed-2").click();
  await expectImage(page, "images/demo2.jpg");
  const length = await historyLength(page);
  // In one task, so that nothing deferred can have run
  const state = await page.evaluate(() => {
    document.querySelector<HTMLButtonElement>(".destroyed_destroy")?.click();
    const dialog = document.querySelector("dialog");
    return { children: dialog?.childElementCount, open: dialog?.open };
  });
  expect(state).toStrictEqual({ children: 0, open: false });
  expect(await events(page)).toStrictEqual(["ilb:start", "ilb:quit"]);
  await expect(page).toHaveURL(/imageLightboxIndex=1&/u);
  expect(await historyLength(page)).toBe(length);

  // Another gallery can use the container, and keeps it
  await page.getByTestId("basic-1").click();
  await settle();
  await expectImage(page, "images/demo1.jpg");
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("can be closed first to clean the URL", async ({ page }) => {
  await page.getByTestId("destroyed-2").click();
  await expectImage(page, "images/demo2.jpg");
  await press(page, "close_destroy");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page).not.toHaveURL(/imageLightbox/u);
  await settle();
  expect(await events(page)).toStrictEqual(["ilb:start", "ilb:quit"]);
  await page.getByTestId("basic-1").click();
  await expectImage(page, "images/demo1.jpg");
});

test("can be destroyed by a listener of ilb:quit", async ({ page }) => {
  const errors: Array<Error> = [];
  page.on("pageerror", (error) => {
    errors.push(error);
  });
  await page.evaluate(() => {
    document.addEventListener("ilb:quit", () => {
      document.querySelector<HTMLButtonElement>(".destroyed_destroy")?.click();
    });
  });
  await page.getByTestId("destroyed-1").click();
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await settle();
  await expect(media(page)).toHaveCount(0);
  expect(await events(page)).toStrictEqual(["ilb:start", "ilb:quit"]);
  expect(errors).toStrictEqual([]);
});

test("can be destroyed while the dialog is being shown", async ({ page }) => {
  await page.getByTestId("destroyed-1").focus();
  await page.evaluate(() => {
    document.activeElement?.addEventListener("blur", () => {
      document.querySelector<HTMLButtonElement>(".destroyed_destroy")?.click();
    });
  });
  await page.keyboard.press("Enter");
  await settle();
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(await events(page)).toStrictEqual([]);
  await page.getByTestId("basic-1").click();
  await expectImage(page, "images/demo1.jpg");
});

test("is reopened from the URL by the gallery that replaced it while the dialog was being shown", async ({
  page,
}) => {
  await replaceOnBlur(page, "destroyed-1");
  await popTo(
    page,
    "/api.html?imageLightboxIndex=0&imageLightboxSet=destroyed",
  );
  // The links are in the reverse order
  await expectImage(page, "images/demo3.jpg");
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page).toHaveURL(/imageLightboxIndex=0&/u);
  expect(await events(page)).toStrictEqual(["ilb:start"]);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("isn't reopened from the URL after another gallery that was being shown is closed", async ({
  page,
}) => {
  await page.evaluate(() => {
    window.history.replaceState(
      null,
      "",
      "/api.html?imageLightboxIndex=0&imageLightboxSet=destroyed",
    );
  });
  await replaceOnBlur(page, "basic-1");
  await page.keyboard.press("Enter");
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("Escape");
  await settle();
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(await events(page)).toStrictEqual(["ilb:start", "ilb:quit"]);
});

test("can be destroyed while the dialog is being shown again over the fullscreen page", async ({
  page,
}) => {
  await becomeFullscreen(page, [".destroyed_destroy"]);
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByTestId("basic-1").click();
  await expectImage(page, "images/demo1.jpg");
});

test("can be replaced by another gallery while the dialog is being shown again over the fullscreen page", async ({
  page,
}) => {
  const errors: Array<string> = [];
  page.on("pageerror", (error) => {
    errors.push(error.message);
  });
  await becomeFullscreen(page, [
    ".destroyed_destroy",
    ".programmatic_open_third",
  ]);
  await expectImage(page, "images/demo3.jpg");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(errors).toStrictEqual([]);
});

test("opens the history entries in the gallery that replaced it", async ({
  page,
}) => {
  const warnings: Array<string> = [];
  page.on("console", (message) => {
    if (message.type() === "warning") {
      warnings.push(message.text());
    }
  });
  await press(page, "replace");
  await page.getByTestId("destroyed-3").click();
  await expectImage(page, "images/demo3.jpg");
  await page.goBack();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.goForward();
  await expectImage(page, "images/demo3.jpg");
  expect(await events(page)).toStrictEqual([
    "ilb:start",
    "ilb:quit",
    "ilb:start",
  ]);
  await press(page, "close");
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(warnings).toStrictEqual([]);
});

test("is reopened from the URL by the gallery that replaced it", async ({
  page,
}) => {
  await page.getByTestId("destroyed-1").click();
  await expectImage(page, "images/demo1.jpg");
  await press(page, "replace");
  // The links are in the reverse order
  await expectImage(page, "images/demo3.jpg");
  await expect(page.getByRole("dialog")).toBeVisible();
  await press(page, "next");
  await expectImage(page, "images/demo2.jpg");
  expect(await events(page)).toStrictEqual([
    "ilb:start",
    "ilb:quit",
    "ilb:start",
  ]);
});

for (const [description, actions] of [
  ["the gallery of the entry is", ["replace"]],
  ["both galleries are", ["other_destroy", "replace"]],
] as const) {
  test(`opens a history entry if ${description} replaced while the open one closes`, async ({
    page,
  }) => {
    await page.getByTestId("reentrant-history-3").click();
    await expectImage(page, "images/demo3.jpg");
    const length = await historyLength(page);
    await page.evaluate((names) => {
      document.addEventListener(
        "ilb:quit",
        () => {
          for (const name of names) {
            document
              .querySelector<HTMLButtonElement>(`.destroyed_${name}`)
              ?.click();
          }
        },
        { once: true },
      );
    }, actions);
    await popTo(
      page,
      "/api.html?imageLightboxIndex=1&imageLightboxSet=destroyed",
    );
    await settle();
    await expectImage(page, "images/demo2.jpg");
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page).toHaveURL(/imageLightboxIndex=1&/u);
    expect(await historyLength(page)).toBe(length);
  });
}

test("releases the lightbox after the page has replaced its body", async ({
  page,
}) => {
  await page.getByTestId("destroyed-1").click();
  await expectImage(page, "images/demo1.jpg");
  // Kept to be clicked once it is out of the document
  const destroy = await page.evaluateHandle(() =>
    document.querySelector<HTMLButtonElement>(".destroyed_destroy"),
  );
  await replaceBody(page, "basic");
  await destroy.evaluate((button) => {
    button?.click();
  });
  // Also on the document, which the detached dialog wouldn't bubble to
  expect(await events(page)).toStrictEqual(["ilb:start", "ilb:quit"]);
  await page.getByTestId("basic-2").click();
  await expectImage(page, "images/demo2.jpg");
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("can be destroyed by a listener of ilb:quit after the page has replaced its body", async ({
  page,
}) => {
  await page.getByTestId("destroyed-1").click();
  await expectImage(page, "images/demo1.jpg");
  await page.evaluate(() => {
    const destroy =
      document.querySelector<HTMLButtonElement>(".destroyed_destroy");
    document.addEventListener("ilb:quit", () => {
      destroy?.click();
    });
  });
  await replaceBody(page, "basic");
  await page.getByTestId("basic-2").click();
  await settle();
  await expectImage(page, "images/demo2.jpg");
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await events(page)).toStrictEqual([
    "ilb:start",
    "ilb:quit",
    "ilb:start",
  ]);
});

for (const [description, closing] of [
  ["open", false],
  ["closing", true],
] as const) {
  test(`gives way to another gallery if the page replaced its body while it was ${description}`, async ({
    page,
  }) => {
    await page.getByTestId("destroyed-1").click();
    await expectImage(page, "images/demo1.jpg");
    // In one task, so that the closing can't finish
    await page.evaluate((close) => {
      const basic = document.querySelector('[data-testid="basic"]');
      if (close) {
        document.querySelector<HTMLButtonElement>(".destroyed_close")?.click();
      }
      const body = document.createElement("body");
      if (basic !== null) {
        body.append(basic);
      }
      document.body.replaceWith(body);
      document
        .querySelector<HTMLAnchorElement>('[data-testid="basic-2"]')
        ?.click();
    }, closing);
    // Nothing left of the closing may take the new one down
    await settle();
    await expectImage(page, "images/demo2.jpg");
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await events(page)).toStrictEqual([
      "ilb:start",
      "ilb:quit",
      "ilb:start",
    ]);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  });
}

for (const [description, link] of [
  ["another gallery", "basic-2"],
  ["the same gallery", "destroyed-2"],
] as const) {
  test(`lets a listener of ilb:quit replace the body and open ${description}`, async ({
    page,
  }) => {
    const errors: Array<Error> = [];
    page.on("pageerror", (error) => {
      errors.push(error);
    });
    await page.getByTestId("destroyed-1").click();
    await expectImage(page, "images/demo1.jpg");
    await page.evaluate((testId) => {
      document.addEventListener(
        "ilb:quit",
        () => {
          const kept = document.querySelector<HTMLAnchorElement>(
            `[data-testid="${testId}"]`,
          );
          const body = document.createElement("body");
          if (kept !== null) {
            body.append(kept);
          }
          document.body.replaceWith(body);
          kept?.click();
        },
        { once: true },
      );
    }, link);
    await page.keyboard.press("Escape");
    // Nothing left of the closing may take the new one down
    await settle();
    await expectImage(page, "images/demo2.jpg");
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(errors).toStrictEqual([]);
  });
}

test("lets a replaced body scroll again once the page puts it back", async ({
  page,
}) => {
  await page.getByTestId("destroyed-1").click();
  await expectImage(page, "images/demo1.jpg");
  expect(await bodyOverflow(page)).toBe("hidden");
  const oldBody = await page.evaluateHandle(() => document.body);
  await replaceBody(page, "basic");
  await page.getByTestId("basic-2").click();
  await expectImage(page, "images/demo2.jpg");
  expect(await bodyOverflow(page)).toBe("hidden");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(await bodyOverflow(page)).toBe("visible");
  await oldBody.evaluate((body) => {
    document.body.replaceWith(body);
  });
  expect(await bodyOverflow(page)).toBe("visible");
});
