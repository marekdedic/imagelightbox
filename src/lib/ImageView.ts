import type { ILBOptions } from "./interfaces/ILBOptions";
import type { VideoCache } from "./VideoCache";

import { getContainer } from "./container";
import "./ImageView.css";
import { TransitionDirection } from "./TransitionDirection";

export interface ImageView {
  addToDOM(
    transitionDirection: TransitionDirection,
    callback: () => void,
  ): void;
  /**
   * Detaches the view from the lightbox: its loading listeners are removed and its pending callbacks are dropped, except for those of transitionOut. Its click and swipe handlers stay until removeFromDOM, but a swipe on it only navigates and leaves its position to transitionOut.
   */
  dispose(): void;
  removeFromDOM(): void;
  /**
   * Onload is called at most once and ends the loading: onerror is called only until then, and not at all for a video that has already loaded. Neither is called synchronously, not even for a video that has already loaded or failed.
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
  // Dropped on dispose, together with cancelVideoLoading, so that a late load or error no longer drives the lightbox
  const loadingListeners: Array<Listener> = [];
  /*
   * The outgoing image stays on top until removeFromDOM, so it keeps navigating rather than letting a quick second tap through to the container, which would close the lightbox. On a shared video they can't overlap with those of the next view of it, which are only added after a longer delay.
   */
  const interactionListeners: Array<Listener> = [];
  let cancelVideoLoading: (() => void) | undefined = undefined;
  const preloadedVideo = videoCache.get(image);
  const isVideo = preloadedVideo !== undefined;
  const imageElement: HTMLImageElement | HTMLVideoElement = isVideo
    ? preloadedVideo.element()
    : document.createElement("img");
  if (!isVideo) {
    // Kept after dispose, so that an image that fails after the lightbox moved past it is still reported
    imageElement.addEventListener("error", reportError);
    imageElement.setAttribute("id", "ilb-image");
    imageElement.setAttribute("src", image.getAttribute("href") ?? "");
    imageElement.setAttribute("srcset", image.dataset["ilb2Srcset"] ?? "");
    imageElement.setAttribute("sizes", image.dataset["ilb2Sizes"] ?? "");
  }
  const containerElement = document.createElement("div");
  containerElement.classList.add("ilb-image-container");
  containerElement.appendChild(imageElement);

  function reportError(): void {
    getContainer().dispatchEvent(
      new CustomEvent("ilb:error", {
        bubbles: true,
        detail: { target: imageElement },
      }),
    );
  }

  function listen(
    listeners: Array<Listener>,
    target: EventTarget,
    type: string,
    listener: EventListener,
  ): void {
    target.addEventListener(type, listener);
    listeners.push([target, type, listener]);
  }

  function removeListeners(listeners: Array<Listener>): void {
    for (const [target, type, listener] of listeners) {
      target.removeEventListener(type, listener);
    }
    listeners.length = 0;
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
      listen(interactionListeners, imageElement, "click", (e) => {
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
    listen(interactionListeners, imageElement, "touchstart", (e) => {
      swipeStart = (e as TouchEvent).touches[0].pageX;
      swipeDiff = 0;
      if (!disposed) {
        imageElement.style.transitionProperty = "opacity";
      }
    });
    listen(interactionListeners, imageElement, "touchmove", (e) => {
      swipeDiff = (e as TouchEvent).touches[0].pageX - swipeStart;
      if (!disposed) {
        imageElement.style.left = `${swipeDiff.toString()}px`;
      }
    });
    listen(interactionListeners, imageElement, "touchend", () => {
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
    listen(interactionListeners, imageElement, "touchcancel", () => {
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
      listen(interactionListeners, imageElement, "click", (e) => {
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
    if (isVideo) {
      /*
       * Deferred like an image's load or error, so that the caller has taken this view on before it hears back. A failure is reported only by a view that is still current: every view of a video shares its element, so a disposed one would report it again.
       */
      cancelVideoLoading = preloadedVideo.onSettled((loaded) => {
        setTimeout(() => {
          if (disposed) {
            return;
          }
          if (loaded) {
            onload();
          } else {
            // First, as a listener may move the lightbox on, and what onerror takes down then belongs to the next item
            onerror();
            reportError();
          }
        }, 0);
      });
      return;
    }
    listen(loadingListeners, imageElement, "error", onerror);
    // The shown image loads again when it switches to another srcset candidate, e.g. on a resize
    listen(loadingListeners, imageElement, "load", () => {
      removeListeners(loadingListeners);
      onload();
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
    removeListeners(loadingListeners);
    cancelVideoLoading?.();
  }

  function removeFromDOM(): void {
    removeListeners(interactionListeners);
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
