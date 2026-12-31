import { test as coverageTest } from "playwright-test-coverage";

export { expect } from "playwright-test-coverage";

export const test = coverageTest.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      // Playwright runs the script in a function, so a declaration wouldn't be global
      Object.assign(window, { TEST: true });
    });
    await use(page);
  },
});
