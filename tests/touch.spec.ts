import type { Page } from "@playwright/test";

import { expect, test } from "playwright-test-coverage";

import { expectImage, media, settle, video } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
});

/*
 * The quit gallery is used because it has quitOnEnd disabled, so a swipe in
 * either direction from the middle image stays inside the gallery.
 */
async function openMiddleImage(page: Page): Promise<void> {
  await page.goto("/options.html");
  await page.getByTestId("quit-2").click();
  await expectImage(page, "images/demo2.jpg");
  await settle();
}

async function swipe(
  page: Page,
  from: number,
  to: number,
  end: "pointercancel" | "pointerup" = "pointerup",
): Promise<void> {
  await touch(page, [
    ["pointerdown", from],
    ["pointermove", to],
    [end, to],
  ]);
}

/*
 * Dispatches pointer events at the image, of the finger given as the third
 * element of a step (the first finger by default). Unlike real input, these
 * are never cancelled by the browser taking the gesture over, which the tests
 * in touch-gestures.spec.ts cover in Chromium.
 *
 * A keyup step stands in for a key press in the middle of the gesture.
 *
 * Returns the inline transition style of the touched image right after the last
 * event: with animationSpeed 0 an image that was navigated away from is only
 * removed in a later task, and its transition cannot be observed otherwise.
 */
async function touch(
  page: Page,
  steps: Array<["keydown" | "keyup", string] | [string, number, number?]>,
  pointerType = "touch",
): Promise<{ left: string; transitionProperty: string }> {
  return page.evaluate(
    ([events, type]) => {
      const image = document.getElementById("ilb-image");
      // Synthetic pointers aren't on the screen, and capturing one throws
      if (image !== null) {
        image.setPointerCapture = (): void => undefined;
      }
      for (const [eventType, value, finger = 1] of events) {
        if (typeof value === "string") {
          document.dispatchEvent(
            new KeyboardEvent(eventType, { bubbles: true, key: value }),
          );
          continue;
        }
        image?.dispatchEvent(
          new PointerEvent(eventType, {
            bubbles: true,
            cancelable: true,
            clientX: value,
            isPrimary: finger === 1,
            pointerId: finger,
            pointerType: type,
          }),
        );
      }
      return {
        left: image?.style.left ?? "",
        transitionProperty: image?.style.transitionProperty ?? "",
      };
    },
    [steps, pointerType] as const,
  );
}

test("goes to the next image on a swipe to the left", async ({ page }) => {
  await openMiddleImage(page);
  await swipe(page, 300, 100);
  await expectImage(page, "images/demo3.jpg");
});

test("goes to the previous image on a swipe to the right", async ({ page }) => {
  await openMiddleImage(page);
  await swipe(page, 100, 300);
  await expectImage(page, "images/demo1.jpg");
});

test("slides a swiped image out from where it was released", async ({
  page,
}) => {
  await openMiddleImage(page);
  expect(
    await touch(page, [
      ["pointerdown", 300],
      ["pointermove", 100],
      ["pointerup", 100],
    ]),
  ).toMatchObject({ left: "-300px" });
  await expectImage(page, "images/demo3.jpg");
});

test("fades a swiped image out in place when it closes the lightbox", async ({
  page,
}) => {
  await page.goto("/options.html");
  await page.getByTestId("basic-3").click();
  await expectImage(page, "images/demo3.jpg");
  await settle();
  expect(
    await touch(page, [
      ["pointerdown", 300],
      ["pointermove", 100],
      ["pointerup", 100],
    ]),
  ).toMatchObject({ left: "-200px" });
  await expect(media(page)).toHaveCount(0);
});

test("doesn't drag an outgoing image on a second swipe", async ({ page }) => {
  await openMiddleImage(page);
  expect(
    await touch(page, [
      ["pointerdown", 300],
      ["pointermove", 100],
      ["pointerup", 100],
      ["pointerdown", 300],
      ["pointermove", 100],
      ["pointerup", 100],
    ]),
  ).toMatchObject({ left: "-300px" });
  // The second swipe still moves on, from the image that replaced the first
  await settle();
  await expectImage(page, "images/demo1.jpg");
});

test("slides a dragged image out when the gallery moves on mid-drag", async ({
  page,
}) => {
  await openMiddleImage(page);
  expect(
    await touch(page, [
      ["pointerdown", 300],
      ["pointermove", 100],
      ["keydown", "ArrowRight"],
      ["keyup", "ArrowRight"],
    ]),
  ).toStrictEqual({ left: "-300px", transitionProperty: "left, opacity" });
  await expectImage(page, "images/demo3.jpg");
});

test("doesn't move again on releasing a drag the gallery moved on from", async ({
  page,
}) => {
  await openMiddleImage(page);
  await touch(page, [
    ["pointerdown", 300],
    ["pointermove", 100],
    ["keydown", "ArrowRight"],
    ["keyup", "ArrowRight"],
    ["pointerup", 100],
  ]);
  await settle();
  await expectImage(page, "images/demo3.jpg");
});

test("doesn't move again on releasing a drag from an image that has left again since", async ({
  page,
}) => {
  await openMiddleImage(page);
  // All in one task, so the image is certainly still leaving each time
  await touch(page, [
    ["keydown", "ArrowRight"],
    ["keyup", "ArrowRight"],
    ["pointerdown", 300],
    ["keydown", "ArrowLeft"],
    ["keyup", "ArrowLeft"],
    ["keydown", "ArrowRight"],
    ["keyup", "ArrowRight"],
    ["pointermove", 100],
    ["pointerup", 100],
  ]);
  await settle();
  await expectImage(page, "images/demo3.jpg");
});

test("snaps back on releasing a drag from an image that has left and come back since", async ({
  page,
}) => {
  await openMiddleImage(page);
  expect(
    await touch(page, [
      ["pointerdown", 300],
      ["keydown", "ArrowRight"],
      ["keyup", "ArrowRight"],
      ["keydown", "ArrowLeft"],
      ["keyup", "ArrowLeft"],
      ["pointermove", 100],
      ["pointerup", 100],
    ]),
  ).toStrictEqual({ left: "0px", transitionProperty: "left, opacity" });
  await settle();
  await expectImage(page, "images/demo2.jpg");
});

test("follows the finger while swiping", async ({ page }) => {
  await openMiddleImage(page);
  await touch(page, [
    ["pointerdown", 100],
    ["pointermove", 130],
  ]);
  await expect(media(page)).toHaveCSS("left", "30px");
});

test("ignores a swipe shorter than the threshold", async ({ page }) => {
  await openMiddleImage(page);
  await swipe(page, 100, 130);
  await expectImage(page, "images/demo2.jpg");
  // The image snaps back into place
  await expect(media(page)).toHaveCSS("left", "0px");
});

test("ignores a cancelled swipe", async ({ page }) => {
  await openMiddleImage(page);
  await swipe(page, 300, 100, "pointercancel");
  await expectImage(page, "images/demo2.jpg");
  await expect(media(page)).toHaveCSS("left", "0px");
});

test("doesn't navigate on a pinch", async ({ page }) => {
  await openMiddleImage(page);
  expect(
    await touch(page, [
      ["pointerdown", 300, 1],
      ["pointerdown", 100, 2],
      ["pointermove", 150, 1],
      ["pointermove", 50, 2],
    ]),
  ).toMatchObject({ left: "0px" });
  await touch(page, [
    ["pointerup", 150, 1],
    ["pointerup", 50, 2],
  ]);
  await settle();
  await expectImage(page, "images/demo2.jpg");
});

/*
 * Clicks the image coming in after a swipe to the next one as soon as it is
 * there, well within the wait for the click ending a pen swipe, which settle()
 * would outlast. A press or key comes before the click if one is given.
 */
async function clickIncomingImage(
  page: Page,
  before?: "keydown" | "pointerdown",
): Promise<void> {
  await page.evaluate(async (type) => {
    const incoming = async (): Promise<HTMLElement> =>
      new Promise((resolve) => {
        const poll = (): void => {
          const image = [
            ...document.querySelectorAll<HTMLElement>("#ilb-image"),
          ].pop();
          if (image?.getAttribute("src") === "images/demo3.jpg") {
            resolve(image);
          } else {
            requestAnimationFrame(poll);
          }
        };
        poll();
      });
    const image = await incoming();
    if (type !== undefined) {
      window.dispatchEvent(new Event(type));
    }
    image.click();
  }, before);
}

async function penSwipe(page: Page): Promise<void> {
  await touch(
    page,
    [
      ["pointerdown", 300],
      ["pointermove", 100],
      ["pointerup", 100],
    ],
    "pen",
  );
}

/*
 * Chromium sends the click to the image the pen went down on, which the real pen
 * test in touch-gestures.spec.ts covers, but a browser may send it to where the
 * pen was released instead.
 */
test("ignores the click ending a pen swipe on the incoming image", async ({
  page,
}) => {
  await openMiddleImage(page);
  await penSwipe(page);
  // The gallery has quitOnImgClick
  await clickIncomingImage(page);
  await settle();
  await expectImage(page, "images/demo3.jpg");
});

test("takes a click right after a finger swipe for a click", async ({
  page,
}) => {
  await openMiddleImage(page);
  await swipe(page, 300, 100);
  await clickIncomingImage(page);
  await expect(media(page)).toHaveCount(0);
});

for (const type of ["keydown", "pointerdown"] as const) {
  test(`takes a click after a pen swipe and a ${type} for a click`, async ({
    page,
  }) => {
    await openMiddleImage(page);
    await penSwipe(page);
    await clickIncomingImage(page, type);
    await expect(media(page)).toHaveCount(0);
  });
}

test("takes a click a while after a pen swipe for a click", async ({
  page,
}) => {
  await openMiddleImage(page);
  await penSwipe(page);
  await expectImage(page, "images/demo3.jpg");
  await settle();
  await media(page).dispatchEvent("click");
  await expect(media(page)).toHaveCount(0);
});

test("still swipes after a pointer it couldn't capture", async ({ page }) => {
  await openMiddleImage(page);
  await page.evaluate(() => {
    // Without the stub in touch(), capturing a pointer that isn't on the screen throws
    document.getElementById("ilb-image")?.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        pointerId: 99,
        pointerType: "touch",
      }),
    );
  });
  await swipe(page, 300, 100);
  await expectImage(page, "images/demo3.jpg");
});

test("doesn't swipe with a mouse", async ({ page }) => {
  await openMiddleImage(page);
  expect(
    await touch(
      page,
      [
        ["pointerdown", 300],
        ["pointermove", 100],
        ["pointerup", 100],
      ],
      "mouse",
    ),
  ).toMatchObject({ left: "0px" });
  await settle();
  await expectImage(page, "images/demo2.jpg");
});

test("still drags the image out with a mouse", async ({
  browserName,
  page,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- Playwright's WebKit crashes on dragging an image
  test.skip(browserName === "webkit");
  await openMiddleImage(page);
  const dragged = page.evaluate(
    async () =>
      new Promise((resolve) => {
        window.addEventListener("dragstart", (e) => {
          resolve(!e.defaultPrevented);
        });
      }),
  );
  const box = await media(page).boundingBox();
  const x = (box?.x ?? 0) + (box?.width ?? 0) / 2;
  const y = (box?.y ?? 0) + (box?.height ?? 0) / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 50, y, { steps: 5 });
  await page.mouse.move(x - 100, y, { steps: 5 });
  expect(await dragged).toBe(true);
  await page.mouse.up();
});

test("moves one item on a swipe of a video shown before", async ({ page }) => {
  await page.goto("/video.html");
  await page.getByTestId("video-without-controls-2").click();
  await expect(video(page)).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo3.jpg");
  await page.keyboard.press("ArrowLeft");
  await expect(video(page)).toBeVisible();
  await settle();
  const events = await page.evaluateHandle(() => {
    const fired: Array<string> = [];
    for (const type of ["ilb:next", "ilb:quit"]) {
      document.addEventListener(type, () => {
        fired.push(type);
      });
    }
    return fired;
  });
  // The gallery quits on its end, so a second step would close the lightbox
  await swipe(page, 300, 100);
  await expectImage(page, "images/demo3.jpg");
  await settle();
  expect(await events.jsonValue()).toStrictEqual(["ilb:next"]);
});

test("doesn't swipe a video with controls", async ({ page }) => {
  await page.goto("/video.html");
  await page.getByTestId("video-2").click();
  await expect(video(page)).toBeVisible();
  await settle();
  // A drag along the seek bar reaches the video as a touch on the video itself
  expect(
    await touch(page, [
      ["pointerdown", 300],
      ["pointermove", 100],
    ]),
  ).toMatchObject({ left: "0px" });
  await touch(page, [["pointerup", 100]]);
  await settle();
  await expect(video(page)).toBeVisible();
  await expect(media(page)).toHaveCount(1);
});

/*
 * The outgoing image keeps its listeners until its transition ends, so it can
 * still be touched right after the swipe that replaced it.
 */
test("doesn't repeat a swipe on a later tap", async ({ page }) => {
  await openMiddleImage(page);
  await touch(page, [
    ["pointerdown", 300],
    ["pointermove", 100],
    ["pointerup", 100],
    ["pointerdown", 100],
    ["pointerup", 100],
  ]);
  await settle();
  await expectImage(page, "images/demo3.jpg");
});

test.describe("without visualViewport", () => {
  // Stands in for Firefox < 91, where it is undefined rather than null
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "visualViewport", { value: undefined });
    });
  });

  test("goes to the next image on a swipe to the left", async ({ page }) => {
    await openMiddleImage(page);
    await swipe(page, 300, 100);
    await expectImage(page, "images/demo3.jpg");
  });
});
