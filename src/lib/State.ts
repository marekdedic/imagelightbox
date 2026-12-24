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
  getContainer,
  isContainerInUse,
  removeContainerFromDOM,
  transitionOutContainer,
} from "./container";
import { mediaDescription } from "./description";
import { fullscreenEnabled, leaveFullscreen } from "./fullscreen";
import { addFullscreenButtonToDOM } from "./fullscreen-button";
import {
  pushQuitToHistory,
  pushToHistory,
  registerHistoryGallery,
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
  images(): Array<HTMLAnchorElement>;
  next(): void;
  open(index: number, skipHistory?: boolean): void;
  previous(): void;
  set(): string;
}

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

  // Closing again or changing the image during the transition would affect the next gallery opened right after it
  let closing = false;

  /*
   * Above zero while a listener of ilb:start, ilb:next or ilb:previous runs. A
   * call the listener makes redirects the change that fired the event, so it
   * replaces that change's history entry instead of adding one after it.
   */
  let dispatching = 0;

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

  function dispatchNavigationEvent(index: number, type: string): void {
    // DispatchEvent reports a throwing listener instead of rethrowing, so the counter always comes back down
    dispatching++;
    targetImages[index].dispatchEvent(new Event(type, { bubbles: true }));
    dispatching--;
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
        getContainer().dispatchEvent(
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
        setStatus(
          options.labels.position(index + 1, targetImages.length),
          mediaDescription(image),
        );
        // Into the cache, where its item finds it, if the cap leaves room for it. A video is preloaded by the cache anyway, but one that has failed is tried again here.
        if (options.preloadNext && index + 1 < targetImages.length) {
          mediaCache.get(targetImages[index + 1]);
        }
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

  function close(skipHistory = false): void {
    if (currentImage === null || closing) {
      return;
    }
    closing = true;
    if (options.activity) {
      addActivityIndicatorToDOM();
    }

    removeKeyboardNavigation();
    leaveFullscreen();
    cancelLoadingAnnouncement();

    if (options.history && !skipHistory) {
      pushQuitToHistory(dispatching > 0);
    }

    getContainer().dispatchEvent(new Event("ilb:quit", { bubbles: true }));

    transitionOutContainer();
    items[currentImage].leave(TransitionDirection.None);
    setTimeout(() => {
      // Emptying the container takes the items that are still leaving out of it too
      for (const item of items) {
        item.hide();
      }
      currentImage = null;
      closing = false;
      removeContainerFromDOM();
    }, options.animationSpeed);
  }

  function isClosing(): boolean {
    return closing;
  }

  function isCurrent(index: number): boolean {
    return currentImage === index && !closing;
  }

  function change(
    index: number,
    transitionDirection: TransitionDirection,
    skipHistory = false,
    navigationEvent?: "ilb:next" | "ilb:previous",
  ): void {
    if (currentImage === null || closing) {
      return;
    }

    if (options.history && !skipHistory) {
      pushToHistory(index, set(), images(), dispatching > 0);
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
    if (currentImage === null || closing) {
      return;
    }

    const forward = direction === TransitionDirection.Right;
    let newIndex = currentImage + (forward ? 1 : -1);
    if (newIndex < 0 || newIndex >= targetImages.length) {
      if (options.quitOnEnd) {
        close();
        return;
      }
      newIndex = forward ? 0 : targetImages.length - 1;
    }
    // A gallery of one item has nowhere to go
    if (newIndex === currentImage) {
      return;
    }
    change(newIndex, direction, false, forward ? "ilb:next" : "ilb:previous");
  }

  function previous(): void {
    step(TransitionDirection.Left);
  }

  function next(): void {
    step(TransitionDirection.Right);
  }

  function open(index: number, skipHistory = false): void {
    // An invalid index, also of an image not in the gallery, would throw only after the shared container is taken
    if (isContainerInUse() || !(index >= 0 && index < targetImages.length)) {
      return;
    }
    options.animationSpeed = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches
      ? 0
      : configuredOptions.animationSpeed;
    addContainerToDOM(
      options.animationSpeed,
      options.quitOnDocClick,
      close,
      isClosing,
      options.labels.dialog,
    );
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

    if (options.history && !skipHistory) {
      pushToHistory(index, set(), images());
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
    const allowedTypesRegex = new RegExp(`\\.(${options.allowedTypes})$`, "iu");
    const validImages = Array.from(new Set(newImages))
      .filter((x) => !targetImages.includes(x))
      .filter(
        (element): boolean =>
          element.tagName.toLowerCase() === "a" &&
          ((options.allowedTypes === ""
            ? element.href !== ""
            : allowedTypesRegex.test(element.href)) ||
            element.dataset["ilb2Srcset"] !== undefined ||
            element.dataset["ilb2Video"] !== undefined),
      );
    const wasEmpty = targetImages.length === 0;
    mediaCache.add(validImages);
    targetImages.push(...validImages);
    items.push(
      ...validImages.map((image) =>
        Item(image, mediaCache, options, itemEvents(image)),
      ),
    );
    for (const image of validImages) {
      image.setAttribute("aria-haspopup", "dialog");
      image.addEventListener("click", (e) => {
        if (
          image.hasAttribute("href") &&
          (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)
        ) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        open(targetImages.indexOf(image));
      });
    }
    if (options.history && wasEmpty && targetImages.length > 0) {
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
  }

  // State initialization

  // Before adding the images, which checks the set name against the registered galleries
  if (options.history) {
    registerHistoryGallery({
      change,
      close,
      currentImage: () => currentImage,
      images,
      isClosing,
      open,
      set,
    });
  }

  addImages(initialImages);

  return {
    addImages,
    close,
    images,
    next,
    open,
    previous,
    set,
  };
}
