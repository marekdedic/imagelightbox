import type { ILBOptions } from "./interfaces/ILBOptions";
import type { Media } from "./interfaces/Media";
import type { VideoCache } from "./VideoCache";

import { getContainer } from "./container";
import "./ImageView.css";
import { LoadingImage } from "./LoadingImage";
import { TransitionDirection } from "./TransitionDirection";

/*
 * Marks the container while the page is zoomed in (see ImageView.css). Not the scale, which is below 1 at rest on a page without a device-width viewport: only once zoomed in is the visual viewport narrower than the layout one. Without visualViewport (Firefox < 91), a drag on a zoomed-in image is still a swipe.
 */
function updateZoomed(): void {
  const viewport = window.visualViewport;
  getContainer().classList.toggle(
    "ilb-zoomed",
    // Undefined rather than null where unsupported, unlike what its type says
    (viewport?.width ?? Infinity) < document.documentElement.clientWidth - 1,
  );
}

window.visualViewport?.addEventListener("resize", updateZoomed);
updateZoomed();

export interface ImageView {
  addToDOM(
    transitionDirection: TransitionDirection,
    callback: () => void,
  ): void;
  /**
   * Detaches the view from the lightbox: its pending callbacks are dropped, except for those of transitionOut, and it no longer hears of its media loading or failing. Its click and swipe handlers stay until removeFromDOM, but a swipe on it only navigates, if it started after dispose, and leaves its position to transitionOut.
   */
  dispose(): void;
  /**
   * Whether the view's element is in the lightbox: from addToDOM until removeFromDOM, which may come early for a view another view of the same link has taken over.
   */
  isShown(): boolean;
  media(): Media;
  removeFromDOM(): void;
  /**
   * Calls onload at most once, and onerror at most once before it: an image that has failed may still load another srcset candidate. Neither is called synchronously, not even for a video that has already loaded or failed, nor after dispose.
   */
  startLoading(onload: () => void, onerror: () => void): void;
  transitionIn(callback: () => void): void;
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
  previousImage: () => void,
  nextImage: () => void,
  closeLightbox: () => void,
  // A view of the same link that is still transitioning out
  predecessor: ImageView | undefined,
): ImageView {
  let swipePointer: number | undefined = undefined;
  // A swipe on an outgoing view still moves on, but not one whose view the gallery moved on from mid-drag
  let swipeStartedDisposed = false;
  let swipeStart = 0;
  let swipeDiff = 0;
  let disposed = false;
  let shown = false;
  /*
   * The incoming image is on top as soon as it is added, and the outgoing one may already be gone by then, so the click handler is attached in addToDOM: a quick second click must navigate rather than reach the container, which would close the lightbox. A view that takes over the element removes those of its predecessor first.
   */
  const interactionListeners: Array<Listener> = [];
  // Called on dispose, so that a late load or error no longer drives the lightbox
  let cancelLoading: (() => void) | undefined = undefined;
  const preloadedVideo = videoCache.get(image);
  const isVideo = preloadedVideo !== undefined;
  /*
   * A view of the same link that is still shown is taken over rather than shown alongside: its element comes back from where it is in its transition out instead of a copy of it fading in, and a video has only the one element anyway.
   */
  const takenOver = predecessor?.isShown() === true ? predecessor : undefined;
  const media: Media =
    takenOver?.media() ?? preloadedVideo ?? LoadingImage(image);
  const imageElement = media.element();
  // The element is only moved into it in addToDOM, as it may still be shown by the predecessor until then
  const containerElement = document.createElement("div");
  containerElement.classList.add("ilb-image-container");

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

  function cancelSwipe(): void {
    swipePointer = undefined;
    if (!disposed) {
      imageElement.style.transitionProperty = "left, opacity";
      imageElement.style.left = "0";
    }
  }

  /*
   * A pinch, or a drag on a zoomed-in page, is taken over by the browser, which then cancels the pointers, so a swipe is only ever a drag of a single finger the browser left to the page (see touch-action in ImageView.css). The pointer is captured, so the image hears of it even once it has left it: a finger would be implicitly, but a pen isn't.
   */
  function addSwipeHandlers(): void {
    // A pen drags an image like a mouse does, which would take the pointer away from the swipe. A mouse, which doesn't swipe, still can.
    listen(imageElement, "dragstart", (e) => {
      if (swipePointer !== undefined) {
        e.preventDefault();
      }
    });
    // A disposed view is already transitioning out, so a swipe on it only navigates and leaves its position alone
    listen(imageElement, "pointerdown", (e) => {
      const pointerEvent = e as PointerEvent;
      // A pen swipes like a finger, as it did when swipes were touch events, which browsers fire for pens too
      if (pointerEvent.pointerType === "mouse") {
        return;
      }
      // Should the browser not cancel the pointers of a pinch itself, a second finger still ends the swipe
      if (swipePointer !== undefined) {
        cancelSwipe();
        return;
      }
      // First, as it throws for a pointer that isn't on the screen, such as one dispatched by a script
      imageElement.setPointerCapture(pointerEvent.pointerId);
      swipePointer = pointerEvent.pointerId;
      swipeStartedDisposed = disposed;
      swipeStart = pointerEvent.clientX;
      swipeDiff = 0;
      if (!disposed) {
        imageElement.style.transitionProperty = "opacity";
      }
    });
    listen(imageElement, "pointermove", (e) => {
      const pointerEvent = e as PointerEvent;
      if (pointerEvent.pointerId !== swipePointer) {
        return;
      }
      swipeDiff = pointerEvent.clientX - swipeStart;
      if (!disposed) {
        imageElement.style.left = `${swipeDiff.toString()}px`;
      }
    });
    listen(imageElement, "pointerup", (e) => {
      if ((e as PointerEvent).pointerId !== swipePointer) {
        return;
      }
      swipePointer = undefined;
      if (!disposed) {
        imageElement.style.transitionProperty = "left, opacity";
      }
      if (
        (e as PointerEvent).pointerType === "pen" &&
        Math.abs(swipeDiff) > 50
      ) {
        swallowNextClick();
      }
      if (disposed && !swipeStartedDisposed) {
        return;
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
    // Capture is released after pointerup, so this only ends a swipe that has lost it otherwise
    for (const type of ["lostpointercapture", "pointercancel"]) {
      listen(imageElement, type, (e) => {
        if ((e as PointerEvent).pointerId === swipePointer) {
          cancelSwipe();
        }
      });
    }
  }

  function onready(callback: () => void): void {
    // A view is only transitioned in once its media has loaded
    if (preloadedVideo?.shouldAutoplay() === true) {
      void preloadedVideo.element().play();
    }
    // Touches on the native controls reach the video itself, so a drag along its seek bar would be taken for a swipe
    if (preloadedVideo?.element().controls !== true) {
      addSwipeHandlers();
    }
    callback();
  }

  function addToDOM(
    transitionDirection: TransitionDirection,
    callback: () => void,
  ): void {
    listen(imageElement, "click", (e) => {
      e.stopPropagation();
      // A click on the video or its controls mustn't close the lightbox
      if (isVideo) {
        return;
      }
      if (options.quitOnImgClick) {
        closeLightbox();
        return;
      }
      // From where the image comes to rest, as the incoming one takes clicks while it slides in. The outgoing one may be of another size, so a click near the boundary can still go the other way than its visible image suggests.
      const slideOffset = parseFloat(getComputedStyle(imageElement).left) || 0;
      const xPosRelativeToImage =
        ((e as MouseEvent).pageX - (imageElement.offsetLeft - slideOffset)) /
        (imageElement as HTMLImageElement).width;
      if (xPosRelativeToImage <= 1 / 3) {
        previousImage();
      } else {
        nextImage();
      }
    });
    let takeOverFrom: { left: string; opacity: string } | undefined = undefined;
    if (takenOver?.isShown() === true) {
      // Read before the element is moved, which ends its transition
      const style = getComputedStyle(imageElement);
      takeOverFrom = { left: style.left, opacity: style.opacity };
      takenOver.removeFromDOM();
    }
    containerElement.appendChild(imageElement);
    getContainer().appendChild(containerElement);
    shown = true;
    const maxSize = Math.abs(100 - options.gutter);
    imageElement.style.maxHeight = `${maxSize.toString()}%`;
    imageElement.style.maxWidth = `${maxSize.toString()}%`;
    if (takeOverFrom !== undefined) {
      imageElement.style.transition = "none";
      imageElement.style.left = takeOverFrom.left;
      imageElement.style.opacity = takeOverFrom.opacity;
      // Flushed, so that transitionIn starts from there rather than from where the predecessor was heading
      imageElement.getBoundingClientRect();
      imageElement.style.transition = `all ease ${options.animationSpeed.toString()}ms`;
      // Without the delay of a view coming in from the side, which would hold the element still mid-transition
      callback();
      return;
    }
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

  function transitionIn(callback: () => void): void {
    imageElement.style.left = "0";
    imageElement.style.opacity = "1";
    setTimeout(() => {
      if (!disposed) {
        onready(callback);
      }
    }, options.animationSpeed);
  }

  function transitionOut(
    transitionDirection: TransitionDirection,
    callback: () => void,
  ): void {
    // A view that was never shown leaves the element alone, as the predecessor it would have taken it over from may still be showing it
    if (!shown) {
      setTimeout(() => {
        callback();
      }, options.animationSpeed);
      return;
    }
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
    shown = false;
  }

  return {
    addToDOM,
    dispose,
    isShown: () => shown,
    media: () => media,
    removeFromDOM,
    startLoading,
    transitionIn,
    transitionOut,
  };
}

/*
 * A pen, unlike a finger, may still click once released, which mustn't navigate again or close the lightbox. The click goes to where the swipe started, or, in a browser that doesn't keep it with the captured pointer, to wherever it ended, possibly another image or the container. A pen that doesn't click, such as one taken for a finger, mustn't leave a later click to be swallowed, so the wait ends at the next press or key, or after a while: the click follows the release straight away.
 */
function swallowNextClick(): void {
  const timeout = setTimeout(stop, 500);
  function swallow(e: Event): void {
    e.stopPropagation();
    stop();
  }
  function stop(): void {
    clearTimeout(timeout);
    window.removeEventListener("click", swallow, true);
    for (const type of ["keydown", "pointerdown"]) {
      window.removeEventListener(type, stop, true);
    }
  }
  window.addEventListener("click", swallow, true);
  for (const type of ["keydown", "pointerdown"]) {
    window.addEventListener(type, stop, true);
  }
}
