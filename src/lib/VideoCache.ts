import type { VideoOptions } from "./interfaces/VideoOptions";

import { PreloadedVideo } from "./PreloadedVideo";

export interface VideoCache {
  add(elements: Array<HTMLAnchorElement>): void;
  get(image: HTMLAnchorElement): PreloadedVideo | undefined;
}

export function VideoCache(): VideoCache {
  // Keyed by the link rather than an id written onto it, because the same link can be given to several galleries, each with its own cache
  const videos = new Map<HTMLAnchorElement, PreloadedVideo>();

  function add(elements: Array<HTMLAnchorElement>): void {
    for (const image of elements) {
      const videoOptions = image.dataset["ilb2Video"];
      if (videoOptions === undefined) {
        continue;
      }
      videos.set(
        image,
        PreloadedVideo(JSON.parse(videoOptions) as VideoOptions),
      );
    }
  }

  function get(image: HTMLAnchorElement): PreloadedVideo | undefined {
    return videos.get(image);
  }

  return {
    add,
    get,
  };
}
