import type { ILBOptions } from "./interfaces/ILBOptions";
import type { Media } from "./interfaces/Media";

export interface GestureHooks {
  /**
   * How many times the item has started to leave. A swipe during which it did no longer navigates, even if the item has come back since.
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

type Listener = [EventTarget, string, EventListener];

/**
 * Handles clicks and swipes on the element of the media, from now until the returned function is called.
 */
export function attachGestures(
  media: Media,
  options: ILBOptions,
  navigation: Navigation,
  hooks: GestureHooks,
): () => void {
  const imageElement = media.element();
  const listeners: Array<Listener> = [];
  let swipePointer: number | undefined = undefined;
  // A swipe on a leaving item still moves on, but not one the gallery moved on from mid-drag
  let departuresAtStart = 0;
  let swipeStart = 0;
  let swipeDiff = 0;

  function listen(
    target: EventTarget,
    type: string,
    listener: EventListener,
  ): void {
    target.addEventListener(type, listener);
    listeners.push([target, type, listener]);
  }

  function cancelSwipe(): void {
    swipePointer = undefined;
    if (!hooks.leaving()) {
      imageElement.style.transitionProperty = "left, opacity";
      imageElement.style.left = "0";
    }
  }

  /*
   * A pinch, or a drag on a zoomed-in page, is taken over by the browser, which then cancels the pointers, so a swipe is only ever a drag of a single finger the browser left to the page (see touch-action in Item.css). The pointer is captured, so the image hears of it even once it has left it: a finger would be implicitly, but a pen isn't.
   */
  function addSwipeHandlers(): void {
    // A pen drags an image like a mouse does, which would take the pointer away from the swipe. A mouse, which doesn't swipe, still can.
    listen(imageElement, "dragstart", (e) => {
      if (swipePointer !== undefined) {
        e.preventDefault();
      }
    });
    // An item leaving is already transitioning out, so a swipe on it only navigates and leaves its position alone
    listen(imageElement, "pointerdown", (e) => {
      const pointerEvent = e as PointerEvent;
      // A pen swipes like a finger, as it did when swipes were touch events, which browsers fire for pens too
      if (pointerEvent.pointerType === "mouse") {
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
      imageElement.setPointerCapture(pointerEvent.pointerId);
      swipePointer = pointerEvent.pointerId;
      departuresAtStart = hooks.departures();
      swipeStart = pointerEvent.clientX;
      swipeDiff = 0;
      if (!hooks.leaving()) {
        imageElement.style.transitionProperty = "opacity";
      }
    });
    listen(imageElement, "pointermove", (e) => {
      const pointerEvent = e as PointerEvent;
      if (pointerEvent.pointerId !== swipePointer) {
        return;
      }
      swipeDiff = pointerEvent.clientX - swipeStart;
      if (!hooks.leaving()) {
        imageElement.style.left = `${swipeDiff.toString()}px`;
      }
    });
    listen(imageElement, "pointerup", (e) => {
      if ((e as PointerEvent).pointerId !== swipePointer) {
        return;
      }
      swipePointer = undefined;
      if (!hooks.leaving()) {
        imageElement.style.transitionProperty = "left, opacity";
      }
      if (
        (e as PointerEvent).pointerType === "pen" &&
        Math.abs(swipeDiff) > 50
      ) {
        swallowNextClick();
      }
      if (hooks.departures() === departuresAtStart) {
        if (swipeDiff > 50) {
          navigation.previous();
        } else if (swipeDiff < -50) {
          navigation.next();
        }
      }
      // A swipe that navigated or closed the lightbox has made this item leave, which continues from where the finger left it
      if (!hooks.leaving()) {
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

  listen(imageElement, "click", (e) => {
    e.stopPropagation();
    if (!media.navigatesOnClick()) {
      return;
    }
    if (options.quitOnImgClick) {
      navigation.close();
      return;
    }
    // From where the image comes to rest, as the incoming one takes clicks while it slides in. The outgoing one may be of another size, so a click near the boundary can still go the other way than its visible image suggests.
    const slideOffset = parseFloat(getComputedStyle(imageElement).left) || 0;
    const xPosRelativeToImage =
      ((e as MouseEvent).clientX - (imageElement.offsetLeft - slideOffset)) /
      (imageElement as HTMLImageElement).width;
    if (xPosRelativeToImage <= 1 / 3) {
      navigation.previous();
    } else {
      navigation.next();
    }
  });
  addSwipeHandlers();

  return () => {
    for (const [target, type, listener] of listeners) {
      target.removeEventListener(type, listener);
    }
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
