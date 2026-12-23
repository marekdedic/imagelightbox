import { expect, test } from "playwright-test-coverage";

import { expectImage, media, settle } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
});

test("can be controlled with image clicks", async ({ page }) => {
  await page.goto("/options.html");
  await page.getByTestId("basic-1").click();
  await expect(media(page)).toBeVisible();
  await expectImage(page, "images/demo1.jpg");
  await settle();
  await media(page).click({ position: { x: 200, y: 32 } });
  await expectImage(page, "images/demo2.jpg");
  await settle();
  await media(page).click({ position: { x: 200, y: 32 } });
  await expectImage(page, "images/demo3.jpg");
  await settle();
  await media(page).click({ position: { x: 20, y: 32 } });
  await expectImage(page, "images/demo2.jpg");
});

for (const { direction, scroll, side, target } of [
  { direction: "ltr", scroll: 600, side: "left", target: "images/demo1.jpg" },
  { direction: "rtl", scroll: -600, side: "right", target: "images/demo3.jpg" },
]) {
  test(`navigates by the clicked side of the image on a horizontally scrolled ${direction} page`, async ({
    page,
  }) => {
    await page.goto("/options.html");
    await page.evaluate(
      ([dir, left]) => {
        document.documentElement.dir = dir;
        document.body.style.width = "300vw";
        window.scrollTo(left, 0);
      },
      [direction, scroll] as const,
    );
    // A real click would scroll the page back to the link
    await page.getByTestId("basic-2").dispatchEvent("click");
    await expectImage(page, "images/demo2.jpg");
    await settle();
    expect(await page.evaluate(() => window.scrollX)).toBe(scroll);
    const width = await media(page).evaluate((e) => e.clientWidth);
    await media(page).click({
      position: { x: side === "left" ? 5 : width - 5, y: 32 },
    });
    await expectImage(page, target);
  });
}

test("can be controlled with arrows", async ({ page }) => {
  await page.goto("/options.html");
  await page.getByTestId("quit-1").click();
  await expect(media(page)).toBeVisible();
  await expectImage(page, "images/demo1.jpg");
  await page.getByRole("button", { name: "Next image" }).click();
  await expectImage(page, "images/demo2.jpg");
  await page.getByRole("button", { name: "Next image" }).click();
  await expectImage(page, "images/demo3.jpg");
  await page.getByRole("button", { name: "Previous image" }).click();
  await expectImage(page, "images/demo2.jpg");
  await page.getByRole("button", { name: "Next image" }).click();
  await expectImage(page, "images/demo3.jpg");
  await page.getByRole("button", { name: "Next image" }).click();
  await expectImage(page, "images/demo1.jpg");
  await page.getByRole("button", { name: "Previous image" }).click();
  await expectImage(page, "images/demo3.jpg");
});
