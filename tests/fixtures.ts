import { test as coverageTest } from "playwright-test-coverage";

export { expect } from "playwright-test-coverage";

declare global {
  interface Window {
    /**
     * For key presses that must come in the same task as something else on the
     * page. Otherwise, use the keyboard of Playwright.
     */
    pressKey(key: string): void;
  }
}

export const test = coverageTest.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      // Playwright runs the script in a function, so a declaration wouldn't be global
      Object.assign(window, {
        pressKey: (key: string): void => {
          for (const type of ["keydown", "keyup"]) {
            document.dispatchEvent(
              new KeyboardEvent(type, { bubbles: true, key }),
            );
          }
        },
        TEST: true,
      });
    });
    await use(page);
  },
});
