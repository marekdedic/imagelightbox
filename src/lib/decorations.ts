import type { ResolvedOptions } from "./interfaces/ILBOptions";
import type { Navigation } from "./interfaces/Navigation";

import {
  addActivityIndicatorToDOM,
  removeActivityIndicatorFromDOM,
} from "./activity-indicator";
import { addArrowsToDOM } from "./arrows";
import { setCaption } from "./caption";
import { addCloseButtonToDOM } from "./close-button";
import { darkenOverlay } from "./container";
import { captionText, mediaDescription } from "./description";
import { fullscreenEnabled, leaveFullscreen } from "./fullscreen";
import { addFullscreenButtonToDOM } from "./fullscreen-button";
import {
  addKeyboardNavigation,
  removeKeyboardNavigation,
} from "./keyboard-navigation";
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

/**
 * Everything in the lightbox except for the images, as the options of a gallery
 * have it. The elements are shared by all galleries, so a gallery may call this
 * only while it is the open one.
 */
export interface Decorations {
  announcePosition(index: number): void;
  // To an image that is yet to load
  changed(index: number): void;
  closing(): void;
  failed(): void;
  imagesAdded(count: number): void;
  loaded(index: number): void;
  opened(index: number): void;
  // Once the image has transitioned in
  shown(): void;
}

interface Controls extends Navigation {
  goTo(index: number): void;
}

export function Decorations(
  options: ResolvedOptions,
  // The array of the gallery itself, which changes along with it
  images: ReadonlyArray<HTMLAnchorElement>,
  controls: Controls,
): Decorations {
  function announcePosition(index: number): void {
    setStatus(
      options.labels.position(index + 1, images.length),
      mediaDescription(images[index]),
    );
  }

  function indicateLoading(): void {
    if (options.activity) {
      addActivityIndicatorToDOM();
      announceLoading(options.labels.loading);
    }
  }

  // In the order of the tab sequence
  function addButtons(): void {
    if (options.button) {
      addCloseButtonToDOM(() => {
        controls.close();
      }, options.labels.close);
    }
    if (options.arrows) {
      addArrowsToDOM(controls, options.labels);
    }
    if (options.fullscreen && fullscreenEnabled) {
      addFullscreenButtonToDOM(options.labels.fullscreen);
    }
  }

  function opened(index: number): void {
    addStatusToDOM();
    indicateLoading();
    addKeyboardNavigation(options, controls);
    addButtons();
    if (options.overlay) {
      darkenOverlay();
    }
    if (options.navigation) {
      addNavigationToDOM(images.length, index, {
        goTo: (newIndex) => {
          controls.goTo(newIndex);
        },
        groupLabel: options.labels.navigationGroup,
        label: (imageNumber) => options.labels.navigation(imageNumber),
      });
    }
  }

  function changed(index: number): void {
    indicateLoading();
    if (options.navigation) {
      changeNavigationCurrent(index);
    }
  }

  function loaded(index: number): void {
    if (options.caption) {
      setCaption(captionText(images[index]), options.animationSpeed);
    }
    announcePosition(index);
  }

  function failed(): void {
    removeActivityIndicatorFromDOM();
    // Nothing is loading any more
    setStatus("", "");
    if (options.caption) {
      // The one shown belongs to the previous image
      setCaption("", options.animationSpeed);
    }
  }

  function imagesAdded(count: number): void {
    if (options.navigation) {
      addNavigationItems(count);
    }
  }

  function closing(): void {
    removeKeyboardNavigation();
    leaveFullscreen();
    cancelLoadingAnnouncement();
  }

  return {
    announcePosition,
    changed,
    closing,
    failed,
    imagesAdded,
    loaded,
    opened,
    shown: removeActivityIndicatorFromDOM,
  };
}
