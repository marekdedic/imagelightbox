import type { VideoOptions } from "./interfaces/VideoOptions";

export interface PreloadedVideo {
  element(): HTMLVideoElement;
  isLoaded(): boolean;
  /**
   * Calls the callback once the video's metadata has loaded or the video has failed to load, straight away if that has already happened. Returns a function that drops the callback.
   */
  onSettled(callback: (loaded: boolean) => void): () => void;
  shouldAutoplay(): boolean;
}

export function PreloadedVideo(videoOptions: VideoOptions): PreloadedVideo {
  const videoElement = document.createElement("video");
  videoElement.setAttribute("id", "ilb-image");
  videoElement.preload = "metadata";
  // The video starts loading when it is created, so it usually settles before anything waits for it
  let settled: boolean | undefined = undefined;
  const settleCallbacks = new Set<(loaded: boolean) => void>();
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

  function settle(loaded: boolean): void {
    if (settled !== undefined) {
      return;
    }
    settled = loaded;
    for (const callback of settleCallbacks) {
      callback(loaded);
    }
    settleCallbacks.clear();
  }

  videoElement.addEventListener("loadedmetadata", () => {
    settle(true);
  });
  /*
   * A failing <source> fires a non-bubbling error on itself rather than on the video, so it is only caught while capturing. The sources are tried in order, so the video is lost only once the last one fails.
   */
  videoElement.addEventListener(
    "error",
    (e) => {
      if (e.target === videoElement || e.target === lastSource) {
        settle(false);
      }
    },
    true,
  );

  function element(): HTMLVideoElement {
    return videoElement;
  }

  function isLoaded(): boolean {
    return settled === true;
  }

  function onSettled(callback: (loaded: boolean) => void): () => void {
    if (settled !== undefined) {
      callback(settled);
      return () => {
        // Nothing is left to drop
      };
    }
    settleCallbacks.add(callback);
    return () => {
      settleCallbacks.delete(callback);
    };
  }

  function shouldAutoplay(): boolean {
    return autoplay;
  }

  return {
    element,
    isLoaded,
    onSettled,
    shouldAutoplay,
  };
}
