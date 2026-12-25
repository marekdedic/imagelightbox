import type { Media } from "./interfaces/Media";
import type { VideoOptions } from "./interfaces/VideoOptions";

import { Settlement } from "./Settlement";

/**
 * The video counts as loaded once its metadata has loaded, and as failed straight away if its options are malformed or name no source.
 */
export interface PreloadedVideo extends Media {
  element(): HTMLVideoElement;
  /**
   * Loads the metadata of a video with preload none, which the browser otherwise wouldn't fetch until it is played. Until then, a missing video can't be told from one that is there.
   */
  request(): void;
}

export function PreloadedVideo(
  videoOptions: string,
  // What the video shows, for screen readers, empty if nothing is known
  description: string,
): PreloadedVideo {
  const videoElement = document.createElement("video");
  videoElement.setAttribute("id", "ilb-image");
  if (description !== "") {
    videoElement.setAttribute("aria-label", description);
  }
  videoElement.preload = "metadata";
  // The video starts loading when it is created, so it usually settles before anything waits for it
  const settlement = Settlement();
  let lastSource: HTMLSourceElement | null = null;
  let autoplay = false;

  // The options come from untyped JSON, so anything in them may be of the wrong type and throw
  function applyOptions(options: VideoOptions): void {
    for (const [key, value] of Object.entries(options)) {
      switch (key) {
        case "autoplay":
          // The value comes from untyped JSON, so an explicit negative must be honoured
          autoplay = value !== false && value !== "false" && value !== "";
          break;
        case "controls":
        case "loop":
          // Both are boolean attributes, so any value at all would turn them on
          if (value !== false && value !== "false") {
            videoElement.setAttribute(
              key,
              (value as number | string).toString(),
            );
          }
          break;
        case "muted":
          if (value !== false && value !== "false") {
            videoElement.setAttribute(
              key,
              (value as number | string).toString(),
            );
            // On an existing element, the attribute only sets the default
            videoElement.muted = true;
          }
          break;
        case "poster":
        case "preload":
        case "src":
          videoElement.setAttribute(key, (value as number | string).toString());
          break;
        default:
      }
    }
    if (options.sources) {
      for (const source of options.sources) {
        const sourceElement = document.createElement("source");
        for (const [key, value] of Object.entries(source)) {
          sourceElement.setAttribute(key, value as string);
        }
        videoElement.appendChild(sourceElement);
        lastSource = sourceElement;
      }
    }
  }

  try {
    applyOptions(JSON.parse(videoOptions) as VideoOptions);
  } catch {
    // Dropped before the browser starts loading them, which it does only once the current task has finished
    videoElement.removeAttribute("src");
    for (const child of Array.from(videoElement.children)) {
      child.remove();
    }
    lastSource = null;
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

  // A video without a source never fires an error
  if (
    !videoElement.hasAttribute("src") &&
    videoElement.querySelector("source") === null
  ) {
    settlement.settle(false);
  }

  function element(): HTMLVideoElement {
    return videoElement;
  }

  function request(): void {
    if (videoElement.preload === "none") {
      videoElement.preload = "metadata";
      if (videoElement.readyState === HTMLMediaElement.HAVE_NOTHING) {
        videoElement.load();
      }
    }
  }

  function shown(): void {
    if (autoplay) {
      videoElement.play().catch(() => {
        // The browser blocked the autoplay, or the video was closed before it could start. Either way it just stays paused
      });
    }
  }

  return {
    element,
    navigatesOnClick: () => false,
    onSettled: (callback) => settlement.onSettled(callback),
    request,
    shown,
    swipeable: () => !videoElement.controls,
  };
}
