import { expect, test } from "playwright-test-coverage";

import { expectImage, settle } from "./helpers";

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

  test("invalid index in a history state", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      window.dispatchEvent(
        new PopStateEvent("popstate", {
          state: { imageLightboxIndex: "42", imageLightboxSet: "history" },
        }),
      );
    });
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

  test("id that starts with digits in a history state", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      window.dispatchEvent(
        new PopStateEvent("popstate", {
          state: { imageLightboxIndex: "1x", imageLightboxSet: "history" },
        }),
      );
    });
    await expect(page.locator("#ilb-container")).toBeHidden();
    await page.getByTestId("basic").getByRole("link").first().click();
    await expectImage(page, "images/demo1.jpg");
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

test("closes when going back to a history state without an index", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("history").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await page.evaluate(() => {
    // The second state is only pushed so that going back lands on the first one
    window.history.pushState({ imageLightboxSet: "history" }, "");
    window.history.pushState(
      { imageLightboxIndex: "1", imageLightboxSet: "history" },
      "",
    );
  });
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
  await page.evaluate(() => {
    window.dispatchEvent(new PopStateEvent("popstate", { state: {} }));
    window.dispatchEvent(
      new PopStateEvent("popstate", {
        state: { imageLightboxIndex: "1", imageLightboxSet: "history" },
      }),
    );
  });
  await expectImage(page, "images/demo2.jpg");
  await expect(page.locator("#ilb-container")).toBeVisible();
});

test("only opens the latest of several entries reached while closing", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("history").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await page.evaluate(() => {
    window.dispatchEvent(
      new PopStateEvent("popstate", {
        state: { imageLightboxIndex: "img2", imageLightboxSet: "history-ids" },
      }),
    );
    window.dispatchEvent(new PopStateEvent("popstate", { state: {} }));
  });
  await expect(page.locator("#ilb-container")).toBeHidden();
  await expect(page.locator("#ilb-image")).toHaveCount(0);
});

test("closes when going to a history state of another script", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("history").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await page.evaluate(() => {
    window.history.pushState({ foo: "bar" }, "");
    window.history.pushState(
      { imageLightboxIndex: "1", imageLightboxSet: "history" },
      "",
    );
  });
  await page.goBack();
  await expect(page.locator("#ilb-container")).toBeHidden();
});

test("doesn't open over a gallery without history", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("basic").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  await page.evaluate(() => {
    window.dispatchEvent(
      new PopStateEvent("popstate", {
        state: { imageLightboxIndex: "1", imageLightboxSet: "history" },
      }),
    );
  });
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
    window.dispatchEvent(
      new PopStateEvent("popstate", {
        state: { imageLightboxIndex: "img2", imageLightboxSet: "history-ids" },
      }),
    );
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
    await page.evaluate(() => {
      window.dispatchEvent(
        new PopStateEvent("popstate", {
          state: {
            imageLightboxIndex: "shared3",
            imageLightboxSet: "shared-history",
          },
        }),
      );
    });
    await expectImage(page, "images/demo3.jpg");
  });
});

test("doesn't change the image of a gallery that is closing", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTestId("history").getByRole("link").first().click();
  await expectImage(page, "images/demo1.jpg");
  const url = page.url();
  await page.evaluate(() => {
    window.dispatchEvent(
      new PopStateEvent("popstate", {
        state: { imageLightboxIndex: "img2", imageLightboxSet: "history-ids" },
      }),
    );
    document.getElementById("ilb-arrow-right")?.click();
  });
  await expectImage(page, "images/demo2.jpg");
  await settle();
  expect(page.url()).toBe(url);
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
  await page.evaluate(() => {
    // A link from before the images got their ids
    window.dispatchEvent(
      new PopStateEvent("popstate", {
        state: { imageLightboxIndex: "2", imageLightboxSet: "history-ids" },
      }),
    );
  });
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
    window.history.pushState(window.history.state, "");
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
