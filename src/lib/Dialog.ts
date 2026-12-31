import { FallbackDialog } from "./FallbackDialog";
import { ModalDialog } from "./ModalDialog";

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

export function Dialog(isInUse: () => boolean, onClosed: () => void): Dialog {
  const element = document.createElement("dialog");
  /*
   * Safari < 15.4 and Firefox < 98 have no <dialog>, the element is unknown to
   * them. eslint-plugin-compat can't see calls on a local variable, so it
   * doesn't flag dialog-only calls outside of ModalDialog.
   */
  return typeof element.showModal === "function"
    ? ModalDialog(element, isInUse, onClosed)
    : FallbackDialog(element);
}
