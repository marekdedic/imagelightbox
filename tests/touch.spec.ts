import type { Page } from "@playwright/test";

import { expect, test } from "playwright-test-coverage";

import { currentImage, expectImage, settle } from "./helpers";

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
  await page.goto("/");
  await page.getByTestId("quit").getByRole("link").nth(1).click();
  await expectImage(page, "images/demo2.jpg");
  await settle();
}

async function swipe(
  page: Page,
  from: number,
  to: number,
  end: "touchcancel" | "touchend" = "touchend",
): Promise<void> {
  await touch(page, [
    ["touchstart", from],
    ["touchmove", to],
    [end, to],
  ]);
}

/*
 * Desktop browsers don't all expose the Touch constructor, so the handlers -
 * which only ever read touches[0].pageX - are fed a minimal stand-in.
 *
 * A keyup step stands in for a key press in the middle of the gesture.
 *
 * Returns the inline transition style of the touched image right after the last
 * event: with animationSpeed 0 an image that was navigated away from is only
 * removed in a later task, and its transition cannot be observed otherwise.
 */
async function touch(
  page: Page,
  steps: Array<["keyup", string] | [string, number]>,
): Promise<{ left: string; transitionProperty: string }> {
  return page.evaluate((events) => {
    const image = document.getElementById("ilb-image");
    for (const [type, value] of events) {
      if (typeof value === "string") {
        document.dispatchEvent(
          new KeyboardEvent(type, { bubbles: true, key: value }),
        );
        continue;
      }
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(event, "touches", { value: [{ pageX: value }] });
      image?.dispatchEvent(event);
    }
    return {
      left: image?.style.left ?? "",
      transitionProperty: image?.style.transitionProperty ?? "",
    };
  }, steps);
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
      ["touchstart", 300],
      ["touchmove", 100],
      ["touchend", 100],
    ]),
  ).toMatchObject({ left: "-300px" });
  await expectImage(page, "images/demo3.jpg");
});

test("fades a swiped image out in place when it closes the lightbox", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").nth(2).click();
  await expectImage(page, "images/demo3.jpg");
  await settle();
  expect(
    await touch(page, [
      ["touchstart", 300],
      ["touchmove", 100],
      ["touchend", 100],
    ]),
  ).toMatchObject({ left: "-200px" });
  await expect(page.locator("#ilb-image")).toHaveCount(0);
});

test("doesn't drag an outgoing image on a second swipe", async ({ page }) => {
  await openMiddleImage(page);
  expect(
    await touch(page, [
      ["touchstart", 300],
      ["touchmove", 100],
      ["touchend", 100],
      ["touchstart", 300],
      ["touchmove", 100],
      ["touchend", 100],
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
      ["touchstart", 300],
      ["touchmove", 100],
      ["keyup", "ArrowRight"],
    ]),
  ).toStrictEqual({ left: "-300px", transitionProperty: "left, opacity" });
  await expectImage(page, "images/demo3.jpg");
});

test("follows the finger while swiping", async ({ page }) => {
  await openMiddleImage(page);
  await touch(page, [
    ["touchstart", 100],
    ["touchmove", 130],
  ]);
  await expect(currentImage(page)).toHaveCSS("left", "30px");
});

test("ignores a swipe shorter than the threshold", async ({ page }) => {
  await openMiddleImage(page);
  await swipe(page, 100, 130);
  await expectImage(page, "images/demo2.jpg");
  // The image snaps back into place
  await expect(currentImage(page)).toHaveCSS("left", "0px");
});

test("ignores a cancelled swipe", async ({ page }) => {
  await openMiddleImage(page);
  await swipe(page, 300, 100, "touchcancel");
  await expectImage(page, "images/demo2.jpg");
  await expect(currentImage(page)).toHaveCSS("left", "0px");
});

test("moves one item on a swipe of a video shown before", async ({ page }) => {
  await page.goto("/fixtures.html");
  await page.getByTestId("video-without-controls").locator("a").nth(1).click();
  await expect(page.locator("video#ilb-image")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo3.jpg");
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("video#ilb-image")).toBeVisible();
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
  await page.goto("/");
  await page.getByTestId("video").locator("a").nth(1).click();
  await expect(page.locator("video#ilb-image")).toBeVisible();
  await settle();
  // A drag along the seek bar reaches the video as a touch on the video itself
  expect(
    await touch(page, [
      ["touchstart", 300],
      ["touchmove", 100],
    ]),
  ).toMatchObject({ left: "0px" });
  await touch(page, [["touchend", 100]]);
  await settle();
  await expect(page.locator("video#ilb-image")).toBeVisible();
  await expect(page.locator("#ilb-image")).toHaveCount(1);
});

/*
 * The outgoing image keeps its listeners until its transition ends, so it can
 * still be touched right after the swipe that replaced it.
 */
test("doesn't repeat a swipe on a later tap", async ({ page }) => {
  await openMiddleImage(page);
  await touch(page, [
    ["touchstart", 300],
    ["touchmove", 100],
    ["touchend", 100],
    ["touchstart", 100],
    ["touchend", 100],
  ]);
  await settle();
  await expectImage(page, "images/demo3.jpg");
});
