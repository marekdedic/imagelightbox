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

async function pinchOut(page: Page): Promise<void> {
  const [x, y] = await imageCentre(page);
  await gesture(page, [
    { fingers: [[x - 10, y]], type: "start" },
    {
      fingers: [
        [x - 10, y],
        [x + 10, y],
      ],
      type: "start",
    },
    ...Array.from({ length: 10 }, (_, step) => ({
      fingers: [
        [x - 30 - 20 * step, y],
        [x + 30 + 20 * step, y],
      ] as Fingers,
      type: "move" as const,
    })),
    { fingers: [[x - 210, y]], type: "end" },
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
  await pinchOut(page);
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
