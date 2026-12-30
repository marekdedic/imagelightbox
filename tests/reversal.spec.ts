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
 * Moves on from the marked element and, partway through its transition, back to
 * it, then samples it every frame for the given time. The first sample is from
 * just before moving back. The transition is moved to that point rather than
 * waited for, and all in one task, so that a loaded browser can't finish it or
 * remove the element first.
 */
async function reverseAndSample(
  page: Page,
  duration: number,
): Promise<Array<Sample>> {
  return page.evaluate(async (sampleFor) => {
    const element = document.querySelector<HTMLElement>("[data-marked]");
    if (element === null) {
      throw new Error("No element is marked");
    }
    const press = (key: string): void => {
      for (const type of ["keydown", "keyup"]) {
        document.dispatchEvent(new KeyboardEvent(type, { bubbles: true, key }));
      }
    };
    const samples: Array<Sample> = [];
    const sample = (): void => {
      const style = getComputedStyle(element);
      samples.push({
        connected: element.isConnected,
        left: parseFloat(style.left) || 0,
        opacity: parseFloat(style.opacity),
      });
    };
    press("ArrowRight");
    for (const transition of element.getAnimations()) {
      transition.currentTime = 300;
    }
    sample();
    press("ArrowLeft");
    const end = performance.now() + sampleFor;
    return new Promise<Array<Sample>>((resolve) => {
      const sampleFrame = (): void => {
        sample();
        if (performance.now() < end) {
          requestAnimationFrame(sampleFrame);
        } else {
          resolve(samples);
        }
      };
      sampleFrame();
    });
  }, duration);
}

test("brings an item back from where it is when shown again while fading out", async ({
  page,
}) => {
  await openAndMark(page, 1);
  // Longer than the transition, after which the element would be removed
  const samples = await reverseAndSample(page, 1300);
  expect(samples.every((s) => s.connected)).toBe(true);
  // Part of the way out when it is shown again
  const [{ left, opacity }] = samples;
  expect(opacity).toBeGreaterThan(0.05);
  expect(opacity).toBeLessThan(0.95);
  expect(Math.abs(left)).toBeGreaterThan(5);
  // It turns back from there, rather than starting again from nothing or going on
  expect(Math.min(...samples.map((s) => s.opacity))).toBeGreaterThan(
    opacity - 0.05,
  );
  expect(Math.max(...samples.map((s) => Math.abs(s.left)))).toBeLessThan(
    Math.abs(left) + 5,
  );
  // Waited for, as a loaded browser may not have finished by the end of the samples
  await expect(media(page)).toHaveCount(1);
  await expect(media(page)).toHaveAttribute("data-marked");
  await expect(media(page)).toHaveCSS("opacity", "1");
  await expect(media(page)).toHaveCSS("left", "0px");
});

test("closes while an item is coming back", async ({ page }) => {
  await openAndMark(page, 1);
  await reverseAndSample(page, 200);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(media(page)).toHaveCount(0);
  await page.getByTestId("slow-reversal-2").click();
  await expect(media(page)).toHaveCSS("opacity", "1");
  await expect(media(page)).toHaveCount(1);
});

/*
 * Opens the gallery and presses the keys all in one task once its first image
 * is shown, so that it is certainly still leaving. Closes the gallery once an
 * image is loaded, and collects the events from the keys on.
 */
async function pressAndCollectEvents(
  page: Page,
  keys: Array<string>,
): Promise<Array<string>> {
  await openAndMark(page, 0);
  return page.evaluate(async (pressed) => {
    const press = (key: string): void => {
      for (const type of ["keydown", "keyup"]) {
        document.dispatchEvent(new KeyboardEvent(type, { bubbles: true, key }));
      }
    };
    const events: Array<string> = [];
    for (const type of ["ilb:quit", "ilb:loaded", "ilb:previous", "ilb:next"]) {
      document.addEventListener(type, () => {
        events.push(type);
        if (type === "ilb:loaded") {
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
  }, keys);
}

test("fires no navigation event after a loaded listener closes the gallery", async ({
  page,
}) => {
  expect(
    await pressAndCollectEvents(page, ["ArrowRight", "ArrowLeft"]),
  ).toStrictEqual(["ilb:next", "ilb:previous", "ilb:loaded", "ilb:quit"]);
});
