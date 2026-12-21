/*
 * The container is loaded before any decoration (the entry point imports the
 * history first, which imports the container), so the button reset imported
 * here comes before the styles of every button. The decorations spec checks
 * that it does.
 */
import "./button.css";
import "./container.css";
import { addFullscreenChangeListener, fullscreenElement } from "./fullscreen";

const container = document.createElement("dialog");
container.setAttribute("id", "ilb-container");
document.body.appendChild(container);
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
}
// Only while the caption is in the container, as a missing element describes nothing
container.setAttribute("aria-describedby", "ilb-caption");
// From opening until the closing transition has finished
let inUse = false;
let releaseCallback: (() => void) | null = null;
let closeLightbox: (() => void) | null = null;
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
    if (cancelEscape && inUse && e.key === "Escape") {
      e.preventDefault();
    }
  },
  true,
);
container.addEventListener("close", () => {
  /*
   * The event is asynchronous, so the lightbox's own closing has already
   * released the container, and the fullscreen workaround below has already
   * shown the dialog again.
   */
  if (inUse && !container.open) {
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
    container.showModal();
    if (focused instanceof HTMLElement && container.contains(focused)) {
      focused.focus({ preventScroll: true });
    }
  }
});

// A lightbox closed straight after opening would otherwise be faded back in, even once it is closed
let fadeIn: ReturnType<typeof setTimeout> | undefined = undefined;

export function addContainerToDOM(
  animationSpeed: number,
  attachOnclick: boolean,
  close: () => void,
  label: string,
): void {
  container.setAttribute("aria-label", label);
  container.classList.remove("ilb-overlay");
  inUse = true;
  closeLightbox = close;
  document.body.classList.add("ilb-body");
  if (modal) {
    container.showModal();
  } else {
    container.classList.add("ilb-fallback-open");
  }
  container.onclick = attachOnclick
    ? (e): void => {
        e.stopPropagation();
        close();
      }
    : null;
  container.style.transition = `opacity ${animationSpeed.toString()}ms ease`;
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

export function getContainer(): HTMLElement {
  return container;
}

/*
 * The decorations are shared by all galleries, so only one of them may be open
 * at a time - in the fallback, the page behind the lightbox isn't inert.
 */
export function isContainerInUse(): boolean {
  return inUse;
}

export function removeContainerFromDOM(): void {
  if (modal) {
    container.close();
  } else {
    container.classList.remove("ilb-fallback-open");
  }
  container.textContent = "";
  document.body.classList.remove("ilb-body");
  inUse = false;
  closeLightbox = null;
  const callback = releaseCallback;
  releaseCallback = null;
  callback?.();
}

// Runs once, after the closing transition of the open gallery has finished
export function setContainerReleaseCallback(
  callback: (() => void) | null,
): void {
  releaseCallback = callback;
}

export function transitionOutContainer(): void {
  clearTimeout(fadeIn);
  container.style.opacity = "0";
}
