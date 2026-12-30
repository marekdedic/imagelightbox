import { test as coverageTest } from "playwright-test-coverage";

export { expect } from "playwright-test-coverage";

export const test = coverageTest.extend({
  page: async ({ page }, use) => {
    await page.addInitScript({ path: "tests/init.ts" });
    await use(page);
  },
});
