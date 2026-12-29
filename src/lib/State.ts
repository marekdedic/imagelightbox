import type { ResolvedOptions } from "./interfaces/ILBOptions";

import {
  addActivityIndicatorToDOM,
  removeActivityIndicatorFromDOM,
} from "./activity-indicator";
import { addArrowsToDOM } from "./arrows";
import { setCaption } from "./caption";
import { addCloseButtonToDOM } from "./close-button";
import {
  addContainerToDOM,
  darkenOverlay,
  finishContainerOpening,
  getContainer,
  isContainerClosing,
  isContainerInUse,
  releaseDetachedContainer,
  removeContainerFromDOM,
  transitionOutContainer,
} from "./container";
import { mediaDescription } from "./description";
import { fullscreenEnabled, leaveFullscreen } from "./fullscreen";
import { addFullscreenButtonToDOM } from "./fullscreen-button";
import {
  type HistoryGallery,
  pushQuitToHistory,
  pushToHistory,
  registerHistoryGallery,
  unregisterHistoryGallery,
  warnIfSetShared,
} from "./history";
import { Item, type ItemEvents } from "./Item";
import {
  addKeyboardNavigation,
  removeKeyboardNavigation,
} from "./keyboard-navigation";
import { MediaCache } from "./MediaCache";
import {
  addNavigationItems,
  addNavigationToDOM,
  changeNavigationCurrent,
} from "./navigation";
import {
  addStatusToDOM,
  announceLoading,
  cancelLoadingAnnouncement,
  setStatus,
} from "./status";
import { TransitionDirection } from "./TransitionDirection";

export interface State {
  addImages(images: Array<HTMLAnchorElement>): void;
  close(skipHistory?: boolean): void;
  destroy(): void;
  images(): Array<HTMLAnchorElement>;
  next(): void;
  open(index: number, skipHistory?: boolean): void;
  previous(): void;
  set(): string;
}

// How many galleries have the link, as it opens a dialog until the last of them is destroyed
const galleryCounts = new WeakMap<HTMLAnchorElement, number>();

export function State(
  // The lightbox options
  configuredOptions: ResolvedOptions,
  initialImages: Array<HTMLAnchorElement>,
): State {
  /*
   * A copy, as the animation speed is set anew on each opening, and the items
   * read it from here. It stays the same while the gallery is open, so that a
   * change of the preference can't come in between a transition and its timer.
   */
  const options: ResolvedOptions = Object.assign({}, configuredOptions);
  // The clickable images in the lightbox
  const targetImages: Array<HTMLAnchorElement> = [];

  // The preloaded videos and the most recently shown images
  const mediaCache: MediaCache = MediaCache(options.cachedImages);

  // The index of the currently open image, or null if the lightbox is closed
  let currentImage: number | null = null;

  // One for each of the targetImages, at the same index
  const items: Array<Item> = [];

  /*
   * Above zero while a listener of ilb:start, ilb:next, ilb:previous or
   * ilb:error runs. A call the listener makes redirects the change that led to
   * the event, so it replaces that change's history entry instead of adding one
   * after it.
   */
  let dispatching = 0;

  let destroyed = false;

  // By a focus listener of the page or by code that runs when the history entry is written, both before the opening sets currentImage
  let closedWhileOpening = false;

  // The pending end of the closing transition
  let closeTimer: ReturnType<typeof setTimeout> | undefined = undefined;

  // By the link they are on
  const clickListeners = new Map<HTMLAnchorElement, (e: MouseEvent) => void>();

  // Null without history
  const historyGallery: HistoryGallery | null = options.history
    ? {
        change,
        close,
        currentImage: () => currentImage,
        images,
        open,
        set,
      }
    : null;

  // !!! State initialization is at the bottom!

  function set(): string {
    // Not known until there is a link, which may only come with addImages
    return targetImages.length > 0
      ? (targetImages[0].dataset["imagelightbox"] ?? "")
      : "";
  }

  function images(): Array<HTMLAnchorElement> {
    return targetImages;
  }

  /**
   * The lightbox transitions.
   *
   * Every image has an Item for as long as the gallery exists, which does its own transitions. Changing the image makes the current item leave and the new one enter: it loads, is added to the DOM and transitions in. An item entering while it is still leaving turns back from where it is. Only the current item tells the gallery about its loading, failing and having transitioned in (itemEvents).
   */

  function dispatchRedirectable(target: HTMLElement, event: Event): void {
    // DispatchEvent reports a throwing listener instead of rethrowing, so the counter always comes back down
    dispatching++;
    target.dispatchEvent(event);
    dispatching--;
  }

  function dispatchNavigationEvent(index: number, type: string): void {
    dispatchRedirectable(
      targetImages[index],
      new Event(type, { bubbles: true }),
    );
  }

  /**
   * The index one step away, which is the same one in a gallery of one item, or null if the step quits the gallery.
   */
  function neighbour(
    index: number,
    direction: TransitionDirection.Left | TransitionDirection.Right,
  ): number | null {
    const forward = direction === TransitionDirection.Right;
    const newIndex = index + (forward ? 1 : -1);
    if (newIndex >= 0 && newIndex < targetImages.length) {
      return newIndex;
    }
    if (options.quitOnEnd) {
      return null;
    }
    return forward ? 0 : targetImages.length - 1;
  }

  function announcePosition(index: number): void {
    setStatus(
      options.labels.position(index + 1, targetImages.length),
      mediaDescription(targetImages[index]),
    );
  }

  // Into the cache, where its item finds it, if the cap leaves room for it. A video is preloaded by the cache anyway, but one that has failed is tried again here.
  function preloadAfter(index: number): void {
    const nextIndex = neighbour(index, TransitionDirection.Right);
    if (options.preloadNext && nextIndex !== null && nextIndex !== index) {
      mediaCache.get(targetImages[nextIndex]);
    }
  }

  function itemEvents(image: HTMLAnchorElement): ItemEvents {
    return {
      close,
      failed: (target): void => {
        removeActivityIndicatorFromDOM();
        // Nothing is loading any more
        setStatus("", "");
        if (options.caption) {
          // The one shown belongs to the previous image
          setCaption("", options.animationSpeed);
        }
        dispatchRedirectable(
          getContainer(),
          new CustomEvent("ilb:error", {
            bubbles: true,
            detail: { anchor: image, target },
          }),
        );
      },
      loaded: (): void => {
        if (options.caption) {
          setCaption(
            image.dataset["ilb2Caption"] ??
              image.getElementsByTagName("img").item(0)?.alt ??
              "",
            options.animationSpeed,
          );
        }
        const index = targetImages.indexOf(image);
        announcePosition(index);
        preloadAfter(index);
        getContainer().dispatchEvent(
          new Event("ilb:loaded", { bubbles: true }),
        );
      },
      next,
      previous,
      shown: removeActivityIndicatorFromDOM,
    };
  }

  // Public functions wrapping the state transition functions

  function startClosing(): void {
    // First, as it marks the container as closing, which the listeners of ilb:quit rely on
    transitionOutContainer();
    removeKeyboardNavigation();
    leaveFullscreen();
    cancelLoadingAnnouncement();
  }

  /**
   * Returns whether there is still a closing to finish. A listener may have finished it, by destroying the gallery or by opening one after replacing the body, and that may even be this gallery again.
   */
  function dispatchQuit(): boolean {
    getContainer().dispatchEvent(new Event("ilb:quit", { bubbles: true }));
    return currentImage !== null && isContainerClosing();
  }

  function finishClosing(): void {
    // Emptying the container takes the items that are still leaving out of it too
    for (const item of items) {
      item.hide();
    }
    currentImage = null;
    removeContainerFromDOM();
  }

  function close(skipHistory = false): void {
    if (currentImage === null) {
      // Has an effect only during an opening, which resets it first. A gallery destroyed before that leaves the URL alone.
      closedWhileOpening ||= !destroyed;
      return;
    }
    if (isContainerClosing()) {
      return;
    }
    startClosing();
    if (options.activity) {
      addActivityIndicatorToDOM();
    }

    if (options.history && !skipHistory) {
      pushQuitToHistory(dispatching > 0);
    }

    if (!dispatchQuit()) {
      return;
    }
    items[currentImage].leave(TransitionDirection.None);
    // A listener of ilb:quit may have opened and closed this gallery again
    clearTimeout(closeTimer);
    closeTimer = setTimeout(finishClosing, options.animationSpeed);
  }

  /**
   * Closes without a transition and leaves the URL alone, so that another gallery can be opened straight away.
   */
  function release(): void {
    if (currentImage === null) {
      // Still opening, so there is nothing to take down yet and the opening frees the container once it backs out
      close();
      return;
    }
    if (!isContainerClosing()) {
      startClosing();
      if (!dispatchQuit()) {
        return;
      }
    }
    clearTimeout(closeTimer);
    finishClosing();
  }

  /**
   * Leaves the URL alone, so that a gallery constructed in place of this one opens the same image.
   */
  function destroy(): void {
    if (destroyed) {
      return;
    }
    destroyed = true;
    if (historyGallery !== null) {
      unregisterHistoryGallery(historyGallery);
    }
    for (const [link, listener] of clickListeners) {
      link.removeEventListener("click", listener);
      const count = (galleryCounts.get(link) ?? 1) - 1;
      galleryCounts.set(link, count);
      if (count === 0) {
        link.removeAttribute("aria-haspopup");
      }
    }
    clickListeners.clear();
    // Leaves nothing to open, also for an opening that waits for the container
    targetImages.length = 0;

    if (currentImage !== null) {
      release();
    }
  }

  function isCurrent(index: number): boolean {
    return currentImage === index && !isContainerClosing();
  }

  function change(
    index: number,
    transitionDirection: TransitionDirection,
    skipHistory = false,
    navigationEvent?: "ilb:next" | "ilb:previous",
  ): void {
    if (currentImage === null || isContainerClosing()) {
      return;
    }

    if (options.history && !skipHistory) {
      const previousImage = currentImage;
      pushToHistory(index, set(), images(), dispatching > 0);
      // A navigate listener or a router wrapping pushState may have closed, destroyed or moved the gallery
      if (isContainerClosing()) {
        // The entry may have been written only after the closing cleaned the URL
        pushQuitToHistory(true);
        return;
      }
      if (currentImage !== previousImage) {
        // The entry may have been written only after that of the image moved to
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- TypeScript doesn't know that pushToHistory() may change it
        if (currentImage !== null) {
          pushToHistory(currentImage, set(), images(), true);
        }
        return;
      }
    }

    if (options.activity) {
      addActivityIndicatorToDOM();
      announceLoading(options.labels.loading);
    }
    changeNavigationCurrent(index);

    items[currentImage].leave(transitionDirection);
    currentImage = index;
    if (navigationEvent !== undefined) {
      // Before entering, as an item that turns back while leaving reports that it is loaded straight away
      dispatchNavigationEvent(index, navigationEvent);
      // A listener may have moved the gallery on or closed it
      if (!isCurrent(index)) {
        return;
      }
    }
    items[index].enter(transitionDirection);
  }

  function step(
    direction: TransitionDirection.Left | TransitionDirection.Right,
  ): void {
    if (currentImage === null || isContainerClosing()) {
      return;
    }

    const newIndex = neighbour(currentImage, direction);
    if (newIndex === null) {
      close();
      return;
    }
    // A gallery of one item has nowhere to go
    if (newIndex === currentImage) {
      return;
    }
    change(
      newIndex,
      direction,
      false,
      direction === TransitionDirection.Right ? "ilb:next" : "ilb:previous",
    );
  }

  function previous(): void {
    step(TransitionDirection.Left);
  }

  function next(): void {
    step(TransitionDirection.Right);
  }

  function open(index: number, skipHistory = false): void {
    // First, as a listener of ilb:quit may open or destroy a gallery
    releaseDetachedContainer();
    // An invalid index, also of an image not in the gallery, would throw only after the shared container is taken
    if (isContainerInUse() || !(index >= 0 && index < targetImages.length)) {
      return;
    }
    options.animationSpeed = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches
      ? 0
      : configuredOptions.animationSpeed;
    closedWhileOpening = false;
    addContainerToDOM(
      options.animationSpeed,
      options.quitOnDocClick,
      close,
      release,
      options.labels.dialog,
    );
    let inURL = skipHistory;
    // A focus listener of the page may have abandoned the opening while the dialog was being shown
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- TypeScript doesn't know that addContainerToDOM() may change it
    if (options.history && !skipHistory && !destroyed && !closedWhileOpening) {
      pushToHistory(index, set(), images());
      inURL = true;
    }
    // By a focus listener, or by a navigate listener or a router wrapping pushState
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- As above
    if (destroyed || closedWhileOpening) {
      transitionOutContainer();
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- As above
      if (closedWhileOpening && options.history && inURL) {
        pushQuitToHistory(true);
      }
      removeContainerFromDOM();
      return;
    }
    finishContainerOpening();
    addStatusToDOM();
    if (options.activity) {
      addActivityIndicatorToDOM();
      announceLoading(options.labels.loading);
    }
    addKeyboardNavigation(options, close, previous, next);
    // In the order of the tab sequence
    if (options.button) {
      addCloseButtonToDOM(close, options.labels.close);
    }
    if (options.arrows) {
      addArrowsToDOM(
        previous,
        next,
        options.labels.previous,
        options.labels.next,
      );
    }
    if (options.fullscreen && fullscreenEnabled) {
      addFullscreenButtonToDOM(options.labels.fullscreen);
    }
    if (options.overlay) {
      darkenOverlay();
    }

    currentImage = index;
    items[index].enter(TransitionDirection.None);

    // Navigation needs to know current image, so it needs to be added after it is set
    if (options.navigation) {
      addNavigationToDOM(
        targetImages.length,
        () => currentImage,
        change,
        options.animationSpeed,
        (imageNumber) => options.labels.navigation(imageNumber),
        options.labels.navigationGroup,
      );
    }

    // Last, so that a listener sees the gallery open and nothing here undoes what it does
    dispatchNavigationEvent(index, "ilb:start");
  }

  function addImages(newImages: Array<HTMLAnchorElement>): void {
    if (destroyed) {
      return;
    }
    const allowedTypesRegex = new RegExp(`\\.(${options.allowedTypes})$`, "iu");
    const validImages = Array.from(new Set(newImages))
      .filter((x) => !targetImages.includes(x))
      .filter(
        (element): boolean =>
          element.tagName.toLowerCase() === "a" &&
          ((options.allowedTypes === ""
            ? element.href !== ""
            : allowedTypesRegex.test(element.pathname)) ||
            element.dataset["ilb2Srcset"] !== undefined ||
            element.dataset["ilb2Video"] !== undefined),
      );
    const previousCount = targetImages.length;
    mediaCache.add(validImages);
    targetImages.push(...validImages);
    items.push(
      ...validImages.map((image) =>
        Item(image, mediaCache, options, itemEvents(image)),
      ),
    );
    for (const image of validImages) {
      image.setAttribute("aria-haspopup", "dialog");
      galleryCounts.set(image, (galleryCounts.get(image) ?? 0) + 1);
      const listener = (e: MouseEvent): void => {
        if (
          image.hasAttribute("href") &&
          (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)
        ) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        open(targetImages.indexOf(image));
      };
      image.addEventListener("click", listener);
      clickListeners.set(image, listener);
    }
    if (options.history && previousCount === 0 && targetImages.length > 0) {
      warnIfSetShared(set());
    }
    /*
     * The navigation is a single shared element, so it may only be touched
     * while this gallery is the open one. Otherwise it is built from scratch by
     * addNavigationToDOM when the gallery is opened.
     */
    if (options.navigation && currentImage !== null) {
      addNavigationItems(validImages.length);
    }
    // One that is still loading is announced, and the next one preloaded, once it has loaded
    if (
      validImages.length > 0 &&
      currentImage !== null &&
      !isContainerClosing() &&
      items[currentImage].isLoaded()
    ) {
      announcePosition(currentImage);
      // Otherwise the next image is the same as before, and one that has failed would be tried again
      if (currentImage === previousCount - 1) {
        preloadAfter(currentImage);
      }
    }
  }

  // State initialization

  // Before adding the images, which checks the set name against the registered galleries
  if (historyGallery !== null) {
    registerHistoryGallery(historyGallery);
  }

  addImages(initialImages);

  return {
    addImages,
    close,
    destroy,
    images,
    next,
    open,
    previous,
    set,
  };
}
