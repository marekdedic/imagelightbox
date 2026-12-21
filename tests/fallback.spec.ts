import { expect, test } from "playwright-test-coverage";

import { expectImage, settle } from "./helpers";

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
  await expect(page.locator("#ilb-container")).toHaveCount(1);
  // An empty element counts as hidden for Playwright, so check the CSS itself
  await expect(page.locator("#ilb-container")).toHaveCSS("display", "none");
});

test("opens, navigates and closes", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await expect(page.locator("#ilb-container")).toHaveClass(/ilb-fallback/u);
  await expect(page.locator("#ilb-container")).toBeVisible();
  await expect(page.locator("#ilb-container")).toHaveCSS("position", "fixed");
  expect(await page.locator("#ilb-container").boundingBox()).toStrictEqual({
    height: page.viewportSize()?.height,
    width: page.viewportSize()?.width,
    x: 0,
    y: 0,
  });
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo2.jpg");
  await page.locator("#ilb-container").dispatchEvent("click");
  await expect(page.locator("#ilb-container")).toHaveCSS("display", "none");
  // Stays in the page, so that listeners on it keep receiving events
  await expect(page.locator("#ilb-container")).toHaveCount(1);
});

test("can be opened again after closing", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("Escape");
  await expect(page.locator("#ilb-container")).toBeHidden();
  await page.getByTestId("basic").getByRole("link").nth(1).click();
  await expectImage(page, "images/demo2.jpg");
});

test("doesn't open another gallery from the page behind", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").nth(1).click();
  await expectImage(page, "images/demo2.jpg");
  // The page behind isn't inert, so its links can still be reached with the keyboard
  await page.getByTestId("minimal").getByRole("link").first().focus();
  await page.keyboard.press("Enter");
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
  await expect(page.locator("#ilb-container")).toHaveAttribute(
    "role",
    "dialog",
  );
  await expect(
    page.getByRole("dialog", { name: "Image gallery" }),
  ).toBeVisible();
});
