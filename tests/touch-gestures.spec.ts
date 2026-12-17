import type { Page } from "@playwright/test";

import { expect, test } from "playwright-test-coverage";

import { currentImage, expectImage, settle } from "./helpers";

/*
 * Whether a gesture is left to the page or taken over by the browser (which
 * then cancels its pointers) is only decided for real input. Only Chromium can
 * be fed that, through the DevTools protocol, and only as a mobile device, as
 * desktop Chromium doesn't pinch-zoom on touch.
 */
// eslint-disable-next-line playwright/no-skipped-test -- Only Chromium takes real touch input
test.skip(({ browserName }) => browserName !== "chromium");

test.use({
  hasTouch: true,
  isMobile: true,
  viewport: { height: 800, width: 400 },
});

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
});

// The fingers on the screen, in CSS pixels from the corner of the visual viewport
type Fingers = Array<[number, number]>;

async function drag(page: Page, distance: number): Promise<void> {
  const [x, y] = await imageCentre(page);
  await gesture(page, [
    { fingers: [[x, y]], type: "start" },
    ...Array.from({ length: 10 }, (_, step) => ({
      fingers: [[x + (distance * (step + 1)) / 10, y]] as Fingers,
      type: "move" as const,
    })),
    { fingers: [], type: "end" },
  ]);
}

/*
 * Plays a gesture as one touch event per step. Fingers are numbered by their
 * place in a step, so a finger can only be lifted after those listed after it.
 */
async function gesture(
  page: Page,
  steps: Array<{ fingers: Fingers; type: "end" | "move" | "start" }>,
): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const types = {
    end: "touchEnd",
    move: "touchMove",
    start: "touchStart",
  } as const;
  for (const { fingers, type } of steps) {
    // eslint-disable-next-line no-await-in-loop -- The steps must reach the browser in order
    await cdp.send("Input.dispatchTouchEvent", {
      touchPoints: fingers.map(([x, y], id) => ({ id, x, y })),
      type: types[type],
    });
  }
}

async function imageCentre(page: Page): Promise<[number, number]> {
  return currentImage(page).evaluate((image) => {
    const rect = image.getBoundingClientRect();
    return [
      rect.x + rect.width / 2 - (window.visualViewport?.offsetLeft ?? 0),
      rect.y + rect.height / 2 - (window.visualViewport?.offsetTop ?? 0),
    ];
  });
}

async function openMiddleImage(page: Page): Promise<void> {
  await page.goto("/");
  await page.getByTestId("quit").getByRole("link").nth(1).click();
  await expectImage(page, "images/demo2.jpg");
  await settle();
}

async function pinch(page: Page, distance: number): Promise<void> {
  const [x, y] = await imageCentre(page);
  const spread = (step: number): number => 150 + (distance * step) / 10;
  await gesture(page, [
    { fingers: [[x - spread(0), y]], type: "start" },
    {
      fingers: [
        [x - spread(0), y],
        [x + spread(0), y],
      ],
      type: "start",
    },
    ...Array.from({ length: 10 }, (_, step) => ({
      fingers: [
        [x - spread(step + 1), y],
        [x + spread(step + 1), y],
      ] as Fingers,
      type: "move" as const,
    })),
    { fingers: [[x - spread(10), y]], type: "end" },
    { fingers: [], type: "end" },
  ]);
}

async function viewportScale(page: Page): Promise<number> {
  return page.evaluate(() => window.visualViewport?.scale ?? 1);
}

test("goes to the next image on a swipe to the left", async ({ page }) => {
  await openMiddleImage(page);
  await drag(page, -150);
  await expectImage(page, "images/demo3.jpg");
});

test("zooms rather than navigates on a pinch", async ({ page }) => {
  await openMiddleImage(page);
  const initialScale = await viewportScale(page);
  await pinch(page, 200);
  await settle();
  await expectImage(page, "images/demo2.jpg");
  expect(await viewportScale(page)).toBeGreaterThan(initialScale);
});

test("takes a tap on the image for a click", async ({ page }) => {
  await openMiddleImage(page);
  const [x, y] = await imageCentre(page);
  await gesture(page, [
    { fingers: [[x, y]], type: "start" },
    { fingers: [], type: "end" },
  ]);
  // The gallery has quitOnImgClick
  await expect(page.locator("#ilb-image")).toHaveCount(0);
});

test("pans rather than navigates on a drag while zoomed in", async ({
  page,
}) => {
  await openMiddleImage(page);
  await pinch(page, 200);
  const offset = await page.evaluate(() => window.visualViewport?.offsetLeft);
  await drag(page, 150);
  await settle();
  await expectImage(page, "images/demo2.jpg");
  expect(await page.evaluate(() => window.visualViewport?.offsetLeft)).not.toBe(
    offset,
  );
});

test("swipes again once zoomed back out", async ({ page }) => {
  /*
   * Synthesized pinches in emulated Chromium don't zoom all the way back out on
   * a page without a device-width viewport, the docs page among them.
   */
  await page.goto("/fixtures.html");
  await page.getByTestId("no-keyboard").getByRole("link").nth(1).click();
  await expectImage(page, "images/demo2.jpg");
  await settle();
  const initialScale = await viewportScale(page);
  await pinch(page, 200);
  await pinch(page, -145);
  // Possibly further out than it started, as the page is wider than the screen
  expect(await viewportScale(page)).toBeLessThanOrEqual(initialScale);
  await drag(page, -150);
  await expectImage(page, "images/demo3.jpg");
});

test.describe("with a pen", () => {
  test("goes to the next image on a swipe lifted off the image", async ({
    page,
  }) => {
    await openMiddleImage(page);
    const [x, y] = await imageCentre(page);
    const below = await currentImage(page).evaluate(
      (image) => image.getBoundingClientRect().bottom + 20,
    );
    const cdp = await page.context().newCDPSession(page);
    // Unlike a finger, a pen isn't captured by the element it went down on
    for (const [type, toX, toY] of [
      ["mousePressed", x, y],
      ["mouseMoved", x - 75, (y + below) / 2],
      ["mouseMoved", x - 150, below],
      ["mouseReleased", x - 150, below],
    ] as const) {
      // eslint-disable-next-line no-await-in-loop -- The steps must reach the browser in order
      await cdp.send("Input.dispatchMouseEvent", {
        button: "left",
        buttons: type === "mouseReleased" ? 0 : 1,
        clickCount: 1,
        pointerType: "pen",
        type,
        x: toX,
        y: toY,
      });
    }
    await expectImage(page, "images/demo3.jpg");
  });
});
