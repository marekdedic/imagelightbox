import type { ResolvedOptions } from "./interfaces/ILBOptions";

import {
  finishContainerOpening,
  getContainer,
  isContainerClosing,
  isContainerInUse,
  openContainer,
  releaseContainer,
  releaseDetachedContainer,
  transitionOutContainer,
} from "./container";
import { Decorations } from "./decorations";
import {
  type HistoryGallery,
  type HistoryOptions,
  openHistory,
  pushChangeToHistory,
  registerHistoryGallery,
  unregisterHistoryGallery,
  warnIfSetShared,
} from "./history";
import { pushQuitToHistory, pushToHistory } from "./history-entry";
import { Item, type ItemEvents } from "./Item";
import { claimLink, isMediaLink, releaseLink } from "./link";
import { MediaCache } from "./MediaCache";
import { TransitionDirection } from "./TransitionDirection";

export interface State {
  addImages(images: Array<HTMLAnchorElement>): void;
  close(options?: HistoryOptions): void;
  destroy(): void;
  images(): Array<HTMLAnchorElement>;
  next(): void;
  open(index: number, options?: HistoryOptions): void;
  openHistory(): void;
  previous(): void;
}

interface ChangeOptions extends HistoryOptions {
  // Dispatched on the link of the new image
  navigationEvent?: "ilb:next" | "ilb:previous";
}

/**
 * Every image has an Item for as long as the gallery exists, which does its own
 * transitions. Changing the image makes the current item leave and the new one
 * enter: it loads, is added to the DOM and transitions in. An item entering
 * while it is still leaving turns back from where it is. Only the current item
 * tells the gallery about its loading, failing and having transitioned in
 * (itemEvents).
 */
export function State(
  configuredOptions: ResolvedOptions,
  initialImages: Array<HTMLAnchorElement>,
): State {
  /*
   * A copy, as the animation speed is set anew on each opening, and the items
   * and the decorations read it from here. It stays the same while the gallery
   * is open, so that a change of the preference can't come in between a
   * transition and its timer.
   */
  const options: ResolvedOptions = Object.assign({}, configuredOptions);
  const targetImages: Array<HTMLAnchorElement> = [];

  // The preloaded videos and the most recently shown images
  const mediaCache: MediaCache = MediaCache(options.cachedImages);

  const decorations = Decorations(options, targetImages, {
    close,
    goTo,
    next,
    previous,
  });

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

  /*
   * By a focus listener of the page or by code that runs when the history entry
   * is written, both before the opening sets currentImage
   */
  let closedWhileOpening = false;

  // The pending end of the closing transition
  let closeTimer: ReturnType<typeof setTimeout> | undefined = undefined;

  const gallery: HistoryGallery = {
    activeImage,
    close,
    goTo,
    images,
    open,
    set,
  };

  function set(): string {
    // Not known until there is a link, which may only come with addImages
    return targetImages.length > 0
      ? (targetImages[0].dataset["imagelightbox"] ?? "")
      : "";
  }

  /**
   * The current image, unless the gallery is already closing.
   */
  function activeImage(): number | null {
    return isContainerClosing() ? null : currentImage;
  }

  function images(): Array<HTMLAnchorElement> {
    return targetImages;
  }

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
    direction: TransitionDirection.Next | TransitionDirection.Previous,
  ): number | null {
    const forward = direction === TransitionDirection.Next;
    const newIndex = index + (forward ? 1 : -1);
    if (newIndex >= 0 && newIndex < targetImages.length) {
      return newIndex;
    }
    if (options.quitOnEnd) {
      return null;
    }
    return forward ? 0 : targetImages.length - 1;
  }

  /*
   * Into the cache, where its item finds it, if the cap leaves room for it. The
   * cache preloads a video anyway, but one that has failed is tried again here.
   */
  function preloadAfter(index: number): void {
    const nextIndex = neighbour(index, TransitionDirection.Next);
    if (options.preloadNext && nextIndex !== null && nextIndex !== index) {
      mediaCache.get(targetImages[nextIndex]);
    }
  }

  function itemEvents(image: HTMLAnchorElement): ItemEvents {
    return {
      close,
      failed: (target): void => {
        decorations.failed();
        dispatchRedirectable(
          getContainer(),
          new CustomEvent("ilb:error", {
            bubbles: true,
            detail: { anchor: image, target },
          }),
        );
      },
      loaded: (): void => {
        const index = targetImages.indexOf(image);
        decorations.loaded(index);
        preloadAfter(index);
        getContainer().dispatchEvent(
          new Event("ilb:loaded", { bubbles: true }),
        );
      },
      next,
      previous,
      shown: (): void => {
        decorations.shown();
      },
    };
  }

  function startClosing(): void {
    // First, as it marks the container as closing, which the listeners of ilb:quit rely on
    transitionOutContainer();
    decorations.closing();
  }

  /**
   * Returns whether there is still a closing to finish. A listener may have
   * finished it, by destroying the gallery or by opening one after replacing
   * the body, possibly this one again.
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
    releaseContainer();
  }

  function close({ skipHistory = false }: HistoryOptions = {}): void {
    if (currentImage === null) {
      // Has an effect only during an opening, which resets it first. A gallery destroyed before that leaves the URL alone.
      closedWhileOpening ||= !destroyed;
      return;
    }
    if (isContainerClosing()) {
      return;
    }
    startClosing();
    if (options.history && !skipHistory) {
      pushQuitToHistory({ replace: dispatching > 0 });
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
    if (options.history) {
      unregisterHistoryGallery(gallery);
    }
    for (const link of targetImages) {
      link.removeEventListener("click", onLinkClick);
      releaseLink(link);
    }
    // Leaves nothing to open, also for an opening that waits for the container
    targetImages.length = 0;

    if (currentImage !== null) {
      release();
    }
  }

  function change(
    index: number,
    transitionDirection: TransitionDirection,
    { navigationEvent, skipHistory = false }: ChangeOptions = {},
  ): void {
    const previousImage = activeImage();
    if (previousImage === null) {
      return;
    }

    if (
      options.history &&
      !skipHistory &&
      !pushChangeToHistory(gallery, index, { replace: dispatching > 0 })
    ) {
      return;
    }

    decorations.changed(index);

    items[previousImage].leave(transitionDirection);
    currentImage = index;
    if (navigationEvent !== undefined) {
      // Before entering, as an item that turns back while leaving reports that it is loaded straight away
      dispatchNavigationEvent(index, navigationEvent);
      // A listener may have moved the gallery on or closed it
      if (activeImage() !== index) {
        return;
      }
    }
    items[index].enter(transitionDirection);
  }

  function goTo(index: number, historyOptions: HistoryOptions = {}): void {
    const current = activeImage();
    if (current === null || index === current) {
      return;
    }
    change(
      index,
      index > current ? TransitionDirection.Next : TransitionDirection.Previous,
      historyOptions,
    );
  }

  function step(
    direction: TransitionDirection.Next | TransitionDirection.Previous,
  ): void {
    const index = activeImage();
    if (index === null) {
      return;
    }

    const newIndex = neighbour(index, direction);
    if (newIndex === null) {
      close();
      return;
    }
    // A gallery of one item has nowhere to go
    if (newIndex === index) {
      return;
    }
    change(newIndex, direction, {
      navigationEvent:
        direction === TransitionDirection.Next ? "ilb:next" : "ilb:previous",
    });
  }

  function previous(): void {
    step(TransitionDirection.Previous);
  }

  function next(): void {
    step(TransitionDirection.Next);
  }

  function isOpeningAbandoned(): boolean {
    return destroyed || closedWhileOpening;
  }

  /**
   * Frees the container of a gallery closed or destroyed while it was being
   * opened. Only closing it cleans the URL, as destroying it leaves the URL
   * alone.
   */
  function abandonOpening(inURL: boolean): void {
    transitionOutContainer();
    if (closedWhileOpening && options.history && inURL) {
      pushQuitToHistory({ replace: true });
    }
    releaseContainer();
  }

  function open(
    index: number,
    { skipHistory = false }: HistoryOptions = {},
  ): void {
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
    openContainer({
      animationSpeed: options.animationSpeed,
      close,
      label: options.labels.dialog,
      quitOnDocClick: options.quitOnDocClick,
      release,
    });
    let inURL = skipHistory;
    // A focus listener of the page may have abandoned the opening while the dialog was being shown
    if (options.history && !skipHistory && !isOpeningAbandoned()) {
      pushToHistory(gallery, index);
      inURL = true;
    }
    // By a focus listener, or by a navigate listener or a router wrapping pushState
    if (isOpeningAbandoned()) {
      abandonOpening(inURL);
      return;
    }
    finishContainerOpening();
    currentImage = index;
    items[index].enter(TransitionDirection.None);
    // After the image is set, as a label of the page may throw, and the lightbox then has to be possible to close
    decorations.opened(index);

    // Last, so that a listener sees the gallery open and nothing here undoes what it does
    dispatchNavigationEvent(index, "ilb:start");
  }

  function onLinkClick(this: HTMLAnchorElement, e: MouseEvent): void {
    if (
      this.hasAttribute("href") &&
      (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)
    ) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    open(targetImages.indexOf(this));
  }

  function addImages(newImages: Array<HTMLAnchorElement>): void {
    if (destroyed) {
      return;
    }
    const validImages = Array.from(new Set(newImages))
      .filter((x) => !targetImages.includes(x))
      .filter((x) => isMediaLink(x, options.allowedTypes));
    const previousCount = targetImages.length;
    mediaCache.add(validImages);
    targetImages.push(...validImages);
    items.push(
      ...validImages.map((image) =>
        Item(image, mediaCache, options, itemEvents(image)),
      ),
    );
    for (const image of validImages) {
      claimLink(image);
      image.addEventListener("click", onLinkClick);
    }
    if (options.history && previousCount === 0 && targetImages.length > 0) {
      warnIfSetShared(set());
    }
    /*
     * The decorations are shared, so they may only be touched while this
     * gallery is the open one. Otherwise they are built from scratch when the
     * gallery is opened.
     */
    if (currentImage !== null) {
      decorations.imagesAdded(validImages.length);
    }
    const index = activeImage();
    // One that is still loading is announced, and the next one preloaded, once it has loaded
    if (validImages.length > 0 && index !== null && items[index].isLoaded()) {
      decorations.announcePosition(index);
      // Otherwise the next image is the same as before, and one that has failed would be tried again
      if (index === previousCount - 1) {
        preloadAfter(index);
      }
    }
  }

  // Before adding the images, which checks the set name against the registered galleries
  if (options.history) {
    registerHistoryGallery(gallery);
  }

  addImages(initialImages);

  return {
    addImages,
    close,
    destroy,
    images,
    next,
    open,
    openHistory: (): void => {
      openHistory(gallery);
    },
    previous,
  };
}
