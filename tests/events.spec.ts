import { expect, test } from "./fixtures";
import {
  expectImage,
  media,
  recordedEvents,
  recordEvents,
  settle,
} from "./helpers";

test.beforeEach(async ({ page }) => {
  await recordEvents(page, [
    "ilb:start",
    "ilb:quit",
    "ilb:loaded",
    "ilb:previous",
    "ilb:next",
    "ilb:error",
  ]);
});

test("fires next and previous events when navigating", async ({ page }) => {
  await page.goto("/api.html");
  await page.getByTestId("events-1").click();
  await expect(media(page)).toBeVisible();
  await expect
    .poll(async () => recordedEvents(page))
    .toStrictEqual(["ilb:start", "ilb:loaded"]);
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo2.jpg");
  await expect
    .poll(async () => recordedEvents(page))
    .toStrictEqual(["ilb:start", "ilb:loaded", "ilb:next", "ilb:loaded"]);
  await page.keyboard.press("ArrowLeft");
  await expectImage(page, "images/demo1.jpg");
  await expect
    .poll(async () => recordedEvents(page))
    .toStrictEqual([
      "ilb:start",
      "ilb:loaded",
      "ilb:next",
      "ilb:loaded",
      "ilb:previous",
      "ilb:loaded",
    ]);
});

test("quits exactly once on escape", async ({ page }) => {
  await page.goto("/api.html");
  await page.getByTestId("events-1").click();
  await expect(media(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(media(page)).toBeHidden();
  await settle();
  /*
   * Escape reaches both the dialog and the keyboard navigation, so a single
   * press must still only tear the lightbox down once.
   */
  const events = await recordedEvents(page);
  expect(events.filter((event) => event === "ilb:quit")).toHaveLength(1);
});

test("fires an error event for an image that fails to load", async ({
  page,
}) => {
  await page.goto("/api.html");
  await page.getByTestId("events-4").click();
  await expect
    .poll(async () => recordedEvents(page))
    .toStrictEqual(["ilb:start", "ilb:error"]);
  // The image never loads, so it is never shown and the spinner is taken down
  await expect(media(page)).toHaveCount(0);
  await expect(page.locator("#ilb-activity-indicator")).toBeHidden();
  // The lightbox is still usable afterwards
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("identifies the failed image and its link in the error event", async ({
  page,
}) => {
  await page.goto("/api.html");
  const link = page.getByTestId("events-4");
  await page.evaluate(() => {
    const removed = (e: DocumentEventMap["ilb:error"]): void => {
      Object.assign(window, { ilbErrorDetail: e.type });
    };
    document.addEventListener(
      "ilb:error",
      (e) => {
        Object.assign(window, { ilbErrorDetail: e.detail });
      },
      { once: true },
    );
    document.addEventListener("ilb:error", removed);
    document.removeEventListener("ilb:error", removed);
  });
  await link.click();
  await expect
    .poll(async () =>
      link.evaluate((anchor) => {
        const detail = (
          window as unknown as {
            ilbErrorDetail?: { anchor: Element; target: Element };
          }
        ).ilbErrorDetail;
        return detail === undefined
          ? null
          : [detail.anchor === anchor, detail.target.tagName];
      }),
    )
    .toStrictEqual([true, "IMG"]);
});
