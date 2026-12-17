import { expect, test } from "playwright-test-coverage";

import { expectImage, popTo, settle } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript({
    path: "tests/init.ts",
  });
});

test("has a working history", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("history").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await expectImage(page, "images/demo1.jpg");
  await page.locator("#ilb-arrow-right").click();
  await expectImage(page, "images/demo2.jpg");
  await page.locator("#ilb-container").dispatchEvent("click");
  await expect(page.locator("#ilb-image")).toBeHidden();
  await page.goBack();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await expectImage(page, "images/demo2.jpg");
  await page.goBack();
  await expectImage(page, "images/demo1.jpg");
  await page.goBack();
  await expect(page.locator("#ilb-image")).toBeHidden();
});

test("can open history links", async ({ page }) => {
  await page.goto("/?imageLightboxIndex=2&imageLightboxSet=history");
  await expect(page.locator("#ilb-image")).toBeVisible();
  await expectImage(page, "images/demo3.jpg");
});

test.describe("doesn't break on invalid history links", () => {
  test("invalid index", async ({ page }) => {
    await page.goto("/?imageLightboxIndex=42&imageLightboxSet=history");
    await expect(page.locator("#ilb-image")).toBeHidden();
    await expect(page.locator("#ilb-container")).toBeHidden();
    // Other galleries can still be opened
    await page.getByTestId("basic").getByRole("link").first().click();
    await expectImage(page, "images/demo1.jpg");
  });

  test("non-numeric index", async ({ page }) => {
    await page.goto("/?imageLightboxIndex=foo&imageLightboxSet=history");
    await expect(page.locator("#ilb-container")).toBeHidden();
    await page.getByTestId("basic").getByRole("link").first().click();
    await expectImage(page, "images/demo1.jpg");
  });

  test("invalid index in a history entry", async ({ page }) => {
    await page.goto("/");
    await popTo(page, "/?imageLightboxIndex=42&imageLightboxSet=history");
    await expect(page.locator("#ilb-container")).toBeHidden();
    await page.getByTestId("basic").getByRole("link").first().click();
    await expectImage(page, "images/demo1.jpg");
  });

  test("id that starts with digits", async ({ page }) => {
    await page.goto("/?imageLightboxIndex=2b&imageLightboxSet=history");
    await expect(page.locator("#ilb-container")).toBeHidden();
    await page.getByTestId("basic").getByRole("link").first().click();
    await expectImage(page, "images/demo1.jpg");
  });

  test("id that starts with digits in a history entry", async ({ page }) => {
    await page.goto("/");
    await popTo(page, "/?imageLightboxIndex=1x&imageLightboxSet=history");
    await expect(page.locator("#ilb-container")).toBeHidden();
    await page.getByTestId("basic").getByRole("link").first().click();
    await expectImage(page, "images/demo1.jpg");
  });

  test("malformed escape", async ({ page }) => {
    await page.goto("/?imageLightboxIndex=0&imageLightboxSet=50%");
    await expect(page.locator("#ilb-container")).toBeHidden();
    // A throwing constructor would leave the galleries created after it unset
    await page.getByTestId("history-ids").getByRole("link").first().click();
    await expectImage(page, "images/demo1.jpg");
  });

  test("malformed escape in a history entry", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("history").getByRole("link").first().click();
    await expectImage(page, "images/demo1.jpg");
    await popTo(page, "/?imageLightboxIndex=50%&imageLightboxSet=history");
    await expect(page.locator("#ilb-container")).toBeHidden();
  });

  test("no index", async ({ page }) => {
    await page.goto("/?imageLightboxSet=j");
    await expect(page.locator("#ilb-image")).toBeHidden();
  });

  test("invalid set", async ({ page }) => {
    await page.goto("/?imageLightboxIndex=2&imageLightboxSet=asdf");
    await expect(page.locator("#ilb-image")).toBeHidden();
  });

  test("no index on a set that exists", async ({ page }) => {
    await page.goto("/?imageLightboxSet=history");
    await expect(page.locator("#ilb-image")).toBeHidden();
  });
});

test("closes when going back to a history entry without an index", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("history").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await page.evaluate(() => {
    window.history.pushState(null, "", "/?imageLightboxSet=history");
  });
  await page.locator("#ilb-arrow-right").click();
  await expectImage(page, "images/demo2.jpg");
  await page.goBack();
  await expect(page.locator("#ilb-image")).toBeHidden();
});

test("can go forwards through the history", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("history").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await page.locator("#ilb-arrow-right").click();
  await expectImage(page, "images/demo2.jpg");
  await page.goBack();
  await expectImage(page, "images/demo1.jpg");
  await page.goForward();
  await expectImage(page, "images/demo2.jpg");
});

test("has a working history with IDs", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("history-ids").getByRole("link").first().click();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await expectImage(page, "images/demo1.jpg");
  await page.locator("#ilb-arrow-right").click();
  await expectImage(page, "images/demo2.jpg");
  await page.locator("#ilb-container").dispatchEvent("click");
  await expect(page.locator("#ilb-image")).toBeHidden();
  await page.goBack();
  await expect(page.locator("#ilb-image")).toBeVisible();
  await expectImage(page, "images/demo2.jpg");
  await page.goBack();
  await expectImage(page, "images/demo1.jpg");
  await page.goBack();
  await expect(page.locator("#ilb-image")).toBeHidden();
});

test("can open history links with IDs", async ({ page }) => {
  await page.goto("/?imageLightboxIndex=2&imageLightboxSet=history-ids");
  await expect(page.locator("#ilb-image")).toBeVisible();
  await expectImage(page, "images/demo3.jpg");
});

test("can open history links by ID", async ({ page }) => {
  await page.goto("/?imageLightboxIndex=img2&imageLightboxSet=history-ids");
  await expect(page.locator("#ilb-image")).toBeVisible();
  await expectImage(page, "images/demo2.jpg");
});

test.describe("switching between galleries through the history", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("history-ids").getByRole("link").first().click();
    await expectImage(page, "images/demo1.jpg");
    await page.locator("#ilb-container").dispatchEvent("click");
    await expect(page.locator("#ilb-container")).toBeHidden();
    await page.getByTestId("history").getByRole("link").nth(1).click();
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
  await page.goto("/");
  await page.getByTestId("history").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await popTo(page, "/", "/?imageLightboxIndex=1&imageLightboxSet=history");
  await expectImage(page, "images/demo2.jpg");
  await expect(page.locator("#ilb-container")).toBeVisible();
});

test("only opens the latest of several entries reached while closing", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("history").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await popTo(
    page,
    "/?imageLightboxIndex=img2&imageLightboxSet=history-ids",
    "/",
  );
  await expect(page.locator("#ilb-container")).toBeHidden();
  await expect(page.locator("#ilb-image")).toHaveCount(0);
});

test("follows the URL of a history entry of another script", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("history").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await page.evaluate(() => {
    window.history.pushState({ foo: "bar" }, "");
  });
  await page.locator("#ilb-arrow-right").click();
  await expectImage(page, "images/demo2.jpg");
  await page.goBack();
  await expectImage(page, "images/demo1.jpg");
  await expect(page.locator("#ilb-container")).toBeVisible();
});

test("doesn't open over a gallery without history", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await popTo(page, "/?imageLightboxIndex=1&imageLightboxSet=history");
  await expectImage(page, "images/demo1.jpg");
  await page.locator("#ilb-container").dispatchEvent("click");
  await expect(page.locator("#ilb-container")).toBeHidden();
  await settle();
  await expect(page.locator("#ilb-container")).toBeHidden();
});

test("closing again doesn't close the gallery opened from the history", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("history").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await page.evaluate(() => {
    window.history.replaceState(
      null,
      "",
      "/?imageLightboxIndex=img2&imageLightboxSet=history-ids",
    );
    window.dispatchEvent(new PopStateEvent("popstate"));
    document.getElementById("ilb-container")?.click();
  });
  await expectImage(page, "images/demo2.jpg");
  await settle();
  await expect(page.locator("#ilb-container")).toBeVisible();
});

test.describe("galleries sharing a set name", () => {
  test("goes back to an entry of the gallery that knows its id", async ({
    page,
  }) => {
    await page.goto("/fixtures.html");
    await page
      .getByTestId("shared-history-ids")
      .getByRole("link")
      .first()
      .click();
    await expectImage(page, "images/demo3.jpg");
    await page.locator("#ilb-container").dispatchEvent("click");
    await expect(page.locator("#ilb-container")).toBeHidden();
    await page.goBack();
    await expectImage(page, "images/demo3.jpg");
  });

  test("switches from the open gallery to the one that knows the id", async ({
    page,
  }) => {
    await page.goto("/fixtures.html");
    await page
      .getByTestId("shared-history-plain")
      .getByRole("link")
      .first()
      .click();
    await expectImage(page, "images/demo1.jpg");
    await popTo(
      page,
      "/fixtures.html?imageLightboxIndex=shared3&imageLightboxSet=shared-history",
    );
    await expectImage(page, "images/demo3.jpg");
  });
});

test("doesn't change the image of a gallery that is closing", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("history").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  const historyLength = await page.evaluate(() => {
    window.history.replaceState(
      null,
      "",
      "/?imageLightboxIndex=img2&imageLightboxSet=history-ids",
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

test("goes back to an index entry of a gallery sharing its set name with the open one", async ({
  page,
}) => {
  await page.goto("/fixtures.html");
  await page
    .getByTestId("shared-history-plain")
    .getByRole("link")
    .nth(1)
    .click();
  await expectImage(page, "images/demo2.jpg");
  await page.locator("#ilb-container").dispatchEvent("click");
  await expect(page.locator("#ilb-container")).toBeHidden();
  await page
    .getByTestId("shared-history-ids")
    .getByRole("link")
    .first()
    .click();
  await expectImage(page, "images/demo3.jpg");
  await page.evaluate(() => {
    window.history.go(-2);
  });
  await expect(page).toHaveURL(/imageLightboxIndex=1&/u);
  await expectImage(page, "images/demo2.jpg");
});

test("goes to an index entry of an image with an id", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("history-ids").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  // A link from before the images got their ids
  await popTo(page, "/?imageLightboxIndex=2&imageLightboxSet=history-ids");
  await expectImage(page, "images/demo3.jpg");
});

test("keeps the image when going to an entry of the image already shown", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("history").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await page.evaluate(() => {
    document.getElementById("ilb-image")?.setAttribute("data-original", "");
    window.history.pushState(null, "");
  });
  await page.goBack();
  await settle();
  await expect(page.locator("#ilb-image")).toHaveAttribute("data-original");
});

test("keeps ids and set names with special characters in the URL", async ({
  page,
}) => {
  await page.goto("/fixtures.html");
  await page.getByTestId("history-encoding").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await page.reload();
  await expectImage(page, "images/demo1.jpg");
  await page.locator("#ilb-arrow-right").click();
  await expectImage(page, "images/demo2.jpg");
  await page.reload();
  await expectImage(page, "images/demo2.jpg");
});

test.describe("a gallery without a set name", () => {
  test("opens from a link without a set", async ({ page }) => {
    await page.goto("/fixtures.html?imageLightboxIndex=2");
    await expectImage(page, "images/demo3.jpg");
  });

  test("changes the image on an entry without a set", async ({ page }) => {
    await page.goto("/fixtures.html");
    await page.getByTestId("history-unnamed").getByRole("link").first().click();
    await expectImage(page, "images/demo1.jpg");
    await popTo(page, "/fixtures.html?imageLightboxIndex=2");
    await expectImage(page, "images/demo3.jpg");
  });

  test("doesn't open from a link with a malformed set", async ({ page }) => {
    await page.goto("/fixtures.html?imageLightboxIndex=2&imageLightboxSet=50%");
    await settle();
    await expect(page.locator("#ilb-container")).toBeHidden();
  });

  test("closes on an entry with a malformed set", async ({ page }) => {
    await page.goto("/fixtures.html");
    await page.getByTestId("history-unnamed").getByRole("link").first().click();
    await expectImage(page, "images/demo1.jpg");
    await popTo(
      page,
      "/fixtures.html?imageLightboxIndex=2&imageLightboxSet=50%",
    );
    await expect(page.locator("#ilb-container")).toBeHidden();
  });
});

test.describe("going back to the entry a permalink was opened from", () => {
  test("from another image", async ({ page }) => {
    await page.goto("/?imageLightboxIndex=0&imageLightboxSet=history");
    await expectImage(page, "images/demo1.jpg");
    await page.locator("#ilb-arrow-right").click();
    await expectImage(page, "images/demo2.jpg");
    await page.goBack();
    await expectImage(page, "images/demo1.jpg");
    await expect(page.locator("#ilb-container")).toBeVisible();
  });

  test("after closing", async ({ page }) => {
    await page.goto("/?imageLightboxIndex=0&imageLightboxSet=history");
    await expectImage(page, "images/demo1.jpg");
    await page.locator("#ilb-container").dispatchEvent("click");
    await expect(page.locator("#ilb-container")).toBeHidden();
    await page.goBack();
    await expectImage(page, "images/demo1.jpg");
    await expect(page.locator("#ilb-container")).toBeVisible();
  });
});

test.describe("keeps the rest of the URL", () => {
  test("when opening, changing and closing", async ({ page }) => {
    await page.goto("/?foo=a%20b#gallery");
    await page.getByTestId("history").getByRole("link").first().click();
    await expectImage(page, "images/demo1.jpg");
    await expect(page).toHaveURL(
      "/?foo=a%20b&imageLightboxIndex=0&imageLightboxSet=history#gallery",
    );
    await page.locator("#ilb-arrow-right").click();
    await expectImage(page, "images/demo2.jpg");
    await expect(page).toHaveURL(
      "/?foo=a%20b&imageLightboxIndex=1&imageLightboxSet=history#gallery",
    );
    await page.locator("#ilb-container").dispatchEvent("click");
    await expect(page.locator("#ilb-container")).toBeHidden();
    await expect(page).toHaveURL("/?foo=a%20b#gallery");
    await page.goBack();
    await expectImage(page, "images/demo2.jpg");
    await expect(page).toHaveURL(
      "/?foo=a%20b&imageLightboxIndex=1&imageLightboxSet=history#gallery",
    );
  });

  test("when closing a permalink", async ({ page }) => {
    await page.goto(
      "/?foo=1&imageLightboxIndex=0&imageLightboxSet=history#gallery",
    );
    await expectImage(page, "images/demo1.jpg");
    await page.locator("#ilb-container").dispatchEvent("click");
    await expect(page.locator("#ilb-container")).toBeHidden();
    await expect(page).toHaveURL("/?foo=1#gallery");
  });

  test("when closing a permalink with the lightbox fields first", async ({
    page,
  }) => {
    await page.goto(
      "/?imageLightboxIndex=0&imageLightboxSet=history&foo=a%20b&bar",
    );
    await expectImage(page, "images/demo1.jpg");
    await page.locator("#ilb-container").dispatchEvent("click");
    await expect(page.locator("#ilb-container")).toBeHidden();
    await expect(page).toHaveURL("/?foo=a%20b&bar");
  });

  test("when there is no query", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("history").getByRole("link").first().click();
    await expectImage(page, "images/demo1.jpg");
    await page.locator("#ilb-container").dispatchEvent("click");
    await expect(page.locator("#ilb-container")).toBeHidden();
    await expect(page).toHaveURL("/");
  });
});

test("opens on a page with a <base> of another origin", async ({ page }) => {
  await page.route("https://example.com/**", async (route) => route.abort());
  await page.goto("/");
  await page.evaluate(() => {
    const base = document.createElement("base");
    base.href = "https://example.com/";
    document.head.prepend(base);
  });
  await page.getByTestId("history").getByRole("link").first().click();
  await expect(page.locator("#ilb-container")).toBeVisible();
  await expect(page).toHaveURL(
    "/?imageLightboxIndex=0&imageLightboxSet=history",
  );
});

test("opens and closes on a page with credentials in its URL", async ({
  page,
}) => {
  await page.goto("http://user:password@127.0.0.1:5173/?foo=1#gallery");
  await page.getByTestId("history").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  expect(await page.evaluate(() => document.URL)).toBe(
    "http://user:password@127.0.0.1:5173/?foo=1&imageLightboxIndex=0&imageLightboxSet=history#gallery",
  );
  await page.locator("#ilb-container").dispatchEvent("click");
  await expect(page.locator("#ilb-container")).toBeHidden();
  expect(await page.evaluate(() => document.URL)).toBe(
    "http://user:password@127.0.0.1:5173/?foo=1#gallery",
  );
});
