import { createGallery, links } from "./createGallery";

for (const set of [
  "video",
  "autoplay-video",
  "autoplay-off-video",
  "unmuted-video",
  "src-video",
  "preload-none-video",
  "fallback-source-video",
  "video-with-href",
  "video-without-controls",
  "controls-off-video",
  "null-attributes-video",
  "malformed-video",
  "video-description",
]) {
  createGallery(links(set));
}

// Pages that re-run their initialisation hand the same link to several galleries
for (let i = 0; i < 2; i++) {
  createGallery(links("shared-video"));
}

// Kept slow under test too, so that an item can be shown again while it is still fading out
createGallery(links("slow-reversal"), {
  animationSpeed: 1000,
  quitOnEnd: false,
});
