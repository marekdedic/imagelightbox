import type { ILBOptions } from "./interfaces/ILBOptions";

let keyHandler: ((e: KeyboardEvent) => void) | null = null;

/*
 * Browsers keep an escape keydown from the page when they use it themselves,
 * e.g. to leave fullscreen. WebKit still delivers the keyup, so the lightbox
 * only closes on a keyup whose keydown it saw. Both are tracked capturing on
 * the window from import on, so that only page listeners added before that
 * can hide them, while closing is left to the bubbling keyup, so that the page
 * can still keep escape for itself.
 */
let escapePressed = false;
// Whether the keyup being dispatched completes a press
let escapeReleased = false;

window.addEventListener(
  "keydown",
  (e): void => {
    // A held key may repeat to the page after the browser took the first keydown
    if (e.key === "Escape" && !e.repeat) {
      escapePressed = true;
    }
  },
  true,
);

window.addEventListener(
  "keyup",
  (e): void => {
    if (e.key === "Escape") {
      escapeReleased = escapePressed;
      escapePressed = false;
    }
  },
  true,
);

// The keyup of a key released in another window never comes
window.addEventListener("blur", (): void => {
  escapePressed = false;
});

export function addKeyboardNavigation(
  options: ILBOptions,
  closeLightbox: () => void,
  previousImage: () => void,
  nextImage: () => void,
): void {
  /*
   * Escape closes the lightbox even with the keyboard navigation disabled, as
   * the page behind the modal dialog is inert, so without a close button there
   * would be no other way out for a keyboard user.
   */
  keyHandler = (e): void => {
    if (e.key === "Escape") {
      e.preventDefault();
      if (escapeReleased) {
        escapeReleased = false;
        closeLightbox();
      }
    }
    if (!options.enableKeyboard) {
      return;
    }
    /*
     * The native controls of a focused video seek on the arrow keydown without
     * preventing it, so the press is left to the video.
     */
    if (e.target instanceof HTMLVideoElement && e.target.controls) {
      return;
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      previousImage();
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      nextImage();
    }
  };
  document.addEventListener("keyup", keyHandler);
}

export function removeKeyboardNavigation(): void {
  if (keyHandler !== null) {
    document.removeEventListener("keyup", keyHandler);
    keyHandler = null;
  }
}
