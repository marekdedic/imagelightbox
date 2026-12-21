import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "playwright-test-coverage";

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
});

// Only the lightbox is checked, the demo page around it isn't part of the library
const galleries: Array<{
  index: number;
  media: "img" | "video";
  name: string;
  testId: string;
}> = [
  { index: 0, media: "img", name: "the default decorations", testId: "basic" },
  { index: 0, media: "img", name: "no decorations", testId: "minimal" },
  { index: 0, media: "img", name: "a caption", testId: "caption" },
  { index: 0, media: "img", name: "the navigation", testId: "navigation" },
  { index: 1, media: "video", name: "a video", testId: "video" },
];

for (const { index, media, name, testId } of galleries) {
  test(`has no detectable accessibility violations with ${name}`, async ({
    page,
  }) => {
    await page.goto("/");
    // A video link has no href, so it has no link role
    await page.getByTestId(testId).locator("a").nth(index).click();
    await expect(page.locator(`${media}#ilb-image`)).toBeVisible();
    await expect(page.locator("#ilb-activity-indicator")).toBeHidden();
    const results = await new AxeBuilder({ page })
      .include("#ilb-container")
      .analyze();
    expect(results.violations).toStrictEqual([]);
  });
}
