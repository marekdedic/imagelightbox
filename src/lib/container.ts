import "./container.css";
import { addFullscreenChangeListener, fullscreenElement } from "./fullscreen";

const container = document.createElement("dialog");
container.setAttribute("id", "ilb-container");
document.body.appendChild(container);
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
  if (container.open && fullscreenElement() === document.documentElement) {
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
  document.body.classList.add("ilb-body");
  container.showModal();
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

export function getContainer(): HTMLDialogElement {
  return container;
}

export function removeContainerFromDOM(): void {
  if (wrappedOnclick !== null) {
    container.removeEventListener("click", wrappedOnclick);
    container.removeEventListener("touchend", wrappedOnclick);
  }
  container.close();
  container.textContent = "";
  document.body.classList.remove("ilb-body");
}

export function transitionOutContainer(): void {
  container.style.opacity = "0";
}
