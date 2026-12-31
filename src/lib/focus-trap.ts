// Also what the page may add to the lightbox, e.g. from an ilb:start listener
const focusableSelector = [
  "a[href]",
  "area[href]",
  "audio[controls]",
  "button",
  "iframe",
  "input",
  "select",
  "textarea",
  "video[controls]",
  "[contenteditable]",
  "[tabindex]",
]
  .map((selector) => `${selector}:not([tabindex="-1"])`)
  .join(", ");

/**
 * Brings back focus that lands outside of the element while the trap is active,
 * as a modal dialog does: after a Tab past an end of the element, to its other
 * end, and otherwise to its start. The latter happens when a page script
 * focuses the page, or in Safari, which doesn't tab to buttons by default.
 * Tabbing inside the element is left to the browser.
 */
export function trapFocus(element: HTMLElement, isActive: () => boolean): void {
  // The direction of the last Tab, which focus leaving the element came from
  let tabbedBackwards = false;
  window.addEventListener(
    "keydown",
    (e): void => {
      if (e.key === "Tab") {
        tabbedBackwards = e.shiftKey;
      }
    },
    true,
  );
  document.addEventListener(
    "focusin",
    (e): void => {
      if (
        !isActive() ||
        (e.target instanceof Node && element.contains(e.target))
      ) {
        return;
      }
      const focusable = Array.from(
        element.querySelectorAll<HTMLElement>(focusableSelector),
      );
      if (tabbedBackwards) {
        focusable.reverse();
      }
      // Disabled or hidden ones don't take the focus
      for (const candidate of focusable) {
        candidate.focus({ preventScroll: true });
        if (document.activeElement === candidate) {
          return;
        }
      }
      element.focus({ preventScroll: true });
    },
    true,
  );
}
