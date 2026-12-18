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
import { ImageView } from "./ImageView";
import {
  addKeyboardNavigation,
  removeKeyboardNavigation,
} from "./keyboard-navigation";
import {
  addNavigationItems,
  addNavigationToDOM,
  changeNavigationCurrent,
} from "./navigation";
import { TransitionDirection } from "./TransitionDirection";
import { VideoCache } from "./VideoCache";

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

  // Cached preloaded videos
  const videoCache: VideoCache = VideoCache();

  // The index of the currently open image, or null if the lightbox is closed
  let currentImage: number | null = null;

  // The currently displayed image view
  let currentImageView: ImageView | null = null;

  // The views still transitioning out that were shown, by their link, so that a view of the same link can take one over
  const outgoingViews = new Map<HTMLAnchorElement, ImageView>();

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
   * The lightbox transition functions.
   *
   * The most important part of the State is managing the transition lifecycle. When transitioning between images, the lifecycle takes the following steps:
   *
   * For transitioning out an old image:
   *
   * 1. Dispose of the old image view, so that a late load or error of it no longer affects the lightbox
   * 2. Start visually transitioning the old image out (slide + fade out)
   * 3. When the image is visually gone, actually remove it from the DOM
   *
   * For transitioning in a new image:
   *
   * 1. Start loading the new image in the background (startLoadingNewImage)
   * 2. When the new image is loaded, add it to the DOM, but keep it invisible (addNewImage)
   * 3. After adding the image to the DOM, transition it into place - slide + fade in (transitionInNewImage)
   *
   * A new image whose link is still transitioning out takes that old image view over in step 2: the old view is removed at once, and its element transitions back into place from where it was.
   */

  function dispatchNavigationEvent(index: number, type: string): void {
    // DispatchEvent reports a throwing listener instead of rethrowing, so the counter always comes back down
    dispatching++;
    targetImages[index].dispatchEvent(new Event(type, { bubbles: true }));
    dispatching--;
  }

  function removeOldImage(
    transitionDirection: TransitionDirection,
    callback?: () => void,
  ): void {
    if (currentImage === null || currentImageView === null) {
      return;
    }
    const oldImage = targetImages[currentImage];
    const oldImageView = currentImageView;
    oldImageView.dispose();
    // One that was never shown can't be taken over, and mustn't hide an older view of the same link that can
    if (oldImageView.isShown()) {
      outgoingViews.set(oldImage, oldImageView);
    }
    oldImageView.transitionOut(transitionDirection, () => {
      if (outgoingViews.get(oldImage) === oldImageView) {
        outgoingViews.delete(oldImage);
      }
      oldImageView.removeFromDOM();
      callback?.();
    });
  }

  function transitionInNewImage(): void {
    currentImageView?.transitionIn(removeActivityIndicatorFromDOM);
  }

  function addNewImage(transitionDirection: TransitionDirection): void {
    currentImageView?.addToDOM(transitionDirection, () => {
      if (currentImage === null) {
        return;
      }
      const image = targetImages[currentImage];
      if (options.caption) {
        setCaption(
          image.dataset["ilb2Caption"] ??
            image.getElementsByTagName("img").item(0)?.alt ??
            "",
          options.animationSpeed,
        );
      }
      transitionInNewImage();
      // A video is preloaded by the cache, and its href isn't an image
      if (
        options.preloadNext &&
        currentImage + 1 < targetImages.length &&
        videoCache.get(targetImages[currentImage + 1]) === undefined
      ) {
        const nextImage = targetImages[currentImage + 1];
        const nextImageElement = document.createElement("img");
        nextImageElement.setAttribute(
          "src",
          nextImage.getAttribute("href") ?? "",
        );
        nextImageElement.setAttribute(
          "srcset",
          nextImage.dataset["ilb2Srcset"] ?? "",
        );
        nextImageElement.setAttribute(
          "sizes",
          nextImage.dataset["ilb2Sizes"] ?? "",
        );
      }
      getContainer().dispatchEvent(new Event("ilb:loaded", { bubbles: true }));
    });
  }

  function startLoadingNewImage(
    newIndex: number,
    transitionDirection: TransitionDirection,
  ): void {
    const newImageView = ImageView(
      targetImages[newIndex],
      options,
      videoCache,
      previous,
      next,
      close,
      outgoingViews.get(targetImages[newIndex]),
    );
    currentImage = newIndex;
    currentImageView = newImageView;
    newImageView.startLoading(
      () => {
        addNewImage(transitionDirection);
      },
      () => {
        removeActivityIndicatorFromDOM();
      },
    );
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
    removeOldImage(TransitionDirection.None, () => {
      currentImage = null;
      currentImageView = null;
      closing = false;
      removeArrowListeners();
      removeCloseButtonListener();
      removeContainerFromDOM();
    });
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

    removeOldImage(transitionDirection);
    startLoadingNewImage(index, transitionDirection);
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

    startLoadingNewImage(index, TransitionDirection.None);

    // Navigation needs to know current image, so it needs to be added after startLoadingNewImage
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
    videoCache.add(validImages);
    targetImages.push(...validImages);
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
