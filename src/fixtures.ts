/*
 * Entry point for the test fixtures page. Anything that only exists to be
 * driven by the Playwright tests belongs here rather than in index.ts, so that
 * the docs page stays free of test orchestration.
 */

import { ImageLightbox } from "./lib/imagelightbox";
import "./lib/css.d";

declare const TEST: boolean | undefined;
const isTest: boolean = typeof TEST === "undefined" ? false : TEST;

new ImageLightbox(
  document.querySelectorAll('a[data-imagelightbox="no-keyboard"]'),
  {
    enableKeyboard: false,
    ...(isTest && { animationSpeed: 0 }),
  },
);

const dynamicNavigationGallery = new ImageLightbox(
  document.querySelectorAll('a[data-imagelightbox="dynamic-navigation"]'),
  {
    navigation: true,
    ...(isTest && { animationSpeed: 0 }),
  },
);
document
  .getElementsByClassName("add_image_navigation")
  .item(0)
  ?.addEventListener("click", () => {
    const linkContainer = document
      .getElementsByClassName("demo_dynamic_navigation")
      .item(0);
    const newLi = document.createElement("li");
    linkContainer?.appendChild(newLi);

    const newAnchor = document.createElement("a");
    newAnchor.dataset["imagelightbox"] = "dynamic-navigation";
    newAnchor.href = "images/demo3.jpg";
    newLi.appendChild(newAnchor);

    const newImg = document.createElement("img");
    newImg.src = "images/thumb3.jpg";
    newImg.alt = "A path through dry grass under a cloudy sky";
    newAnchor.appendChild(newImg);

    dynamicNavigationGallery.addImages(
      document.querySelectorAll('a[data-imagelightbox="dynamic-navigation"]'),
    );
  });

new ImageLightbox(
  document.querySelectorAll('a[data-imagelightbox="autoplay-video"]'),
  {
    ...(isTest && { animationSpeed: 0 }),
  },
);

// Pages that re-run their initialisation hand the same link to several galleries
for (let i = 0; i < 2; i++) {
  new ImageLightbox(
    document.querySelectorAll('a[data-imagelightbox="shared-video"]'),
    {
      ...(isTest && { animationSpeed: 0 }),
    },
  );
}

new ImageLightbox(
  document.querySelectorAll('a[data-imagelightbox="two-videos"]'),
  {
    ...(isTest && { animationSpeed: 0 }),
  },
);

for (const gallery of [
  "src-video",
  "preload-none-video",
  "fallback-source-video",
  "video-with-href",
  "video-without-controls",
  "malformed-video",
  "srcset-fallback",
]) {
  new ImageLightbox(
    document.querySelectorAll(`a[data-imagelightbox="${gallery}"]`),
    {
      ...(isTest && { animationSpeed: 0 }),
    },
  );
}

const programmaticGallery = new ImageLightbox(
  document.querySelectorAll('a[data-imagelightbox="programmatic"]'),
  {
    ...(isTest && { animationSpeed: 0 }),
  },
);
const onClick = (className: string, handler: () => void): void => {
  document
    .getElementsByClassName(className)
    .item(0)
    ?.addEventListener("click", handler);
};
onClick("programmatic_open", () => {
  programmaticGallery.open();
});
onClick("programmatic_open_third", () => {
  const third = document.querySelectorAll<HTMLAnchorElement>(
    'a[data-imagelightbox="programmatic"]',
  )[2];
  programmaticGallery.open(third);
});
onClick("programmatic_open_foreign", () => {
  // An image that belongs to a different gallery must be rejected
  const foreign = document.querySelector<HTMLAnchorElement>(
    'a[data-imagelightbox="no-keyboard"]',
  );
  if (foreign !== null) {
    programmaticGallery.open(foreign);
  }
});
onClick("programmatic_previous", () => {
  programmaticGallery.previous();
});
onClick("programmatic_next", () => {
  programmaticGallery.next();
});
onClick("programmatic_close", () => {
  programmaticGallery.close();
});

new ImageLightbox(
  document.querySelectorAll('a[data-imagelightbox="caption-fallback"]'),
  {
    caption: true,
    ...(isTest && { animationSpeed: 0 }),
  },
);

new ImageLightbox(
  document.querySelectorAll('a[data-imagelightbox="allowedtypes-extension"]'),
  {
    allowedTypes: "jpg",
    ...(isTest && { animationSpeed: 0 }),
  },
);

// A gallery whose selector matches nothing must not blow up
new ImageLightbox(
  document.querySelectorAll('a[data-imagelightbox="no-such-gallery"]'),
  {
    ...(isTest && { animationSpeed: 0 }),
  },
);

// A misconfiguration, which only gets a warning
for (const list of ["duplicate-history-1", "duplicate-history-2"]) {
  new ImageLightbox(document.querySelectorAll(`[data-testid="${list}"] a`), {
    history: true,
    ...(isTest && { animationSpeed: 0 }),
  });
}

new ImageLightbox(
  document.querySelectorAll('[data-testid="history-unnamed"] a'),
  {
    history: true,
    ...(isTest && { animationSpeed: 0 }),
  },
);

new ImageLightbox(
  document.querySelectorAll('[data-testid="history-encoding"] a'),
  {
    history: true,
    ...(isTest && { animationSpeed: 0 }),
  },
);

// Its links are only added after it is constructed
const initiallyEmptyGallery = new ImageLightbox([], {
  history: true,
  ...(isTest && { animationSpeed: 0 }),
});
initiallyEmptyGallery.addImages(
  document.querySelectorAll('a[data-imagelightbox="history-initially-empty"]'),
);
initiallyEmptyGallery.openHistory();

// Without preloadNext, so that only showing an image puts it in the cache
for (const [gallery, cachedImages] of [
  ["cached-images", 2],
  ["uncached-images", 0],
  ["negative-cache", -1],
] as const) {
  new ImageLightbox(
    document.querySelectorAll(`a[data-imagelightbox="${gallery}"]`),
    {
      cachedImages,
      preloadNext: false,
      quitOnEnd: false,
      ...(isTest && { animationSpeed: 0 }),
    },
  );
}

new ImageLightbox(
  document.querySelectorAll('a[data-imagelightbox="single-item"]'),
  {
    quitOnEnd: false,
    ...(isTest && { animationSpeed: 0 }),
  },
);

// Kept slow under test too, so that a click can land mid-transition
new ImageLightbox(
  document.querySelectorAll('a[data-imagelightbox="slow-transition"]'),
  { animationSpeed: 1000 },
);

// Kept slow under test too, so that an item can be shown again while it is still fading out
new ImageLightbox(
  document.querySelectorAll('a[data-imagelightbox="slow-reversal"]'),
  { animationSpeed: 1000, quitOnEnd: false },
);

// Kept slow under test too, so that the caption can be set again before the previous one has faded out
new ImageLightbox(
  document.querySelectorAll('a[data-imagelightbox="slow-caption"]'),
  { animationSpeed: 1000, caption: true },
);

// Each link names the gallery call its listener makes when it is opened or navigated to
const reentrantGalleries = {
  reentrant: new ImageLightbox(
    document.querySelectorAll('a[data-imagelightbox="reentrant"]'),
    {
      ...(isTest && { animationSpeed: 0 }),
    },
  ),
  "reentrant-history": new ImageLightbox(
    document.querySelectorAll('a[data-imagelightbox="reentrant-history"]'),
    {
      history: true,
      ...(isTest && { animationSpeed: 0 }),
    },
  ),
};
for (const [type, key] of [
  ["ilb:start", "onStart"],
  ["ilb:next", "onNext"],
  ["ilb:previous", "onPrevious"],
] as const) {
  document.addEventListener(type, (e) => {
    if (!(e.target instanceof HTMLAnchorElement)) {
      return;
    }
    const set = e.target.dataset["imagelightbox"];
    const call = e.target.dataset[key];
    if (
      (set === "reentrant" || set === "reentrant-history") &&
      (call === "close" || call === "next" || call === "previous")
    ) {
      reentrantGalleries[set][call]();
    }
  });
}

new ImageLightbox(
  document.querySelectorAll('a[data-imagelightbox="alt-text"]'),
  {
    ...(isTest && { animationSpeed: 0 }),
  },
);

new ImageLightbox(
  document.querySelectorAll('a[data-imagelightbox="custom-labels"]'),
  {
    // The fullscreen label is left as undefined, which plain JavaScript can pass, to keep its default
    // @ts-expect-error -- Not allowed by the types, but it may come from JavaScript
    labels: {
      close: "Zavřít",
      dialog: "Galerie",
      fullscreen: undefined,
      loading: "Načítání",
      navigation: (imageNumber): string => `Obrázek ${imageNumber.toString()}`,
      navigationGroup: "Výběr obrázku",
      next: "Další",
      position: (imageNumber, imageCount): string =>
        `Obrázek ${imageNumber.toString()} z ${imageCount.toString()}`,
    },
    navigation: true,
    ...(isTest && { animationSpeed: 0 }),
  },
);

new ImageLightbox(
  document.querySelectorAll('a[data-imagelightbox="video-description"]'),
  {
    ...(isTest && { animationSpeed: 0 }),
  },
);
