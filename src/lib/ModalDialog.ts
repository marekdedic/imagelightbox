import type { Dialog } from "./Dialog";

import { addFullscreenChangeListener, fullscreenElement } from "./fullscreen";

export function ModalDialog(
  element: HTMLDialogElement,
  // Whether a gallery is using the dialog, from before it is shown until after it is hidden
  isInUse: () => boolean,
  onClosed: () => void,
): Dialog {
  /*
   * Closing is driven by the lightbox itself. Browsers without `closedby` let
   * the page cancel a close request (escape, the Android back button) only once
   * per user activation, so there a repeated one still closes the dialog and the
   * lightbox has to follow.
   */
  element.setAttribute("closedby", "none");
  element.addEventListener("cancel", (e) => {
    e.preventDefault();
  });
  /*
   * A cancelled escape keydown makes no close request. Capturing on the window
   * from import on, so that page listeners added later can't hide the keydown.
   */
  if (!("closedBy" in element)) {
    window.addEventListener(
      "keydown",
      (e): void => {
        if (isInUse() && e.key === "Escape") {
          e.preventDefault();
        }
      },
      true,
    );
  }
  element.addEventListener("close", () => {
    /*
     * The event is asynchronous, so the lightbox's own closing has already
     * released the dialog, and the fullscreen workaround below has already
     * shown it again.
     */
    if (isInUse() && !element.open) {
      onClosed();
    }
  });
  /*
   * WebKit draws the page made fullscreen over the already open modal dialog,
   * leaving only an inert page. Showing the dialog again puts it back on top.
   * Other fullscreen elements (e.g. a video in the lightbox) must stay on top.
   */
  addFullscreenChangeListener((): void => {
    if (element.open && fullscreenElement() === document.documentElement) {
      const focused = document.activeElement;
      element.close();
      /*
       * Closing also returns the focus to the page, where a focus listener may
       * have destroyed the gallery, or even opened another one
       */
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- TypeScript doesn't know that close() changes it
      if (!isInUse() || element.open) {
        return;
      }
      element.showModal();
      if (focused instanceof HTMLElement && element.contains(focused)) {
        focused.focus({ preventScroll: true });
      }
    }
  });

  function hasLostModality(): boolean {
    return (
      element.open &&
      // Safari < 15.6, Chrome < 105 and Firefox < 103 can't tell
      CSS.supports("selector(:modal)") &&
      !element.matches(":modal")
    );
  }

  function hide(): void {
    element.close();
  }

  function show(): void {
    element.showModal();
  }

  return {
    element,
    hasLostModality,
    hide,
    show,
  };
}
