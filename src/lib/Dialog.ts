import "./Dialog.css";
import { trapFocus } from "./focus-trap";
import { addFullscreenChangeListener, fullscreenElement } from "./fullscreen";

/**
 * A modal <dialog>, or a plain overlay standing in for it in browsers without one.
 */
export interface Dialog {
  element: HTMLElement;
  /**
   * Whether it is shown, but no longer as a modal one: removing an open dialog
   * from the document takes it out of the top layer, but leaves it its open
   * attribute.
   */
  hasLostModality(): boolean;
  /**
   * Returns the focus to what had it before the dialog was shown.
   */
  hide(): void;
  show(): void;
}

export function Dialog(
  // Whether a gallery is using the dialog, from before it is shown until after it is hidden
  isInUse: () => boolean,
  // Called when the browser has closed the dialog on its own
  onClosed: () => void,
): Dialog {
  const element = document.createElement("dialog");
  /*
   * Safari < 15.4 and Firefox < 98 have no <dialog>, the element is unknown to
   * them. They get a plain overlay instead, without the top layer and the inert
   * page behind it, so every dialog-only call has to be behind this flag.
   * eslint-plugin-compat can't see calls on a local variable, so it doesn't flag
   * `showModal()` and the like here.
   */
  const modal = typeof element.showModal === "function";
  // What had the focus before the fallback overlay was shown, which a modal dialog remembers on its own
  let focusBeforeShowing: Element | null = null;

  if (!modal) {
    element.classList.add("ilb-fallback");
    // An unknown element has no role of its own, which a <dialog> has
    element.setAttribute("role", "dialog");
    element.setAttribute("aria-modal", "true");
    // To take the focus on opening, as its buttons are added only after that
    element.setAttribute("tabindex", "-1");
    // The page behind it isn't inert. Not while the focus is being returned on closing, when the dialog is still in use.
    trapFocus(element, () => element.classList.contains("ilb-fallback-open"));
  }

  /*
   * A modal dialog is closed by the browser on a close request (escape, the
   * Android back button). Closing is driven by the lightbox itself instead - on
   * escape by the keyboard navigation. Browsers without
   * `closedby` let the page cancel a close request only once per user
   * activation, so there a repeated one still closes the dialog and the lightbox
   * has to follow.
   */
  element.setAttribute("closedby", "none");
  element.addEventListener("cancel", (e) => {
    e.preventDefault();
  });
  /*
   * Where `closedby` isn't supported, a cancelled escape keydown makes no close
   * request, so escape doesn't close the dialog there either. Elsewhere the
   * keydown is left alone for the page. Capturing on the window from import on,
   * so that page listeners added later can't hide the keydown.
   */
  const cancelEscape = modal && !("closedBy" in element);
  window.addEventListener(
    "keydown",
    (e): void => {
      if (cancelEscape && isInUse() && e.key === "Escape") {
        e.preventDefault();
      }
    },
    true,
  );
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
    if (
      modal &&
      element.open &&
      fullscreenElement() === document.documentElement
    ) {
      // Closing the dialog moves the focus out of it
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
      modal &&
      element.open &&
      // Safari < 15.6, Chrome < 105 and Firefox < 103 can't tell
      CSS.supports("selector(:modal)") &&
      !element.matches(":modal")
    );
  }

  function hide(): void {
    if (modal) {
      element.close();
      return;
    }
    element.classList.remove("ilb-fallback-open");
    const returnFocusTo = focusBeforeShowing;
    focusBeforeShowing = null;
    // Unless the page has taken the element away
    if (returnFocusTo instanceof HTMLElement && returnFocusTo.isConnected) {
      returnFocusTo.focus({ preventScroll: true });
    }
  }

  function show(): void {
    if (modal) {
      element.showModal();
      return;
    }
    focusBeforeShowing = document.activeElement;
    element.classList.add("ilb-fallback-open");
    element.focus({ preventScroll: true });
  }

  return {
    element,
    hasLostModality,
    hide,
    show,
  };
}
