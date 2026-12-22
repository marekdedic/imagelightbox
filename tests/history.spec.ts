import { expect, test } from "playwright-test-coverage";

import { expectImage, media, popTo, settle } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
});

test("has a working history", async ({ page }) => {
  await page.goto("/history.html");
  await page.getByTestId("history-1").click();
  await expect(media(page)).toBeVisible();
  await expectImage(page, "images/demo1.jpg");
  await page.getByRole("button", { name: "Next image" }).click();
  await expectImage(page, "images/demo2.jpg");
  await page.getByRole("dialog").dispatchEvent("click");
  await expect(media(page)).toBeHidden();
  await page.goBack();
  await expect(media(page)).toBeVisible();
  await expectImage(page, "images/demo2.jpg");
  await page.goBack();
  await expectImage(page, "images/demo1.jpg");
  await page.goBack();
  await expect(media(page)).toBeHidden();
});

test("can open history links", async ({ page }) => {
  await page.goto(
    "/history.html?imageLightboxIndex=2&imageLightboxSet=history",
  );
  await expect(media(page)).toBeVisible();
  await expectImage(page, "images/demo3.jpg");
});

test.describe("doesn't break on invalid history links", () => {
  test("invalid index", async ({ page }) => {
    await page.goto(
      "/history.html?imageLightboxIndex=42&imageLightboxSet=history",
    );
    await expect(media(page)).toBeHidden();
    await expect(page.getByRole("dialog")).toBeHidden();
    // Other galleries can still be opened
    await page.getByTestId("basic-1").click();
    await expectImage(page, "images/demo1.jpg");
  });

  test("non-numeric index", async ({ page }) => {
    await page.goto(
      "/history.html?imageLightboxIndex=foo&imageLightboxSet=history",
    );
    await expect(page.getByRole("dialog")).toBeHidden();
    await page.getByTestId("basic-1").click();
    await expectImage(page, "images/demo1.jpg");
  });

  test("invalid index in a history entry", async ({ page }) => {
    await page.goto("/history.html");
    await popTo(
      page,
      "/history.html?imageLightboxIndex=42&imageLightboxSet=history",
    );
    await expect(page.getByRole("dialog")).toBeHidden();
    await page.getByTestId("basic-1").click();
    await expectImage(page, "images/demo1.jpg");
  });

  test("id that starts with digits", async ({ page }) => {
    await page.goto(
      "/history.html?imageLightboxIndex=2b&imageLightboxSet=history",
    );
    await expect(page.getByRole("dialog")).toBeHidden();
    await page.getByTestId("basic-1").click();
    await expectImage(page, "images/demo1.jpg");
  });

  test("id that starts with digits in a history entry", async ({ page }) => {
    await page.goto("/history.html");
    await popTo(
      page,
      "/history.html?imageLightboxIndex=1x&imageLightboxSet=history",
    );
    await expect(page.getByRole("dialog")).toBeHidden();
    await page.getByTestId("basic-1").click();
    await expectImage(page, "images/demo1.jpg");
  });

  test("malformed escape", async ({ page }) => {
    await page.goto("/history.html?imageLightboxIndex=0&imageLightboxSet=50%");
    await expect(page.getByRole("dialog")).toBeHidden();
    // A throwing constructor would leave the galleries created after it unset
    await page.getByTestId("history-ids-1").click();
    await expectImage(page, "images/demo1.jpg");
  });

  test("malformed escape in a history entry", async ({ page }) => {
    await page.goto("/history.html");
    await page.getByTestId("history-1").click();
    await expectImage(page, "images/demo1.jpg");
    await popTo(
      page,
      "/history.html?imageLightboxIndex=50%&imageLightboxSet=history",
    );
    await expect(page.getByRole("dialog")).toBeHidden();
  });

  test("no index", async ({ page }) => {
    await page.goto("/history.html?imageLightboxSet=j");
    await expect(media(page)).toBeHidden();
  });

  test("invalid set", async ({ page }) => {
    await page.goto("/history.html?imageLightboxIndex=2&imageLightboxSet=asdf");
    await expect(media(page)).toBeHidden();
  });

  test("no index on a set that exists", async ({ page }) => {
    await page.goto("/history.html?imageLightboxSet=history");
    await expect(media(page)).toBeHidden();
  });
});

test("closes when going back to a history entry without an index", async ({
  page,
}) => {
  await page.goto("/history.html");
  await page.getByTestId("history-1").click();
  await expectImage(page, "images/demo1.jpg");
  await page.evaluate(() => {
    window.history.pushState(
      null,
      "",
      "/history.html?imageLightboxSet=history",
    );
  });
  await page.getByRole("button", { name: "Next image" }).click();
  await expectImage(page, "images/demo2.jpg");
  await page.goBack();
  await expect(media(page)).toBeHidden();
});

test("can go forwards through the history", async ({ page }) => {
  await page.goto("/history.html");
  await page.getByTestId("history-1").click();
  await expectImage(page, "images/demo1.jpg");
  await page.getByRole("button", { name: "Next image" }).click();
  await expectImage(page, "images/demo2.jpg");
  await page.goBack();
  await expectImage(page, "images/demo1.jpg");
  await page.goForward();
  await expectImage(page, "images/demo2.jpg");
});

test("has a working history with IDs", async ({ page }) => {
  await page.goto("/history.html");
  await page.getByTestId("history-ids-1").click();
  await expect(media(page)).toBeVisible();
  await expectImage(page, "images/demo1.jpg");
  await page.getByRole("button", { name: "Next image" }).click();
  await expectImage(page, "images/demo2.jpg");
  await page.getByRole("dialog").dispatchEvent("click");
  await expect(media(page)).toBeHidden();
  await page.goBack();
  await expect(media(page)).toBeVisible();
  await expectImage(page, "images/demo2.jpg");
  await page.goBack();
  await expectImage(page, "images/demo1.jpg");
  await page.goBack();
  await expect(media(page)).toBeHidden();
});

test("can open history links with IDs", async ({ page }) => {
  await page.goto(
    "/history.html?imageLightboxIndex=2&imageLightboxSet=history-ids",
  );
  await expect(media(page)).toBeVisible();
  await expectImage(page, "images/demo3.jpg");
});

test("can open history links by ID", async ({ page }) => {
  await page.goto(
    "/history.html?imageLightboxIndex=img2&imageLightboxSet=history-ids",
  );
  await expect(media(page)).toBeVisible();
  await expectImage(page, "images/demo2.jpg");
});

test.describe("switching between galleries through the history", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/history.html");
    await page.getByTestId("history-ids-1").click();
    await expectImage(page, "images/demo1.jpg");
    await page.getByRole("dialog").dispatchEvent("click");
    await expect(page.getByRole("dialog")).toBeHidden();
    await page.getByTestId("history-2").click();
    await expectImage(page, "images/demo2.jpg");
  });

  test("jumps back to the other gallery", async ({ page }) => {
    await page.evaluate(() => {
      window.history.go(-2);
    });
    await expect(page).toHaveURL(/imageLightboxSet=history-ids/u);
    await expectImage(page, "images/demo1.jpg");
  });

  test("jumps forward to the other gallery", async ({ page }) => {
    await page.evaluate(() => {
      window.history.go(-2);
    });
    await expect(page).toHaveURL(/imageLightboxSet=history-ids/u);
    await expectImage(page, "images/demo1.jpg");
    await page.evaluate(() => {
      window.history.go(2);
    });
    await expect(page).toHaveURL(/imageLightboxSet=history$/u);
    await expectImage(page, "images/demo2.jpg");
  });
});

test("reopens a gallery whose entry is reached while it is closing", async ({
  page,
}) => {
  await page.goto("/history.html");
  await page.getByTestId("history-1").click();
  await expectImage(page, "images/demo1.jpg");
  await popTo(
    page,
    "/history.html",
    "/history.html?imageLightboxIndex=1&imageLightboxSet=history",
  );
  await expectImage(page, "images/demo2.jpg");
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("only opens the latest of several entries reached while closing", async ({
  page,
}) => {
  await page.goto("/history.html");
  await page.getByTestId("history-1").click();
  await expectImage(page, "images/demo1.jpg");
  await popTo(
    page,
    "/history.html?imageLightboxIndex=img2&imageLightboxSet=history-ids",
    "/history.html",
  );
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(media(page)).toHaveCount(0);
});

test("follows the URL of a history entry of another script", async ({
  page,
}) => {
  await page.goto("/history.html");
  await page.getByTestId("history-1").click();
  await expectImage(page, "images/demo1.jpg");
  await page.evaluate(() => {
    window.history.pushState({ foo: "bar" }, "");
  });
  await page.getByRole("button", { name: "Next image" }).click();
  await expectImage(page, "images/demo2.jpg");
  await page.goBack();
  await expectImage(page, "images/demo1.jpg");
  await expect(page.getByRole("dialog")).toBeVisible();
});

test.describe("a gallery without history", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/history.html");
    await page.getByTestId("basic-1").click();
    await expectImage(page, "images/demo1.jpg");
  });

  test("is closed by an entry that names an image", async ({ page }) => {
    await popTo(
      page,
      "/history.html?imageLightboxIndex=1&imageLightboxSet=history",
    );
    await expectImage(page, "images/demo2.jpg");
    await settle();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(media(page)).toHaveCount(1);
  });

  test("is waited for by an entry reached while it is closing", async ({
    page,
  }) => {
    await page.evaluate(() => {
      document.getElementById("ilb-container")?.click();
      window.history.replaceState(
        null,
        "",
        "/history.html?imageLightboxIndex=1&imageLightboxSet=history",
      );
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    await expectImage(page, "images/demo2.jpg");
    await settle();
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("stays open on an entry without an image", async ({ page }) => {
    await popTo(page, "/history.html");
    await settle();
    await expectImage(page, "images/demo1.jpg");
    await expect(page.getByRole("dialog")).toBeVisible();
  });
});

test("closing again doesn't close the gallery opened from the history", async ({
  page,
}) => {
  await page.goto("/history.html");
  await page.getByTestId("history-1").click();
  await expectImage(page, "images/demo1.jpg");
  await page.evaluate(() => {
    window.history.replaceState(
      null,
      "",
      "/history.html?imageLightboxIndex=img2&imageLightboxSet=history-ids",
    );
    window.dispatchEvent(new PopStateEvent("popstate"));
    document.getElementById("ilb-container")?.click();
  });
  await expectImage(page, "images/demo2.jpg");
  await settle();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("warns about galleries sharing a set name", async ({ page }) => {
  const warnings: Array<string> = [];
  page.on("console", (message) => {
    if (message.type() === "warning") {
      warnings.push(message.text());
    }
  });
  await page.goto("/history.html");
  expect(warnings).toContainEqual(
    expect.stringContaining('share the set name "duplicate-history"'),
  );
});

test("keeps the open one of galleries sharing a set name on an entry it has", async ({
  page,
}) => {
  await page.goto("/history.html");
  await page.getByTestId("duplicate-history-2-1").click();
  await expectImage(page, "images/demo2.jpg");
  await popTo(
    page,
    "/history.html?imageLightboxIndex=0&imageLightboxSet=duplicate-history",
  );
  await settle();
  await expectImage(page, "images/demo2.jpg");
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("doesn't change the image of a gallery that is closing", async ({
  page,
}) => {
  await page.goto("/history.html");
  await page.getByTestId("history-1").click();
  await expectImage(page, "images/demo1.jpg");
  const historyLength = await page.evaluate(() => {
    window.history.replaceState(
      null,
      "",
      "/history.html?imageLightboxIndex=img2&imageLightboxSet=history-ids",
    );
    window.dispatchEvent(new PopStateEvent("popstate"));
    document.getElementById("ilb-arrow-right")?.click();
    return window.history.length;
  });
  await expectImage(page, "images/demo2.jpg");
  await settle();
  await expect(page).toHaveURL(/imageLightboxIndex=img2&/u);
  expect(await page.evaluate(() => window.history.length)).toBe(historyLength);
});

test("goes to an index entry of an image with an id", async ({ page }) => {
  await page.goto("/history.html");
  await page.getByTestId("history-ids-1").click();
  await expectImage(page, "images/demo1.jpg");
  // A link from before the images got their ids
  await popTo(
    page,
    "/history.html?imageLightboxIndex=2&imageLightboxSet=history-ids",
  );
  await expectImage(page, "images/demo3.jpg");
});

test("keeps the image when going to an entry of the image already shown", async ({
  page,
}) => {
  await page.goto("/history.html");
  await page.getByTestId("history-1").click();
  await expectImage(page, "images/demo1.jpg");
  await page.evaluate(() => {
    document.getElementById("ilb-image")?.setAttribute("data-original", "");
    window.history.pushState(null, "");
  });
  await page.goBack();
  await settle();
  await expect(media(page)).toHaveAttribute("data-original");
});

test("keeps ids and set names with special characters in the URL", async ({
  page,
}) => {
  await page.goto("/history.html");
  await page.getByTestId("history-encoding-1").click();
  await expectImage(page, "images/demo1.jpg");
  await page.reload();
  await expectImage(page, "images/demo1.jpg");
  await page.getByRole("button", { name: "Next image" }).click();
  await expectImage(page, "images/demo2.jpg");
  await page.reload();
  await expectImage(page, "images/demo2.jpg");
});

test.describe("a gallery constructed without links", () => {
  test("has the set name of the links added to it", async ({ page }) => {
    await page.goto("/history.html");
    await page.getByTestId("history-initially-empty-1").click();
    await expectImage(page, "images/demo1.jpg");
    await expect(page).toHaveURL(/imageLightboxSet=history-initially-empty$/u);
    await page.getByRole("button", { name: "Next image" }).click();
    await expectImage(page, "images/demo2.jpg");
    await page.goBack();
    await expectImage(page, "images/demo1.jpg");
  });

  test("opens from a link once links are added", async ({ page }) => {
    await page.goto(
      "/history.html?imageLightboxIndex=1&imageLightboxSet=history-initially-empty",
    );
    await expectImage(page, "images/demo2.jpg");
  });
});

test.describe("a gallery without a set name", () => {
  test("opens from a link without a set", async ({ page }) => {
    await page.goto("/history.html?imageLightboxIndex=2");
    await expectImage(page, "images/demo3.jpg");
  });

  test("changes the image on an entry without a set", async ({ page }) => {
    await page.goto("/history.html");
    await page.getByTestId("history-unnamed-1").click();
    await expectImage(page, "images/demo1.jpg");
    await popTo(page, "/history.html?imageLightboxIndex=2");
    await expectImage(page, "images/demo3.jpg");
  });

  test("doesn't open from a link with a malformed set", async ({ page }) => {
    await page.goto("/history.html?imageLightboxIndex=2&imageLightboxSet=50%");
    await settle();
    await expect(page.getByRole("dialog")).toBeHidden();
  });

  test("closes on an entry with a malformed set", async ({ page }) => {
    await page.goto("/history.html");
    await page.getByTestId("history-unnamed-1").click();
    await expectImage(page, "images/demo1.jpg");
    await popTo(
      page,
      "/history.html?imageLightboxIndex=2&imageLightboxSet=50%",
    );
    await expect(page.getByRole("dialog")).toBeHidden();
  });
});

test.describe("going back to the entry a permalink was opened from", () => {
  test("from another image", async ({ page }) => {
    await page.goto(
      "/history.html?imageLightboxIndex=0&imageLightboxSet=history",
    );
    await expectImage(page, "images/demo1.jpg");
    await page.getByRole("button", { name: "Next image" }).click();
    await expectImage(page, "images/demo2.jpg");
    await page.goBack();
    await expectImage(page, "images/demo1.jpg");
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("after closing", async ({ page }) => {
    await page.goto(
      "/history.html?imageLightboxIndex=0&imageLightboxSet=history",
    );
    await expectImage(page, "images/demo1.jpg");
    await page.getByRole("dialog").dispatchEvent("click");
    await expect(page.getByRole("dialog")).toBeHidden();
    await page.goBack();
    await expectImage(page, "images/demo1.jpg");
    await expect(page.getByRole("dialog")).toBeVisible();
  });
});

test.describe("keeps the rest of the URL", () => {
  test("when opening, changing and closing", async ({ page }) => {
    await page.goto("/history.html?foo=a%20b#gallery");
    await page.getByTestId("history-1").click();
    await expectImage(page, "images/demo1.jpg");
    await expect(page).toHaveURL(
      "/history.html?foo=a%20b&imageLightboxIndex=0&imageLightboxSet=history#gallery",
    );
    await page.getByRole("button", { name: "Next image" }).click();
    await expectImage(page, "images/demo2.jpg");
    await expect(page).toHaveURL(
      "/history.html?foo=a%20b&imageLightboxIndex=1&imageLightboxSet=history#gallery",
    );
    await page.getByRole("dialog").dispatchEvent("click");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page).toHaveURL("/history.html?foo=a%20b#gallery");
    await page.goBack();
    await expectImage(page, "images/demo2.jpg");
    await expect(page).toHaveURL(
      "/history.html?foo=a%20b&imageLightboxIndex=1&imageLightboxSet=history#gallery",
    );
  });

  test("when closing a permalink", async ({ page }) => {
    await page.goto(
      "/history.html?foo=1&imageLightboxIndex=0&imageLightboxSet=history#gallery",
    );
    await expectImage(page, "images/demo1.jpg");
    await page.getByRole("dialog").dispatchEvent("click");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page).toHaveURL("/history.html?foo=1#gallery");
  });

  test("when closing a permalink with the lightbox fields first", async ({
    page,
  }) => {
    await page.goto(
      "/history.html?imageLightboxIndex=0&imageLightboxSet=history&foo=a%20b&bar",
    );
    await expectImage(page, "images/demo1.jpg");
    await page.getByRole("dialog").dispatchEvent("click");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page).toHaveURL("/history.html?foo=a%20b&bar");
  });

  test("when there is no query", async ({ page }) => {
    await page.goto("/history.html");
    await page.getByTestId("history-1").click();
    await expectImage(page, "images/demo1.jpg");
    await page.getByRole("dialog").dispatchEvent("click");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page).toHaveURL("/history.html");
  });
});

test("opens on a page with a <base> of another origin", async ({ page }) => {
  await page.route("https://example.com/**", async (route) => route.abort());
  await page.goto("/history.html");
  await page.evaluate(() => {
    const base = document.createElement("base");
    base.href = "https://example.com/";
    document.head.prepend(base);
  });
  await page.getByTestId("history-1").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page).toHaveURL(
    "/history.html?imageLightboxIndex=0&imageLightboxSet=history",
  );
});

test("opens and closes on a page with credentials in its URL", async ({
  page,
}) => {
  await page.goto(
    "http://user:password@127.0.0.1:5173/history.html?foo=1#gallery",
  );
  await page.getByTestId("history-1").click();
  await expectImage(page, "images/demo1.jpg");
  expect(await page.evaluate(() => document.URL)).toBe(
    "http://user:password@127.0.0.1:5173/history.html?foo=1&imageLightboxIndex=0&imageLightboxSet=history#gallery",
  );
  await page.getByRole("dialog").dispatchEvent("click");
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(await page.evaluate(() => document.URL)).toBe(
    "http://user:password@127.0.0.1:5173/history.html?foo=1#gallery",
  );
});

test("moves once when going back with the keyboard", async ({ page }) => {
  await page.goto("/history.html");
  await page.getByTestId("history-1").click();
  await expectImage(page, "images/demo1.jpg");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo2.jpg");
  await page.keyboard.press("ArrowRight");
  await expectImage(page, "images/demo3.jpg");
  // The browser's part of the shortcut is done by hand, so that it isn't done twice where it works
  await page.evaluate(() => {
    window.addEventListener("keydown", (e) => {
      e.preventDefault();
    });
  });
  await page.keyboard.down("Alt");
  await page.keyboard.down("ArrowLeft");
  await page.goBack();
  await expectImage(page, "images/demo2.jpg");
  await page.keyboard.up("Alt");
  await page.keyboard.up("ArrowLeft");
  await settle();
  await expectImage(page, "images/demo2.jpg");
  // The forward history is kept
  await page.goForward();
  await expectImage(page, "images/demo3.jpg");
});
