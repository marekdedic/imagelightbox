import type { Media } from "./interfaces/Media";

import { LoadingImage } from "./LoadingImage";
import { PreloadedVideo } from "./PreloadedVideo";

export interface MediaCache {
  /**
   * Creates the videos of the links straight away, so that they preload.
   */
  add(links: Array<HTMLAnchorElement>): void;
  /**
   * The media of the link: a video, or the image if it is still kept, otherwise a new one. The image is kept as the most recently used one, and the least recently used ones beyond the cap are dropped.
   */
  get(link: HTMLAnchorElement): Media;
}

export function MediaCache(cachedImages: number): MediaCache {
  // Keyed by the link rather than an id written onto it, because the same link can be given to several galleries, each with its own cache
  const videos = new Map<HTMLAnchorElement, PreloadedVideo>();
  // In order of use, the least recently used first
  const images = new Map<HTMLAnchorElement, Media>();

  function add(links: Array<HTMLAnchorElement>): void {
    for (const link of links) {
      const videoOptions = link.dataset["ilb2Video"];
      if (videoOptions !== undefined) {
        videos.set(link, PreloadedVideo(videoOptions));
      }
    }
  }

  function keepImage(link: HTMLAnchorElement, image: Media): void {
    images.delete(link);
    images.set(link, image);
    // A cap of 0, or below it, keeps nothing, and so does NaN, which nothing is at most
    for (const oldest of images.keys()) {
      if (images.size <= cachedImages) {
        break;
      }
      images.delete(oldest);
    }
  }

  function get(link: HTMLAnchorElement): Media {
    const video = videos.get(link);
    if (video !== undefined) {
      return video;
    }
    const cached = images.get(link);
    if (cached !== undefined) {
      keepImage(link, cached);
      return cached;
    }
    const image = LoadingImage(link);
    // A failed image is tried again the next time it is asked for, rather than kept failed. A view showing it still hears if it loads after all.
    image.onSettled((loaded) => {
      if (!loaded && images.get(link) === image) {
        images.delete(link);
      }
    });
    keepImage(link, image);
    return image;
  }

  return {
    add,
    get,
  };
}
