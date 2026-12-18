import type { ILBOptions } from "./interfaces/ILBOptions";

import {
  addActivityIndicatorToDOM,
  removeActivityIndicatorFromDOM,
} from "./activity-indicator";
import { addArrowsToDOM, removeArrowListeners } from "./arrows";
import { setCaption } from "./caption";
import { addCloseButtonToDOM, removeCloseButtonListener } from "./close-button";
import {
  addContainerToDOM,
  darkenOverlay,
  getContainer,
  isContainerInUse,
  removeContainerFromDOM,
  transitionOutContainer,
} from "./container";
import { fullscreenEnabled, leaveFullscreen } from "./fullscreen";
import { addFullscreenButtonToDOM } from "./fullscreen-button";
import {
  pushQuitToHistory,
  pushToHistory,
  registerHistoryGallery,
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
import { TransitionDirection } from "./TransitionDirection";

export interface State {
  addImages(images: Array<HTMLAnchorElement>): void;
  close(skipHistory?: boolean): void;
  images(): Array<HTMLAnchorElement>;
  next(): void;
  open(index: number, skipHistory?: boolean): void;
  openWithImage(image: HTMLAnchorElement): void;
  previous(): void;
  set(): string | undefined;
}

export function State(
  // The lightbox options
  options: ILBOptions,
  // The value of data-imagelightbox on the images
  lightboxSet: string,
  initialImages: Array<HTMLAnchorElement>,
): State {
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
    return lightboxSet;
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
      close: (): void => {
        close();
      },
      failed: (target): void => {
        removeActivityIndicatorFromDOM();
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
        // Into the cache, where its item finds it, if the cap leaves room for it. A video is preloaded by the cache anyway.
        if (options.preloadNext && index + 1 < targetImages.length) {
          mediaCache.get(targetImages[index + 1]);
        }
        getContainer().dispatchEvent(
          new Event("ilb:loaded", { bubbles: true }),
        );
      },
      next: (): void => {
        next();
      },
      previous: (): void => {
        previous();
      },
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
      removeArrowListeners();
      removeCloseButtonListener();
      removeContainerFromDOM();
    }, options.animationSpeed);
  }

  function change(
    index: number,
    transitionDirection: TransitionDirection,
    skipHistory = false,
  ): void {
    if (currentImage === null || closing) {
      return;
    }

    if (options.history && !skipHistory) {
      pushToHistory(index, set(), images(), dispatching > 0);
    }

    if (options.activity) {
      addActivityIndicatorToDOM();
    }
    changeNavigationCurrent(index);

    items[currentImage].leave(transitionDirection);
    currentImage = index;
    items[index].enter(transitionDirection);
  }

  function previous(): void {
    if (currentImage === null || closing) {
      return;
    }

    let newIndex = currentImage - 1;
    if (currentImage === 0) {
      if (options.quitOnEnd) {
        close();
        return;
      }
      newIndex = targetImages.length - 1;
    }
    // A gallery of one item has nowhere to go
    if (newIndex === currentImage) {
      return;
    }
    change(newIndex, TransitionDirection.Left);
    // After the change, so that a listener moving the gallery on isn't overwritten by it
    dispatchNavigationEvent(newIndex, "ilb:previous");
  }

  function next(): void {
    if (currentImage === null || closing) {
      return;
    }

    let newIndex = currentImage + 1;
    if (currentImage === targetImages.length - 1) {
      if (options.quitOnEnd) {
        close();
        return;
      }
      newIndex = 0;
    }
    // A gallery of one item has nowhere to go
    if (newIndex === currentImage) {
      return;
    }
    change(newIndex, TransitionDirection.Right);
    // After the change, so that a listener moving the gallery on isn't overwritten by it
    dispatchNavigationEvent(newIndex, "ilb:next");
  }

  function open(index: number, skipHistory = false): void {
    // An invalid index would throw only after the shared container is taken
    if (isContainerInUse() || !(index >= 0 && index < targetImages.length)) {
      return;
    }
    addContainerToDOM(options.animationSpeed, options.quitOnDocClick, close);
    if (options.activity) {
      addActivityIndicatorToDOM();
    }
    addKeyboardNavigation(options, close, previous, next);
    if (options.arrows) {
      addArrowsToDOM(previous, next);
    }
    if (options.button) {
      addCloseButtonToDOM(close);
    }
    if (options.fullscreen && fullscreenEnabled) {
      addFullscreenButtonToDOM();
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
        images(),
        () => currentImage,
        change,
        options.animationSpeed,
      );
    }

    // Last, so that a listener sees the gallery open and nothing here undoes what it does
    dispatchNavigationEvent(index, "ilb:start");
  }

  function openWithImage(image: HTMLAnchorElement): void {
    const index = targetImages.indexOf(image);
    if (index < 0) {
      return;
    }
    open(index);
  }

  function addImages(newImages: Array<HTMLAnchorElement>): void {
    const allowedTypesRegex = new RegExp(`\\.(${options.allowedTypes})$`, "iu");
    const validImages = newImages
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
    mediaCache.add(validImages);
    targetImages.push(...validImages);
    items.push(
      ...validImages.map((image) =>
        Item(image, mediaCache, options, itemEvents(image)),
      ),
    );
    for (const image of validImages) {
      image.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        openWithImage(image);
      });
    }
    /*
     * The navigation is a single shared element, so it may only be touched
     * while this gallery is the open one. Otherwise it is built from scratch by
     * addNavigationToDOM when the gallery is opened.
     */
    if (options.navigation && currentImage !== null) {
      addNavigationItems(
        validImages,
        () => currentImage,
        change,
        options.animationSpeed,
      );
    }
  }

  // State initialization

  addImages(initialImages);

  if (options.history) {
    registerHistoryGallery({
      change,
      close,
      currentImage: () => currentImage,
      images,
      isClosing: () => closing,
      open,
      set,
    });
  }

  return {
    addImages,
    close,
    images,
    next,
    open,
    openWithImage,
    previous,
    set,
  };
}
