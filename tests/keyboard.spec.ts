import { expect, test } from "playwright-test-coverage";

import { expectImage, settle } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
});

test("can be controlled with the keyboard", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo2.jpg");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo3.jpg");
  await page.keyboard.press("ArrowLeft");
  await expectImage(page, "images/demo2.jpg");
  await page.keyboard.press("Tab");
  await expect(page.locator("#ilb-image")).toBeVisible();
  await expectImage(page, "images/demo2.jpg");
  await page.keyboard.press("Escape");
  await expect(page.locator("#ilb-image")).toBeHidden();
});

test("captures keyboard focus", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.locator("#ilb-image")).toBeVisible();
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.locator("#ilb-image")).toBeHidden();
});

test("ignores the arrow keys when the keyboard is disabled", async ({
  page,
}) => {
  await page.goto("/fixtures.html");
  await page.getByTestId("no-keyboard").getByRole("link").nth(1).click();
  await expectImage(page, "images/demo2.jpg");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  await settle();
  await expectImage(page, "images/demo2.jpg");
});

// Otherwise a keyboard user would be trapped in the modal dialog without a close button
test("closes on escape when the keyboard is disabled", async ({ page }) => {
  await page.goto("/fixtures.html");
  await page.getByTestId("no-keyboard").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("Escape");
  await expect(page.locator("#ilb-image")).toBeHidden();
  // The gallery still has to be usable afterwards
  await page.getByTestId("no-keyboard").getByRole("link").nth(1).click();
  await expectImage(page, "images/demo2.jpg");
});

test("closes on escape without closedby when the keyboard is disabled", async ({
  page,
}) => {
  // Stands in for browsers without `closedby`
  await page.addInitScript(() => {
    // eslint-disable-next-line compat/compat -- The test browsers all have <dialog>
    Reflect.deleteProperty(HTMLDialogElement.prototype, "closedBy");
  });
  await page.goto("/fixtures.html");
  await page.evaluate(() => {
    document.getElementById("ilb-container")?.removeAttribute("closedby");
  });
  await page.getByTestId("no-keyboard").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("Escape");
  await expect(page.locator("#ilb-image")).toBeHidden();
  await page.getByTestId("no-keyboard").getByRole("link").nth(1).click();
  await expectImage(page, "images/demo2.jpg");
});

test("closes when the browser closes the dialog", async ({ page }) => {
  await page.goto("/fixtures.html");
  await page.getByTestId("no-keyboard").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  // Stands in for the Android back button in browsers without `closedby`
  await page.evaluate(() => {
    document.querySelector<HTMLDialogElement>("#ilb-container")?.close();
  });
  // The closed dialog hides the image before the lightbox has let go of it
  await expect(page.locator("#ilb-image")).toHaveCount(0);
  await page.getByTestId("no-keyboard").getByRole("link").nth(1).click();
  await expectImage(page, "images/demo2.jpg");
});

test("still navigates with the arrows when the keyboard is disabled", async ({
  page,
}) => {
  await page.goto("/fixtures.html");
  await page.getByTestId("no-keyboard").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  // Only the keyboard is disabled, the rest of the navigation still works
  await page.getByRole("button", { name: "Next image" }).click();
  await expectImage(page, "images/demo2.jpg");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Close" })
    .dispatchEvent("click");
  await expect(page.locator("#ilb-image")).toBeHidden();
  await page.getByTestId("no-keyboard").getByRole("link").nth(2).click();
  await expectImage(page, "images/demo3.jpg");
});

// Like WebKit when escape leaves fullscreen: the browser takes the keydown and only the keyup reaches the page
test("ignores an escape keyup without a keydown", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.up("Escape");
  // Closing would be done by the time the next key is handled
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo2.jpg");
  await page.keyboard.press("Escape");
  await expect(page.locator("#ilb-image")).toBeHidden();
});

test("ignores an escape keyup after only repeated keydowns", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await page.evaluate(() => {
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", repeat: true }),
    );
  });
  await page.keyboard.up("Escape");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo2.jpg");
});

test("closes on escape with the keydown stopped by the page", async ({
  page,
}) => {
  await page.goto("/");
  // Before opening, but after the lightbox was imported
  await page.evaluate(() => {
    window.addEventListener(
      "keydown",
      (e) => {
        e.stopImmediatePropagation();
      },
      true,
    );
  });
  await page.getByTestId("basic").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("Escape");
  await expect(page.locator("#ilb-image")).toBeHidden();
});

test("stays open when the page stops the escape keyup", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await page.evaluate(() => {
    document.body.addEventListener("keyup", (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
      }
    });
  });
  await page.keyboard.press("Escape");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo2.jpg");
});

test("ignores an escape keyup after the window lost focus", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.down("Escape");
  await page.evaluate(() => {
    window.dispatchEvent(new Event("blur"));
  });
  await page.keyboard.up("Escape");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo2.jpg");
});

test("reaches the controls in order with tab, and activates them", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("navigation").getByRole("link").nth(1).click();
  await expectImage(page, "images/demo2.jpg");
  const container = page.getByRole("dialog");
  await page.keyboard.press("Tab");
  await expect(container.getByRole("button", { name: "Close" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    container.getByRole("button", { name: "Previous image" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("Tab");
  await expect(
    container.getByRole("button", { name: "Next image" }),
  ).toBeFocused();
  await page.keyboard.press(" ");
  await expectImage(page, "images/demo2.jpg");
  await page.keyboard.press("Tab");
  await expect(
    container.getByRole("button", { name: "Toggle fullscreen" }),
  ).toBeFocused();
  const group = container.getByRole("group", { name: "Choose an image" });
  await page.keyboard.press("Tab");
  await expect(group.getByRole("button", { name: "Image 1" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("Tab");
  await expect(group.getByRole("button", { name: "Image 2" })).toBeFocused();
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
