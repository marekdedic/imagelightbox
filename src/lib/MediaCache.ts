import type { Media } from "./interfaces/Media";

import { mediaDescription } from "./description";
import { LoadingImage } from "./LoadingImage";
import { PreloadedVideo } from "./PreloadedVideo";

export interface MediaCache {
  /**
   * Creates the videos of the links straight away, so that they preload, unless they have preload none.
   */
  add(links: Array<HTMLAnchorElement>): void;
  /**
   * The media of the link if it is still kept, otherwise a new one. An image is kept as the most recently used one, and the least recently used ones beyond the cap are dropped. A video is kept regardless of the cap, and loads its metadata from now on even with preload none.
   */
  get(link: HTMLAnchorElement): Media;
}

export function MediaCache(cachedImages: number): MediaCache {
  // Keyed by the link rather than an id written onto it, because the same link can be given to several galleries, each with its own cache
  const videoOptions = new Map<HTMLAnchorElement, string>();
  const videos = new Map<HTMLAnchorElement, PreloadedVideo>();
  // In order of use, the least recently used first
  const images = new Map<HTMLAnchorElement, Media>();

  // A failed image or video is created again the next time it is asked for, rather than kept failed. A view showing it still hears if it loads after all.
  function dropOnFailure<T extends Media>(
    cache: Map<HTMLAnchorElement, T>,
    link: HTMLAnchorElement,
    media: T,
  ): void {
    media.onSettled((loaded) => {
      if (!loaded && cache.get(link) === media) {
        cache.delete(link);
      }
    });
  }

  function createVideo(
    link: HTMLAnchorElement,
    options: string,
  ): PreloadedVideo {
    const video = PreloadedVideo(options, mediaDescription(link));
    videos.set(link, video);
    dropOnFailure(videos, link, video);
    return video;
  }

  function add(links: Array<HTMLAnchorElement>): void {
    for (const link of links) {
      const options = link.dataset["ilb2Video"];
      if (options !== undefined) {
        videoOptions.set(link, options);
        createVideo(link, options);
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
    const options = videoOptions.get(link);
    if (options !== undefined) {
      const video = videos.get(link) ?? createVideo(link, options);
      video.request();
      return video;
    }
    const cached = images.get(link);
    if (cached !== undefined) {
      keepImage(link, cached);
      return cached;
    }
    const image = LoadingImage(link);
    keepImage(link, image);
    dropOnFailure(images, link, image);
    return image;
  }

  return {
    add,
    get,
  };
}
