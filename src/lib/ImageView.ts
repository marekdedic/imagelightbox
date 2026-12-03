import type { ILBOptions } from "./interfaces/ILBOptions";
import type { Media } from "./interfaces/Media";
import type { VideoCache } from "./VideoCache";

import { getContainer } from "./container";
import "./ImageView.css";
import { LoadingImage } from "./LoadingImage";
import { TransitionDirection } from "./TransitionDirection";

export interface ImageView {
  addToDOM(
    transitionDirection: TransitionDirection,
    callback: () => void,
  ): void;
  /**
   * Detaches the view from the lightbox: its pending callbacks are dropped, except for those of transitionOut, and it no longer hears of its media loading or failing. Its click and swipe handlers stay until removeFromDOM, but a swipe on it only navigates and leaves its position to transitionOut.
   */
  dispose(): void;
  removeFromDOM(): void;
  /**
   * Calls onload at most once, and onerror at most once before it: an image that has failed may still load another srcset candidate. Neither is called synchronously, not even for a video that has already loaded or failed, nor after dispose.
   */
  startLoading(onload: () => void, onerror: () => void): void;
  transitionIn(
    callback: () => void,
    previousImage: () => void,
    nextImage: () => void,
    closeLightbox: () => void,
  ): void;
  transitionOut(
    transitionDirection: TransitionDirection,
    callback: () => void,
  ): void;
}

type Listener = [EventTarget, string, EventListener];

export function ImageView(
  image: HTMLAnchorElement,
  options: ILBOptions,
  videoCache: VideoCache,
): ImageView {
  let swipeStart = 0;
  let swipeDiff = 0;
  let disposed = false;
  /*
   * The outgoing image stays on top until removeFromDOM, so it keeps navigating rather than letting a quick second tap through to the container, which would close the lightbox. On a shared video they can't overlap with those of the next view of it, which are only added after a longer delay.
   */
  const interactionListeners: Array<Listener> = [];
  // Called on dispose, so that a late load or error no longer drives the lightbox
  let cancelLoading: (() => void) | undefined = undefined;
  const preloadedVideo = videoCache.get(image);
  const isVideo = preloadedVideo !== undefined;
  const media: Media = preloadedVideo ?? LoadingImage(image);
  const imageElement = media.element();
  const containerElement = document.createElement("div");
  containerElement.classList.add("ilb-image-container");
  containerElement.appendChild(imageElement);

  function reportError(): void {
    getContainer().dispatchEvent(
      new CustomEvent("ilb:error", {
        bubbles: true,
        detail: { anchor: image, target: imageElement },
      }),
    );
  }

  function listen(
    target: EventTarget,
    type: string,
    listener: EventListener,
  ): void {
    target.addEventListener(type, listener);
    interactionListeners.push([target, type, listener]);
  }

  function onready(
    callback: () => void,
    previousImage: () => void,
    nextImage: () => void,
    closeLightbox: () => void,
  ): void {
    if (isVideo) {
      if (preloadedVideo.shouldAutoplay()) {
        const videoElement = preloadedVideo.element();
        if (preloadedVideo.isLoaded()) {
          void videoElement.play();
        } else {
          videoElement.autoplay = true;
        }
      }
    } else {
      listen(imageElement, "click", (e) => {
        e.stopPropagation();
        if (options.quitOnImgClick) {
          closeLightbox();
          return;
        }
        const xPosRelativeToImage =
          ((e as MouseEvent).pageX - imageElement.offsetLeft) /
          (imageElement as HTMLImageElement).width;
        if (xPosRelativeToImage <= 1 / 3) {
          previousImage();
        } else {
          nextImage();
        }
      });
    }
    // A disposed view is already transitioning out, so a swipe on it only navigates and leaves its position alone
    listen(imageElement, "touchstart", (e) => {
      swipeStart = (e as TouchEvent).touches[0].pageX;
      swipeDiff = 0;
      if (!disposed) {
        imageElement.style.transitionProperty = "opacity";
      }
    });
    listen(imageElement, "touchmove", (e) => {
      swipeDiff = (e as TouchEvent).touches[0].pageX - swipeStart;
      if (!disposed) {
        imageElement.style.left = `${swipeDiff.toString()}px`;
      }
    });
    listen(imageElement, "touchend", () => {
      if (!disposed) {
        imageElement.style.transitionProperty = "left, opacity";
      }
      if (swipeDiff > 50) {
        previousImage();
      }
      if (swipeDiff < -50) {
        nextImage();
      }
      // A swipe that navigated or closed the lightbox has disposed of this view, whose transitionOut continues from where the finger left it
      if (!disposed) {
        imageElement.style.left = "0";
      }
    });
    listen(imageElement, "touchcancel", () => {
      if (!disposed) {
        imageElement.style.transitionProperty = "left, opacity";
        imageElement.style.left = "0";
      }
    });
    callback();
  }

  function addToDOM(
    transitionDirection: TransitionDirection,
    callback: () => void,
  ): void {
    if (isVideo) {
      // From the start, as a click on the video or its controls mustn't close the lightbox
      listen(imageElement, "click", (e) => {
        e.stopPropagation();
      });
    }
    getContainer().appendChild(containerElement);
    const maxSize = Math.abs(100 - options.gutter);
    imageElement.style.maxHeight = `${maxSize.toString()}%`;
    imageElement.style.maxWidth = `${maxSize.toString()}%`;
    imageElement.style.left = `${(-100 * transitionDirection).toString()}px`;
    imageElement.style.transition = `all ease ${options.animationSpeed.toString()}ms`;
    setTimeout(() => {
      if (!disposed) {
        callback();
      }
    }, 50);
  }

  function startLoading(onload: () => void, onerror: () => void): void {
    /*
     * Deferred, so that the caller has taken this view on before it hears back, even from a video that has already settled. A failure is reported only by a view that is still current: every view of a video shares its element, so a disposed one would report it again, and the error of an item the lightbox has moved past would come while another item, possibly of another gallery, is shown.
     */
    // Set straight away, so that a failure overtaken by a load before it is handled isn't reported
    let hasLoaded = false;
    cancelLoading = media.onSettled((loaded) => {
      if (loaded) {
        hasLoaded = true;
      }
      setTimeout(() => {
        if (disposed) {
          return;
        }
        if (loaded) {
          onload();
        } else if (!hasLoaded) {
          // First, as a listener may move the lightbox on, and what onerror takes down then belongs to the next item
          onerror();
          reportError();
        }
      }, 0);
    });
  }

  function transitionIn(
    callback: () => void,
    previousImage: () => void,
    nextImage: () => void,
    closeLightbox: () => void,
  ): void {
    imageElement.style.left = "0";
    imageElement.style.opacity = "1";
    setTimeout(() => {
      if (!disposed) {
        onready(callback, previousImage, nextImage, closeLightbox);
      }
    }, options.animationSpeed);
  }

  function transitionOut(
    transitionDirection: TransitionDirection,
    callback: () => void,
  ): void {
    // A drag in progress transitions only the opacity, and its touchend no longer restores the rest once the view is disposed of
    imageElement.style.transitionProperty = "left, opacity";
    if (transitionDirection !== TransitionDirection.None) {
      const currentLeft = parseInt(imageElement.style.left, 10) || 0;
      imageElement.style.left = `${(currentLeft + 100 * transitionDirection).toString()}px`;
    }
    imageElement.style.opacity = "0";
    setTimeout(() => {
      callback();
    }, options.animationSpeed);
  }

  function dispose(): void {
    disposed = true;
    cancelLoading?.();
  }

  function removeFromDOM(): void {
    for (const [target, type, listener] of interactionListeners) {
      target.removeEventListener(type, listener);
    }
    interactionListeners.length = 0;
    containerElement.remove();
  }

  return {
    addToDOM,
    dispose,
    removeFromDOM,
    startLoading,
    transitionIn,
    transitionOut,
  };
}
