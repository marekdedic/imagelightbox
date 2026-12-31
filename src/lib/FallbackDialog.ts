import type { Dialog } from "./Dialog";

import "./FallbackDialog.css";
import { trapFocus } from "./focus-trap";

export function FallbackDialog(element: HTMLElement): Dialog {
  let focusBeforeShowing: Element | null = null;

  element.classList.add("ilb-fallback");
  // An unknown element has no role of its own, which a <dialog> has
  element.setAttribute("role", "dialog");
  element.setAttribute("aria-modal", "true");
  // To take the focus on opening, as its buttons are added only after that
  element.setAttribute("tabindex", "-1");
  // Not while the focus is being returned on closing, when the dialog is still in use
  trapFocus(element, () => element.classList.contains("ilb-fallback-open"));

  function hide(): void {
    element.classList.remove("ilb-fallback-open");
    const returnFocusTo = focusBeforeShowing;
    focusBeforeShowing = null;
    if (returnFocusTo instanceof HTMLElement && returnFocusTo.isConnected) {
      returnFocusTo.focus({ preventScroll: true });
    }
  }

  function show(): void {
    focusBeforeShowing = document.activeElement;
    element.classList.add("ilb-fallback-open");
    element.focus({ preventScroll: true });
  }

  return {
    element,
    hasLostModality: () => false,
    hide,
    show,
  };
}
