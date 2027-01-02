import { createGallery, links } from "./createGallery";

for (const set of ["basic", "responsive", "alt-text", "srcset-fallback"]) {
  createGallery(links(set));
}

createGallery(links("minimal"), {
  activity: false,
  arrows: false,
  button: false,
  fullscreen: false,
  overlay: false,
  quitOnDocClick: false,
});

createGallery(links("caption"), { caption: true });

createGallery(links("navigation"), { navigation: true });

createGallery(links("all-decorations"), { caption: true, navigation: true });

createGallery(links("quit"), {
  quitOnDocClick: false,
  quitOnEnd: false,
  quitOnImgClick: true,
});

createGallery(links("single-item"), { quitOnEnd: false });

createGallery(links("no-keyboard"), { enableKeyboard: false });

createGallery(links("allowedtypes-extension"), { allowedTypes: "jpg" });

// Not only the links, as the types can't tell what a selector matches
createGallery(
  document.querySelectorAll<HTMLAnchorElement>(
    '[data-imagelightbox="not-a-link"]',
  ),
);

createGallery(links("custom-labels"), {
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
});

createGallery(links("throwing-label"), {
  labels: {
    navigation: (): string => {
      throw new Error("No label");
    },
  },
  navigation: true,
});

// @ts-expect-error -- Not allowed by the types, but it may come from JavaScript
createGallery(links("undefined-options"), {
  allowedTypes: undefined,
  animationSpeed: undefined,
  labels: undefined,
});

// Without preloadNext, so that only showing an image puts it in the cache
for (const [set, cachedImages] of [
  ["cached-images", 2],
  ["uncached-images", 0],
] as const) {
  createGallery(links(set), {
    cachedImages,
    preloadNext: false,
    quitOnEnd: false,
  });
}

// Kept slow under test too, so that a click can land mid-transition
createGallery(links("slow-transition"), { animationSpeed: 1000 });

// Kept slow under test too, so that the caption can be set again before the previous one has faded out
createGallery(links("slow-caption"), { animationSpeed: 1000, caption: true });
