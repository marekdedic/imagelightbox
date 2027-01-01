import type { ILBOptions } from "./interfaces/ILBOptions";
import type { Navigation } from "./interfaces/Navigation";

let keyHandler: ((e: KeyboardEvent) => void) | null = null;

/*
 * The lightbox acts on the keyup, but only if it completes a press whose keydown
 * the page saw and the browser had no use for. Browsers keep an escape keydown
 * from the page when they use it themselves, e.g. to leave fullscreen, but
 * WebKit still delivers the keyup. With a modifier, the arrows go through the
 * browser history, but the modifier may be released first, and going back may
 * even deliver the keyup to another page than the keydown.
 *
 * Presses are tracked capturing on the window from import on, so that only page
 * listeners added before that can hide them, while acting on them is left to the
 * bubbling keyup, so that the page can still keep the keys for itself.
 */
const pressedKeys = new Set<string>();
// The key whose press the keyup being dispatched completes
let releasedKey: string | null = null;

function isBrowserShortcut(e: KeyboardEvent): boolean {
  return e.key !== "Escape" && (e.altKey || e.ctrlKey || e.metaKey);
}

window.addEventListener(
  "keydown",
  (e): void => {
    if (!["ArrowLeft", "ArrowRight", "Escape"].includes(e.key)) {
      return;
    }
    if (isBrowserShortcut(e)) {
      // Also when the modifier only joins a key that is already held
      pressedKeys.delete(e.key);
    } else if (!e.repeat) {
      // A held key may repeat to the page after the browser took the first keydown
      pressedKeys.add(e.key);
    }
  },
  true,
);

window.addEventListener(
  "keyup",
  (e): void => {
    releasedKey = pressedKeys.delete(e.key) ? e.key : null;
  },
  true,
);

// The keyup of a key released in another window never comes
window.addEventListener("blur", (): void => {
  pressedKeys.clear();
});

export function addKeyboardNavigation(
  options: ILBOptions,
  navigation: Navigation,
): void {
  /*
   * Escape closes the lightbox even with the keyboard navigation disabled, as
   * the page behind the modal dialog is inert, so without a close button there
   * would be no other way out for a keyboard user.
   */
  keyHandler = (e): void => {
    const completesPress = releasedKey === e.key;
    releasedKey = null;
    if (e.key === "Escape") {
      e.preventDefault();
      if (completesPress) {
        navigation.close();
      }
    }
    if (!options.enableKeyboard || !completesPress) {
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
      navigation.previous();
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      navigation.next();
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
