import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "playwright-test-coverage";

import { media } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
});

// Only the lightbox is checked, the test page around it isn't part of the library
const galleries: Array<{ index: number; name: string; testId: string }> = [
  { index: 0, name: "the default decorations", testId: "basic" },
  { index: 0, name: "no decorations", testId: "minimal" },
  { index: 0, name: "a caption", testId: "caption" },
  { index: 0, name: "the navigation", testId: "navigation" },
  { index: 1, name: "a video", testId: "video" },
];

for (const { index, name, testId } of galleries) {
  test(`has no detectable accessibility violations with ${name}`, async ({
    page,
  }) => {
    await page.goto(testId === "video" ? "/video.html" : "/options.html");
    await page.getByTestId(`${testId}-${(index + 1).toString()}`).click();
    await expect(media(page)).toBeVisible();
    await expect(page.locator("#ilb-activity-indicator")).toBeHidden();
    const results = await new AxeBuilder({ page })
      .include("#ilb-container")
      .analyze();
    expect(results.violations).toStrictEqual([]);
  });
}
