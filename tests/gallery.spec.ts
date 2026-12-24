import { expect, test } from "playwright-test-coverage";

import { expectImage, media, replaceBody } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
});

test("can add images dynamically", async ({ page }) => {
  await page.goto("/api.html");
  await page.getByRole("button", { name: "Add another image" }).click();
  await expect(page.getByTestId("dynamic-4")).toBeVisible();
  await page.getByTestId("dynamic-4").click();
  await expect(media(page)).toBeVisible();
  await expectImage(page, "images/demo4.jpg");
});

test("opens a gallery image in a new tab on Control/Command-click", async ({
  context,
  page,
}) => {
  await page.goto("/options.html");
  const [tab] = await Promise.all([
    context.waitForEvent("page"),
    page.getByTestId("basic-1").click({ modifiers: ["ControlOrMeta"] }),
  ]);
  await expect(tab).toHaveURL(/\/images\/demo1\.jpg$/u);
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.getByTestId("basic-1").click();
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo2.jpg");
});

for (const modifier of ["altKey", "ctrlKey", "metaKey", "shiftKey"] as const) {
  test(`leaves ${modifier} clicks on gallery links to the browser`, async ({
    page,
  }) => {
    await page.goto("/options.html");
    const canceled = await page.getByTestId("basic-1").evaluate((link, key) => {
      // Observe whether the click bubbles uncanceled, then suppress the
      // platform-specific browser action (such as a download or a new window).
      let defaultPrevented: boolean | undefined;
      document.addEventListener(
        "click",
        (event) => {
          defaultPrevented = event.defaultPrevented;
          event.preventDefault();
        },
        { once: true },
      );
      link.dispatchEvent(
        new MouseEvent("click", {
          bubbles: true,
          cancelable: true,
          [key]: true,
        }),
      );
      return defaultPrevented;
    }, modifier);
    expect(canceled).toBe(false);
    await expect(page.getByRole("dialog")).toBeHidden();
  });
}

test("opens a srcset-only gallery item on a modified click", async ({
  page,
}) => {
  await page.goto("/options.html");
  await page
    .getByTestId("responsive-1")
    .click({ modifiers: ["ControlOrMeta"] });
  await expect(media(page)).toBeVisible();
  await expect(media(page)).toHaveAttribute("srcset", "images/demo1.jpg 1200w");
});

test("uses srcset and sizes for responsive images", async ({ page }) => {
  await page.goto("/options.html");
  await page.getByTestId("responsive-1").click();
  await expect(media(page)).toBeVisible();
  await expect(media(page)).toHaveAttribute("srcset", "images/demo1.jpg 1200w");
  await expect(media(page)).toHaveAttribute(
    "sizes",
    "(min-width: 30px) 1200px",
  );
  // Responsive images have no href to fall back on
  await expect(media(page)).toHaveAttribute("src", "");
});

test("opens after the page has replaced its body", async ({ page }) => {
  await page.goto("/options.html");
  // Opened before as well, so that the container has been used
  await page.getByTestId("basic-1").click();
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();

  await replaceBody(page, "basic");
  await page.getByTestId("basic-2").click();
  await expectImage(page, "images/demo2.jpg");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("can be opened again after the dialog couldn't be shown", async ({
  page,
}) => {
  await page.goto("/options.html");
  const error = page.waitForEvent("pageerror");
  await page.evaluate(() => {
    const dialog = document.querySelector("dialog");
    if (dialog !== null) {
      dialog.showModal = (): void => {
        // Only once, the next call is the browser's own again
        Reflect.deleteProperty(dialog, "showModal");
        throw new Error("Can't be shown");
      };
    }
  });
  await page.getByTestId("basic-1").click();
  expect((await error).message).toContain("Can't be shown");
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.getByTestId("basic-1").click();
  await expectImage(page, "images/demo1.jpg");
});
