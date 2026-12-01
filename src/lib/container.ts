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
}
// From opening until the closing transition has finished
let inUse = false;
let releaseCallback: (() => void) | null = null;
/*
 * A modal dialog is dismissed by the browser on escape, which would close the
 * lightbox behind its back and leave it thinking it is still open. Closing is
 * driven by the lightbox itself instead - on escape by the keyboard navigation,
 * if it is enabled.
 */
container.addEventListener("cancel", (e) => {
  e.preventDefault();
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

let wrappedOnclick: ((e: Event) => void) | null = null;

export function addContainerToDOM(
  animationSpeed: number,
  attachOnclick: boolean,
  onclick: () => void,
): void {
  container.classList.remove("ilb-overlay");
  inUse = true;
  document.body.classList.add("ilb-body");
  if (modal) {
    container.showModal();
  } else {
    container.classList.add("ilb-fallback-open");
  }
  if (attachOnclick) {
    wrappedOnclick = (e): void => {
      e.stopPropagation();
      onclick();
    };
    container.addEventListener("click", wrappedOnclick);
    container.addEventListener("touchend", wrappedOnclick);
  }
  container.style.transition = `opacity ${animationSpeed.toString()}ms ease`;
  setTimeout(() => {
    container.style.opacity = "1";
  }, 50);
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
  if (wrappedOnclick !== null) {
    container.removeEventListener("click", wrappedOnclick);
    container.removeEventListener("touchend", wrappedOnclick);
  }
  if (modal) {
    container.close();
  } else {
    container.classList.remove("ilb-fallback-open");
  }
  container.textContent = "";
  document.body.classList.remove("ilb-body");
  inUse = false;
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
  container.style.opacity = "0";
}
