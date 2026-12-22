import type { Page } from "@playwright/test";

import { expect, test } from "playwright-test-coverage";

import { media } from "./helpers";

interface Sample {
  connected: boolean;
  left: number;
  opacity: number;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
  await page.goto("/video.html");
});

async function openAndMark(page: Page, index: number): Promise<void> {
  await page.getByTestId(`slow-reversal-${(index + 1).toString()}`).click();
  await expect(media(page)).toHaveCSS("opacity", "1");
  await media(page).evaluate((element) => {
    element.dataset["marked"] = "";
  });
}

/*
 * Presses the keys in order, each the given time after the previous one, in
 * the same task as it for a time of 0, or once the marked element is partway
 * out, and samples the marked element every frame from the last key on. Done
 * in the page, so that the timing doesn't depend on the round trips of the
 * test. A loaded browser may start a transition late, hence waiting for the
 * element rather than for a time to be partway out.
 */
async function pressAndSample(
  page: Page,
  keys: Array<[string, "partway" | number]>,
  duration: number,
): Promise<Array<Sample>> {
  return page.evaluate(
    async ({ duration: sampleFor, keys: steps }) => {
      const element = document.querySelector<HTMLElement>("[data-marked]");
      if (element === null) {
        throw new Error("No element is marked");
      }
      for (const [key, delay] of steps) {
        if (delay === "partway") {
          // eslint-disable-next-line no-await-in-loop -- The keys are pressed one after another
          await new Promise<void>((resolve) => {
            const check = (): void => {
              // Also once it is gone, which a browser too loaded to render it before its view is removed leaves to the assertions
              if (
                !element.isConnected ||
                parseFloat(getComputedStyle(element).opacity) < 0.7
              ) {
                resolve();
              } else {
                requestAnimationFrame(check);
              }
            };
            check();
          });
        } else if (delay > 0) {
          // eslint-disable-next-line no-await-in-loop -- The keys are pressed one after another
          await new Promise((resolve) => {
            setTimeout(resolve, delay);
          });
        }
        for (const type of ["keydown", "keyup"]) {
          document.dispatchEvent(
            new KeyboardEvent(type, { bubbles: true, key }),
          );
        }
      }
      const samples: Array<Sample> = [];
      const end = performance.now() + sampleFor;
      return new Promise<Array<Sample>>((resolve) => {
        const sample = (): void => {
          const style = getComputedStyle(element);
          samples.push({
            connected: element.isConnected,
            left: parseFloat(style.left) || 0,
            opacity: parseFloat(style.opacity),
          });
          if (performance.now() < end) {
            requestAnimationFrame(sample);
          } else {
            resolve(samples);
          }
        };
        sample();
      });
    },
    { duration, keys },
  );
}

for (const [name, index] of [
  ["an image", 0],
  ["a video", 1],
] as const) {
  test(`brings ${name} back from where it is when shown again while fading out`, async ({
    page,
  }) => {
    await openAndMark(page, index);
    const samples = await pressAndSample(
      page,
      [
        ["ArrowRight", 0],
        ["ArrowLeft", "partway"],
      ],
      1300,
    );
    expect(samples.every((s) => s.connected)).toBe(true);
    // Part of the way out when it is shown again
    expect(samples[0].opacity).toBeGreaterThan(0.05);
    expect(samples[0].opacity).toBeLessThan(0.95);
    // It goes on fading until it is taken over, a task after the key, and then turns back rather than starting again from nothing
    expect(Math.min(...samples.map((s) => s.opacity))).toBeGreaterThan(
      Math.max(0.05, samples[0].opacity - 0.2),
    );
    // Waited for, as a loaded browser may not have finished by the end of the samples
    await expect(media(page)).toHaveCount(1);
    await expect(media(page)).toHaveAttribute("data-marked");
    await expect(media(page)).toHaveCSS("opacity", "1");
    await expect(media(page)).toHaveCSS("left", "0px");
  });
}

test("leaves a fading video alone when a view of it is left before it is shown", async ({
  page,
}) => {
  await openAndMark(page, 1);
  const samples = await pressAndSample(
    page,
    [
      ["ArrowRight", 0],
      // Both in the same task, so that the second view of the video is left before it is added
      ["ArrowLeft", "partway"],
      ["ArrowRight", 0],
    ],
    1000,
  );
  const shown = samples.filter((s) => s.connected);
  expect(shown.length).toBeGreaterThan(0);
  // Still heading 100 px left, the way it went out, and fading
  expect(Math.min(...shown.map((s) => s.left))).toBeGreaterThanOrEqual(-100.5);
  expect(
    shown.slice(1).every((s, i) => s.opacity <= shown[i].opacity + 0.01),
  ).toBe(true);
  await expect(media(page)).toHaveCount(1);
  await expect(media(page)).toHaveAttribute("src", "images/demo3.jpg");
});

test("ends up on the right item when going back and forth quickly", async ({
  page,
}) => {
  await openAndMark(page, 1);
  await pressAndSample(
    page,
    [
      ["ArrowRight", 0],
      ["ArrowLeft", 150],
      ["ArrowRight", 150],
      ["ArrowLeft", 150],
    ],
    1300,
  );
  await expect(media(page)).toHaveCount(1);
  await expect(media(page)).toHaveAttribute("data-marked");
  await expect(media(page)).toHaveCSS("opacity", "1");
  await expect(page.locator(".ilb-image-container")).toHaveCount(1);
});

test("closes while an item is coming back", async ({ page }) => {
  await openAndMark(page, 1);
  await pressAndSample(
    page,
    [
      ["ArrowRight", 0],
      ["ArrowLeft", "partway"],
    ],
    200,
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(media(page)).toHaveCount(0);
  await page.getByTestId("slow-reversal-2").click();
  await expect(media(page)).toHaveCSS("opacity", "1");
  await expect(media(page)).toHaveCount(1);
});

/*
 * Opens the gallery and presses the keys all in one task once its first image
 * is shown, so that it is certainly still leaving. Collects the events from the
 * keys on.
 */
async function pressAndCollectEvents(
  page: Page,
  keys: Array<string>,
  closeOnLoaded = false,
): Promise<Array<string>> {
  await openAndMark(page, 0);
  return page.evaluate(
    async ({ close, keys: pressed }) => {
      const press = (key: string): void => {
        for (const type of ["keydown", "keyup"]) {
          document.dispatchEvent(
            new KeyboardEvent(type, { bubbles: true, key }),
          );
        }
      };
      const events: Array<string> = [];
      for (const type of [
        "ilb:quit",
        "ilb:loaded",
        "ilb:previous",
        "ilb:next",
      ]) {
        document.addEventListener(type, () => {
          events.push(type);
          if (close && type === "ilb:loaded") {
            press("Escape");
          }
        });
      }
      for (const key of pressed) {
        press(key);
      }
      await new Promise((resolve) => {
        setTimeout(resolve, 300);
      });
      return events;
    },
    { close: closeOnLoaded, keys },
  );
}

test("fires the loaded event of an image coming back after the navigation event", async ({
  page,
}) => {
  expect(
    await pressAndCollectEvents(page, ["ArrowRight", "ArrowLeft"]),
  ).toStrictEqual(["ilb:next", "ilb:previous", "ilb:loaded"]);
});

test("fires no navigation event after a loaded listener closes the gallery", async ({
  page,
}) => {
  expect(
    await pressAndCollectEvents(page, ["ArrowRight", "ArrowLeft"], true),
  ).toStrictEqual(["ilb:next", "ilb:previous", "ilb:loaded", "ilb:quit"]);
});

test("fires a loaded event after each navigation event of an image coming back twice at once", async ({
  page,
}) => {
  expect(
    await pressAndCollectEvents(page, [
      "ArrowRight",
      "ArrowLeft",
      "ArrowRight",
      "ArrowLeft",
    ]),
  ).toStrictEqual([
    "ilb:next",
    "ilb:previous",
    "ilb:loaded",
    "ilb:next",
    "ilb:previous",
    "ilb:loaded",
  ]);
});
