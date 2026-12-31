import type { ILBOptions } from "./interfaces/ILBOptions";
import type { Media } from "./interfaces/Media";

export interface GestureHooks {
  /**
   * How many times the item has started to leave. A swipe during which it did
   * doesn't navigate any more, even if the item has come back since.
   */
  departures(): number;
  /**
   * Whether the item is transitioning out, and its position belongs to the transition.
   */
  leaving(): boolean;
  /**
   * Whether a swipe may start: from when the item has transitioned in until it is hidden.
   */
  swipeArmed(): boolean;
}

/**
 * What a click or a swipe does.
 */
export interface Navigation {
  close(): void;
  next(): void;
  previous(): void;
}

// How far a drag has to go to count as a swipe, in pixels
const SWIPE_THRESHOLD = 50;

/**
 * Handles clicks and swipes on the element of the media, from now until the returned function is called.
 */
export function attachGestures(
  media: Media,
  options: ILBOptions,
  navigation: Navigation,
  hooks: GestureHooks,
): () => void {
  const imageElement: HTMLElement = media.element();
  const removers: Array<() => void> = [];
  let swipePointer: number | undefined = undefined;
  // A swipe on a leaving item still moves on, but not one the gallery moved on from mid-drag
  let departuresAtStart = 0;
  let swipeStart = 0;
  let swipeDiff = 0;

  function listen<K extends keyof HTMLElementEventMap>(
    type: K,
    listener: (e: HTMLElementEventMap[K]) => void,
  ): void {
    imageElement.addEventListener(type, listener);
    removers.push(() => {
      imageElement.removeEventListener(type, listener);
    });
  }

  function cancelSwipe(): void {
    swipePointer = undefined;
    if (!hooks.leaving()) {
      imageElement.style.transitionProperty = "left, opacity";
      imageElement.style.left = "0";
    }
  }

  /*
   * The browser takes over a pinch, or a drag on a zoomed-in page, and cancels
   * its pointers, so a swipe is only ever a drag of a single finger (see
   * touch-action in Item.css). The pointer is captured, so that the image hears
   * of it even once it has left it. A finger is captured implicitly, but a pen
   * isn't.
   */
  function addSwipeHandlers(): void {
    /*
     * A pen drags an image like a mouse does, which would take the pointer away
     * from the swipe. A mouse doesn't swipe, so it still can.
     */
    listen("dragstart", (e) => {
      if (swipePointer !== undefined) {
        e.preventDefault();
      }
    });
    // An item leaving is already transitioning out, so a swipe on it only navigates and leaves its position alone
    listen("pointerdown", (e) => {
      // A pen swipes like a finger, as it did when swipes were touch events, which browsers fire for pens too
      if (e.pointerType === "mouse") {
        return;
      }
      if (!hooks.swipeArmed() || !media.swipeable()) {
        return;
      }
      // Should the browser not cancel the pointers of a pinch itself, a second finger still ends the swipe
      if (swipePointer !== undefined) {
        cancelSwipe();
        return;
      }
      // First, as it throws for a pointer that isn't on the screen, such as one dispatched by a script
      imageElement.setPointerCapture(e.pointerId);
      swipePointer = e.pointerId;
      departuresAtStart = hooks.departures();
      swipeStart = e.clientX;
      swipeDiff = 0;
      if (!hooks.leaving()) {
        imageElement.style.transitionProperty = "opacity";
      }
    });
    listen("pointermove", (e) => {
      if (e.pointerId !== swipePointer) {
        return;
      }
      swipeDiff = e.clientX - swipeStart;
      if (!hooks.leaving()) {
        imageElement.style.left = `${swipeDiff.toString()}px`;
      }
    });
    listen("pointerup", (e) => {
      if (e.pointerId !== swipePointer) {
        return;
      }
      swipePointer = undefined;
      if (!hooks.leaving()) {
        imageElement.style.transitionProperty = "left, opacity";
      }
      if (e.pointerType === "pen" && Math.abs(swipeDiff) > SWIPE_THRESHOLD) {
        swallowNextClick();
      }
      if (hooks.departures() === departuresAtStart) {
        if (swipeDiff > SWIPE_THRESHOLD) {
          navigation.previous();
        } else if (swipeDiff < -SWIPE_THRESHOLD) {
          navigation.next();
        }
      }
      /*
       * A swipe that navigated or closed the lightbox has made this item leave,
       * which continues from where the finger left it
       */
      if (!hooks.leaving()) {
        imageElement.style.left = "0";
      }
    });
    // Capture is released after pointerup, so this only ends a swipe that has lost it otherwise
    for (const type of ["lostpointercapture", "pointercancel"] as const) {
      listen(type, (e) => {
        if (e.pointerId === swipePointer) {
          cancelSwipe();
        }
      });
    }
  }

  listen("click", (e) => {
    e.stopPropagation();
    if (!media.navigatesOnClick()) {
      return;
    }
    if (options.quitOnImgClick) {
      navigation.close();
      return;
    }
    /*
     * From where the image comes to rest, as it takes clicks while still
     * sliding in. The outgoing one may be of another size, so a click near the
     * boundary can go the other way than what is visible suggests.
     */
    const slideOffset = parseFloat(getComputedStyle(imageElement).left) || 0;
    const xPosRelativeToImage =
      (e.clientX - (imageElement.offsetLeft - slideOffset)) /
      (imageElement as HTMLImageElement).width;
    if (xPosRelativeToImage <= 1 / 3) {
      navigation.previous();
    } else {
      navigation.next();
    }
  });
  addSwipeHandlers();

  return () => {
    for (const remove of removers) {
      remove();
    }
  };
}

/*
 * A pen, unlike a finger, may still click once released, which mustn't navigate
 * again or close the lightbox. The click may land on another image or the
 * container, as not every browser keeps it where the swipe started. It follows
 * the release straight away, so the wait ends at the next press or key, or
 * after a while, in order not to swallow a later click if the pen makes none.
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
