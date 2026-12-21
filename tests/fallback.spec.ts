import type { Page } from "@playwright/test";

import { expect, test } from "playwright-test-coverage";

import { expectImage, settle } from "./helpers";

/*
 * The overlay is the last thing in the page, so Tab past its end leaves it, as
 * it does from a modal dialog: for the browser's own controls, or, in Firefox
 * under test, for the body. Only the next Tab comes back to the page.
 */
async function tabPastTheEnd(page: Page): Promise<void> {
  await page.keyboard.press("Tab");
  if (
    await page.evaluate(
      () => !document.hasFocus() || document.activeElement === document.body,
    )
  ) {
    await page.keyboard.press("Tab");
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
  // Stands in for Safari < 15.4 and Firefox < 98, which have no <dialog>
  await page.addInitScript(() => {
    // @ts-expect-error -- Removing a method that is always there in the typings
    // eslint-disable-next-line compat/compat -- The test browsers all have <dialog>
    delete HTMLDialogElement.prototype.showModal;
    // An unknown element has none of the browser's own dialog styles
    document.addEventListener("DOMContentLoaded", () => {
      const style = document.createElement("style");
      style.textContent = "dialog { all: unset; }";
      document.head.appendChild(style);
    });
  });
});

test("is hidden until opened", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("dialog", { includeHidden: true })).toHaveCount(
    1,
  );
  // An empty element counts as hidden for Playwright, so check the CSS itself
  await expect(page.getByRole("dialog", { includeHidden: true })).toHaveCSS(
    "display",
    "none",
  );
});

test("opens, navigates and closes", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await expect(page.getByRole("dialog")).toHaveClass(/ilb-fallback/u);
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCSS("position", "fixed");
  expect(await page.getByRole("dialog").boundingBox()).toStrictEqual({
    height: page.viewportSize()?.height,
    width: page.viewportSize()?.width,
    x: 0,
    y: 0,
  });
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo2.jpg");
  await page.getByRole("dialog").dispatchEvent("click");
  await expect(page.getByRole("dialog", { includeHidden: true })).toHaveCSS(
    "display",
    "none",
  );
  // Stays in the page, so that listeners on it keep receiving events
  await expect(page.getByRole("dialog", { includeHidden: true })).toHaveCount(
    1,
  );
});

test("can be opened again after closing", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByTestId("basic").getByRole("link").nth(1).click();
  await expectImage(page, "images/demo2.jpg");
});

test("doesn't open another gallery from the page behind", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").nth(1).click();
  await expectImage(page, "images/demo2.jpg");
  // The page behind isn't inert, so a page script can still click its links
  await page.evaluate(() => {
    document
      .querySelector<HTMLAnchorElement>('a[data-imagelightbox="minimal"]')
      ?.click();
  });
  await settle();
  await expectImage(page, "images/demo2.jpg");
  // The first gallery is still the one in control
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo3.jpg");
});

test("gives the overlay the role of a dialog, and names it", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  // The test browsers know <dialog> even here, so the role is checked as the attribute
  await expect(page.getByRole("dialog")).toHaveAttribute("role", "dialog");
  await expect(
    page.getByRole("dialog", { name: "Image gallery" }),
  ).toBeVisible();
});

test("moves the focus into the overlay on opening", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().focus();
  await page.keyboard.press("Enter");
  await expectImage(page, "images/demo1.jpg");
  expect(
    await page.evaluate(() =>
      document
        .getElementById("ilb-container")
        ?.contains(document.activeElement),
    ),
  ).toBe(true);
});

test("keeps tabbing inside the overlay", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().focus();
  await page.keyboard.press("Enter");
  await expectImage(page, "images/demo1.jpg");
  const container = page.getByRole("dialog");
  const close = container.getByRole("button", { name: "Close" });
  const fullscreen = container.getByRole("button", {
    name: "Toggle fullscreen",
  });
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(fullscreen).toBeFocused();
  // Back at the start of the page, and with that at the start of the overlay
  await tabPastTheEnd(page);
  await expect(close).toBeFocused();
  // Back past the start to the page behind, and with that around to the end
  await page.keyboard.press("Shift+Tab");
  await expect(fullscreen).toBeFocused();
});

test("keeps the focus on the overlay without any controls", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("minimal").getByRole("link").first().focus();
  await page.keyboard.press("Enter");
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("dialog")).toBeFocused();
  await tabPastTheEnd(page);
  await expect(page.getByRole("dialog")).toBeFocused();
});

test("returns the focus to the link on closing", async ({ page }) => {
  await page.goto("/");
  const link = page.getByTestId("basic").getByRole("link").nth(1);
  await link.focus();
  await page.keyboard.press("Enter");
  await expectImage(page, "images/demo2.jpg");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(link).toBeFocused();
});

test("brings back the focus that a page script moves to the page", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().focus();
  await page.keyboard.press("Enter");
  await expectImage(page, "images/demo1.jpg");
  // Also how focus lands on the page when Safari tabs past the buttons, which it skips by default
  await page.getByTestId("minimal").getByRole("link").first().focus();
  await expect(page.getByRole("button", { name: "Close" })).toBeFocused();
});

test("tabs past a button the page hides", async ({ page }) => {
  await page.goto("/");
  await page.addStyleTag({ content: "#ilb-arrow-right { display: none; }" });
  await page.getByTestId("basic").getByRole("link").first().focus();
  await page.keyboard.press("Enter");
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Previous image" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Toggle fullscreen" }),
  ).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(
    page.getByRole("button", { name: "Previous image" }),
  ).toBeFocused();
});

test("keeps the focus on the overlay when the page hides every button", async ({
  page,
}) => {
  await page.goto("/");
  await page.addStyleTag({
    content: "#ilb-container button { display: none; }",
  });
  await page.getByTestId("basic").getByRole("link").first().focus();
  await page.keyboard.press("Enter");
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("dialog")).toBeFocused();
});

test("tabs to what the page adds to the overlay", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    document.addEventListener("ilb:start", () => {
      const link = document.createElement("a");
      link.href = "#share";
      link.textContent = "Share";
      const skipped = document.createElement("button");
      skipped.textContent = "Skipped";
      skipped.tabIndex = -1;
      document.getElementById("ilb-container")?.append(link, skipped);
    });
  });
  await page.getByTestId("basic").getByRole("link").first().focus();
  await page.keyboard.press("Enter");
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Close" })).toBeFocused();
  // Backwards around the start, to the last element there is, but not to the one taken out of the tab order
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("link", { name: "Share" })).toBeFocused();
  await tabPastTheEnd(page);
  await expect(page.getByRole("button", { name: "Close" })).toBeFocused();
});
