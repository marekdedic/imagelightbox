import type { ILBOptions } from "./interfaces/ILBOptions";
import type { Media } from "./interfaces/Media";
import type { MediaCache } from "./MediaCache";
import type { TransitionDirection } from "./TransitionDirection";

import { getContainer } from "./container";
import "./Item.css";
import { attachGestures, type Navigation } from "./gestures";
import { animateTo, placeAt } from "./transition";
import "./zoom";

/**
 * Only the current item of a gallery is loading, entering or shown. Every other one is hidden or leaving.
 */
export const enum ItemPhase {
  Hidden = 0,
  Loading = 1,
  Entering = 2,
  Shown = 3,
  Leaving = 4,
}

export interface Item {
  enter(direction: TransitionDirection): void;
  /**
   * Straight to hidden, wherever it is: for when the container is emptied.
   */
  hide(): void;
  /**
   * Whether it has reported that it is loaded, and hasn't started to leave since.
   */
  isLoaded(): boolean;
  leave(direction: TransitionDirection): void;
}

/**
 * What an item tells its gallery. Only the current item does, so none of them needs to check that it is.
 */
export interface ItemEvents extends Navigation {
  // Before ilb:error, as a listener may move the lightbox on, and what this takes down then belongs to the next item
  failed(target: HTMLImageElement | HTMLVideoElement): void;
  // Each time it starts to enter, also when it turns back while leaving
  loaded(): void;
  shown(): void;
}

/**
 * One link of a gallery, for as long as the gallery exists. It holds its media only while it isn't hidden, and leaves keeping it any longer to the cache.
 */
export function Item(
  link: HTMLAnchorElement,
  mediaCache: MediaCache,
  options: ILBOptions,
  events: ItemEvents,
): Item {
  let phase = ItemPhase.Hidden;
  let media: Media | undefined = undefined;
  // The only pending timer: of entering or of leaving
  let timer: ReturnType<typeof setTimeout> | undefined = undefined;
  // Swipes are taken from when it has transitioned in, and stay possible while it leaves
  let swipeArmed = false;
  let cancelLoading: (() => void) | undefined = undefined;
  let detachGestures: (() => void) | undefined = undefined;
  // Counts the loads started, so that the result of an earlier one, already on its way, is told apart
  let loads = 0;
  // Counts the times it started to leave, so that a swipe can tell whether it did since the swipe began
  let departures = 0;
  const containerElement = document.createElement("div");
  containerElement.classList.add("ilb-image-container");

  function setTimer(callback: () => void): void {
    clearTimeout(timer);
    timer = setTimeout(callback, options.animationSpeed);
  }

  function transitionIn(element: HTMLElement): void {
    phase = ItemPhase.Entering;
    swipeArmed = false;
    element.classList.remove("ilb-leaving");
    animateTo(element, 0, 1, options.animationSpeed);
    setTimer(() => {
      phase = ItemPhase.Shown;
      swipeArmed = true;
      media?.shown();
      events.shown();
    });
    // Last, as a listener may already move the lightbox on
    events.loaded();
  }

  function show(shown: Media, direction: TransitionDirection): void {
    const element = shown.element();
    const maxSize = `${Math.abs(100 - options.gutter).toString()}%`;
    element.style.maxHeight = maxSize;
    element.style.maxWidth = maxSize;
    containerElement.appendChild(element);
    getContainer().appendChild(containerElement);
    placeAt(element, -100 * direction, 0);
    detachGestures = attachGestures(shown, options, events, {
      departures: () => departures,
      leaving: () => phase === ItemPhase.Leaving,
      swipeArmed: () => swipeArmed,
    });
    transitionIn(element);
  }

  function load(direction: TransitionDirection): void {
    const loading = mediaCache.get(link);
    const attempt = ++loads;
    media = loading;
    phase = ItemPhase.Loading;
    // Set straight away, so that a failure overtaken by a load before it is handled isn't reported
    let hasLoaded = false;
    /*
     * Deferred, so that the gallery has made this item its current one before it hears back, even from media that has already settled.
     */
    cancelLoading = loading.onSettled((loaded) => {
      if (loaded) {
        hasLoaded = true;
      }
      setTimeout(() => {
        if (phase !== ItemPhase.Loading || attempt !== loads) {
          return;
        }
        if (loaded) {
          show(loading, direction);
        } else if (!hasLoaded) {
          events.failed(loading.element());
        }
      }, 0);
    });
  }

  function enter(direction: TransitionDirection): void {
    if (phase === ItemPhase.Leaving && media !== undefined) {
      transitionIn(media.element());
    } else if (phase === ItemPhase.Hidden) {
      load(direction);
    }
  }

  function isLoaded(): boolean {
    return phase === ItemPhase.Entering || phase === ItemPhase.Shown;
  }

  function hide(): void {
    clearTimeout(timer);
    cancelLoading?.();
    cancelLoading = undefined;
    detachGestures?.();
    detachGestures = undefined;
    // Out of the container too, which the next media, if the cache has dropped this one, would otherwise share with it
    media?.element().classList.remove("ilb-leaving");
    media?.element().remove();
    containerElement.remove();
    media = undefined;
    swipeArmed = false;
    phase = ItemPhase.Hidden;
  }

  function leave(direction: TransitionDirection): void {
    if (phase === ItemPhase.Loading) {
      hide();
      return;
    }
    if (!isLoaded() || media === undefined) {
      return;
    }
    phase = ItemPhase.Leaving;
    departures++;
    const element = media.element();
    // Below the item coming in, whose container may be the older one when it turns back while leaving
    element.classList.add("ilb-leaving");
    // From where a drag left it
    const left = parseInt(element.style.left, 10) || 0;
    animateTo(element, left + 100 * direction, 0, options.animationSpeed);
    setTimer(hide);
  }

  return {
    enter,
    hide,
    isLoaded,
    leave,
  };
}
