import type { Media } from "./interfaces/Media";
import type { VideoOptions } from "./interfaces/VideoOptions";

import { Settlement } from "./Settlement";

/**
 * The video counts as loaded once its metadata has loaded.
 */
export interface PreloadedVideo extends Media {
  element(): HTMLVideoElement;
  isLoaded(): boolean;
  shouldAutoplay(): boolean;
}

export function PreloadedVideo(videoOptions: VideoOptions): PreloadedVideo {
  const videoElement = document.createElement("video");
  videoElement.setAttribute("id", "ilb-image");
  videoElement.preload = "metadata";
  // The video starts loading when it is created, so it usually settles before anything waits for it
  const settlement = Settlement();
  let lastSource: HTMLSourceElement | null = null;
  let autoplay = false;

  for (const [key, value] of Object.entries(videoOptions)) {
    switch (key) {
      case "autoplay":
        // The value comes from untyped JSON, so an explicit negative must be honoured
        autoplay = value !== false && value !== "false" && value !== "";
        break;
      case "controls":
      case "loop":
      case "muted":
      case "poster":
      case "preload":
      case "src":
        videoElement.setAttribute(key, (value as number | string).toString());
        break;
      default:
    }
  }
  if (videoOptions.sources) {
    for (const source of videoOptions.sources) {
      const sourceElement = document.createElement("source");
      for (const [key, value] of Object.entries(source)) {
        sourceElement.setAttribute(key, value as string);
      }
      videoElement.appendChild(sourceElement);
      lastSource = sourceElement;
    }
  }

  // Also after a failure: Chromium loads a failed video again when it is moved into the lightbox, and it is then shown after all
  videoElement.addEventListener("loadedmetadata", () => {
    settlement.settle(true);
  });
  /*
   * A failing <source> fires a non-bubbling error on itself rather than on the video, so it is only caught while capturing. The sources are tried in order, so the video is lost only once the last one fails.
   */
  videoElement.addEventListener(
    "error",
    (e) => {
      if (e.target === videoElement || e.target === lastSource) {
        settlement.settle(false);
      }
    },
    true,
  );

  function element(): HTMLVideoElement {
    return videoElement;
  }

  function shouldAutoplay(): boolean {
    return autoplay;
  }

  return {
    element,
    isLoaded: () => settlement.isLoaded(),
    onSettled: (callback) => settlement.onSettled(callback),
    shouldAutoplay,
  };
}
