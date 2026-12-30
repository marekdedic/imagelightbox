/*
 * The container is loaded before any decoration (the entry point imports the
 * history first, which imports the container), so the button reset imported
 * here comes before the styles of every button. The decorations spec checks
 * that it does.
 */
import "./button.css";
import "./container.css";
import { addFullscreenChangeListener, fullscreenElement } from "./fullscreen";

const enum ContainerPhase {
  Free = 0,
  // Its gallery is only being opened, and code of the page that runs in between may still close or destroy it
  Opening = 1,
  Open = 2,
  // From the start of the closing transition until it has finished
  Closing = 3,
}

const container = document.createElement("dialog");
container.setAttribute("id", "ilb-container");
document.body.appendChild(container);
// As tall as the caption, so that the fullscreen button can be placed above it
const bottomBar = document.createElement("div");
bottomBar.setAttribute("id", "ilb-bottom-bar");
/*
 * Safari < 15.4 and Firefox < 98 have no <dialog>, the element is unknown to
 * them. They get a plain overlay instead, without the top layer and the inert
 * page behind it, so every dialog-only call has to be behind this flag.
 * eslint-plugin-compat can't see calls on a local variable, so it doesn't flag
 * `showModal()` and the like here.
 */
const modal = typeof container.showModal === "function";
if (!modal) {
  container.classList.add("ilb-fallback");
  // An unknown element has no role of its own, which a <dialog> has
  container.setAttribute("role", "dialog");
  container.setAttribute("aria-modal", "true");
  // To take the focus on opening, as its buttons are added only after that
  container.setAttribute("tabindex", "-1");
}
// Only while the caption is in the container, as a missing element describes nothing
container.setAttribute("aria-describedby", "ilb-caption");
let phase = ContainerPhase.Free;
// What had the focus before the fallback overlay was opened, which a modal dialog remembers on its own
let focusBeforeOpening: Element | null = null;
// The body that can't be scrolled while a gallery is open, which the page may replace before it is closed
let lockedBody: HTMLElement | null = null;
let releaseCallback: (() => void) | null = null;
let closeLightbox: (() => void) | null = null;
// Unlike closing, frees the container synchronously
let releaseLightbox: (() => void) | null = null;
/*
 * A modal dialog is closed by the browser on a close request (escape, the
 * Android back button). Closing is driven by the lightbox itself instead - on
 * escape by the keyboard navigation. Browsers without
 * `closedby` let the page cancel a close request only once per user
 * activation, so there a repeated one still closes the dialog and the lightbox
 * has to follow.
 */
container.setAttribute("closedby", "none");
container.addEventListener("cancel", (e) => {
  e.preventDefault();
});
/*
 * Where `closedby` isn't supported, a cancelled escape keydown makes no close
 * request, so escape doesn't close the dialog there either. Elsewhere the
 * keydown is left alone for the page. Capturing on the window from import on,
 * so that page listeners added later can't hide the keydown.
 */
const cancelEscape = modal && !("closedBy" in container);
window.addEventListener(
  "keydown",
  (e): void => {
    if (cancelEscape && isContainerInUse() && e.key === "Escape") {
      e.preventDefault();
    }
  },
  true,
);
/*
 * The page behind the fallback overlay isn't inert, so focus that lands on it
 * is brought back, as a modal dialog keeps it: on Tab past an end of the
 * overlay, around to its other end, and after a skip over its buttons (Safari
 * doesn't tab to them by default) or a page script focusing the page, to its
 * start. Tabbing inside the overlay is left to the browser.
 */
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
// The direction of the last Tab, which focus leaving the overlay came from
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
      // Not while the focus is being returned on closing, when the container is still in use
      !container.classList.contains("ilb-fallback-open") ||
      (e.target instanceof Node && container.contains(e.target))
    ) {
      return;
    }
    const focusable = Array.from(
      container.querySelectorAll<HTMLElement>(focusableSelector),
    );
    if (tabbedBackwards) {
      focusable.reverse();
    }
    // Disabled or hidden ones don't take the focus
    for (const element of focusable) {
      element.focus({ preventScroll: true });
      if (document.activeElement === element) {
        return;
      }
    }
    container.focus({ preventScroll: true });
  },
  true,
);
container.addEventListener("close", () => {
  /*
   * The event is asynchronous, so the lightbox's own closing has already
   * released the container, and the fullscreen workaround below has already
   * shown the dialog again.
   */
  if (isContainerInUse() && !container.open) {
    closeLightbox?.();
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
    container.open &&
    fullscreenElement() === document.documentElement
  ) {
    // Closing the dialog moves the focus out of it
    const focused = document.activeElement;
    container.close();
    // Closing also returns the focus to the page, where a focus listener may have destroyed the gallery, or even opened another one
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- TypeScript doesn't know that close() changes it
    if (!isContainerInUse() || container.open) {
      return;
    }
    container.showModal();
    if (focused instanceof HTMLElement && container.contains(focused)) {
      focused.focus({ preventScroll: true });
    }
  }
});

/*
 * A click whose press and release were on different elements goes to their
 * closest common ancestor, past the elements that would have stopped it. Both
 * are listened to while capturing, so that the page can't hide them. Firefox
 * hides a press on the native controls of a video, but not its release
 * elsewhere, so a release without a press counts as dragged out too.
 */
let pressTarget: EventTarget | null = null;
let draggedOut = false;
container.addEventListener(
  "pointerdown",
  (e): void => {
    pressTarget = e.target;
    draggedOut = false;
  },
  true,
);
container.addEventListener(
  "pointerup",
  (e): void => {
    draggedOut = pressTarget !== e.target && !isBackground(pressTarget);
    pressTarget = null;
  },
  true,
);

// A lightbox closed straight after opening would otherwise be faded back in, even once it is closed
let fadeIn: ReturnType<typeof setTimeout> | undefined = undefined;

export function addContainerToDOM(
  animationSpeed: number,
  attachOnclick: boolean,
  close: () => void,
  release: () => void,
  label: string,
): void {
  container.setAttribute("aria-label", label);
  container.classList.remove("ilb-overlay");
  attachContainer();
  // Before showing it, which moves the focus, so that a focus listener of the page can't open another gallery
  phase = ContainerPhase.Opening;
  if (modal) {
    try {
      container.showModal();
    } catch (e) {
      // Otherwise no gallery could be opened any more
      phase = ContainerPhase.Free;
      throw e;
    }
  } else {
    focusBeforeOpening = document.activeElement;
    container.classList.add("ilb-fallback-open");
    container.focus({ preventScroll: true });
  }
  closeLightbox = close;
  releaseLightbox = release;
  lockedBody = document.body;
  lockedBody.classList.add("ilb-body");
  container.onclick = attachOnclick
    ? (e): void => {
        e.stopPropagation();
        // A click made by a script has no press, the last one belongs to an earlier click
        if (!e.isTrusted || !draggedOut) {
          close();
        }
      }
    : null;
  container.style.transition = `opacity ${animationSpeed.toString()}ms ease`;
  // Read by button.css
  container.style.setProperty(
    "--ilb-animation-speed",
    `${animationSpeed.toString()}ms`,
  );
  fadeIn = setTimeout(() => {
    container.style.opacity = "1";
  }, 50);
}

// Does nothing if the container is free or its gallery is already closing
export function closeContainerGallery(): void {
  closeLightbox?.();
}

export function darkenOverlay(): void {
  container.classList.add("ilb-overlay");
}

/*
 * Drops the release callback, as one set during the opening waits for the
 * opening to be abandoned, and would otherwise run once the gallery is closed.
 */
export function finishContainerOpening(): void {
  phase = ContainerPhase.Open;
  releaseCallback = null;
}

export function getBottomBar(): HTMLElement {
  // Adding it again would take the focus from the fullscreen button
  if (!container.contains(bottomBar)) {
    container.appendChild(bottomBar);
  }
  return bottomBar;
}

export function getContainer(): HTMLElement {
  return container;
}

export function isContainerClosing(): boolean {
  return phase === ContainerPhase.Closing;
}

// Whether the page has removed it along with its old body, while a gallery was using it
export function isContainerDetached(): boolean {
  return isContainerInUse() && !container.isConnected;
}

/*
 * The decorations are shared by all galleries, so only one of them may be open
 * at a time - in the fallback, the page behind the lightbox isn't inert.
 */
export function isContainerInUse(): boolean {
  return phase !== ContainerPhase.Free;
}

export function isContainerOpening(): boolean {
  return phase === ContainerPhase.Opening;
}

/*
 * The gallery open when the page replaced its body can't be seen any more, so it
 * must not block the others. If the page has put the old body back since, the
 * dialog is shown again, but not as a modal one. One that is already closing is
 * then left to finish.
 */
export function releaseDetachedContainer(): void {
  if (!container.isConnected || (!isContainerClosing() && hasLostModality())) {
    releaseLightbox?.();
  }
}

export function removeContainerFromDOM(): void {
  // First, as a focus listener may try to open a gallery, which would release a detached container again
  closeLightbox = null;
  releaseLightbox = null;
  // Returns the focus while the container is still in use, so that a focus listener of the page can't open a gallery ahead of the release callback
  if (modal) {
    container.close();
  } else {
    container.classList.remove("ilb-fallback-open");
    const returnFocusTo = focusBeforeOpening;
    focusBeforeOpening = null;
    // Unless the page has taken the element away
    if (returnFocusTo instanceof HTMLElement && returnFocusTo.isConnected) {
      returnFocusTo.focus({ preventScroll: true });
    }
  }
  container.textContent = "";
  bottomBar.textContent = "";
  lockedBody?.classList.remove("ilb-body");
  lockedBody = null;
  phase = ContainerPhase.Free;
  const callback = releaseCallback;
  releaseCallback = null;
  callback?.();
}

// Runs once, when the gallery using the container releases it
export function setContainerReleaseCallback(
  callback: (() => void) | null,
): void {
  releaseCallback = callback;
}

export function transitionOutContainer(): void {
  phase = ContainerPhase.Closing;
  // So that ilb:quit bubbles to the document
  attachContainer();
  clearTimeout(fadeIn);
  container.style.opacity = "0";
}

// The page may have replaced its body since, e.g. on a Turbo navigation
function attachContainer(): void {
  if (!container.isConnected) {
    document.body.appendChild(container);
  }
}

// Removing an open dialog from the document takes it out of the top layer, but leaves it its open attribute
function hasLostModality(): boolean {
  return (
    modal &&
    container.open &&
    // Safari < 15.6, Chrome < 105 and Firefox < 103 can't tell
    CSS.supports("selector(:modal)") &&
    !container.matches(":modal")
  );
}

function isBackground(target: EventTarget | null): boolean {
  return (
    target === container ||
    target === bottomBar ||
    (target instanceof Element &&
      target.classList.contains("ilb-image-container"))
  );
}
