import { expect, test } from "playwright-test-coverage";

import { media } from "./helpers";

/*
 * Playwright hides the scrollbars in headless Chromium. Launch options can only
 * be set for a whole file. The other browsers may have overlay scrollbars,
 * which take up no space, so there the test may pass regardless.
 */
test.use({
  launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] },
  viewport: { height: 900, width: 600 },
});

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
  await page.goto("/options.html");
});

for (const key of ["ArrowLeft", "ArrowRight"]) {
  test(`shows no scrollbar while changing images with ${key}`, async ({
    page,
  }) => {
    await page.getByTestId("slow-transition-2").click();
    await expect(media(page)).toHaveCSS("opacity", "1");
    await page.keyboard.press(key);
    await expect(media(page)).toHaveCount(2);
    const state = await page.getByRole("dialog").evaluate((container) => ({
      height: container.clientHeight,
      // Two only until the transition finishes
      items: container.querySelectorAll(".ilb-image-container").length,
      width: container.clientWidth,
    }));
    expect(state).toStrictEqual({ height: 900, items: 2, width: 600 });
  });
}
