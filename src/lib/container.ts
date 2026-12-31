/*
 * The container is loaded before any decoration (the entry point imports the
 * history first, which imports the container), so the button reset imported
 * here comes before the styles of every button. The decorations spec checks
 * that it does.
 */
import "./button.css";
import "./container.css";
import { Dialog } from "./dialog";
import { trackPresses } from "./press";

const enum ContainerPhase {
  Free = 0,
  // Its gallery is only being opened, and code of the page that runs in between may still close or destroy it
  Opening = 1,
  Open = 2,
  // From the start of the closing transition until it has finished
  Closing = 3,
}

interface ContainerOptions {
  animationSpeed: number;
  close(): void;
  label: string;
  quitOnDocClick: boolean;
  // Unlike closing, frees the container synchronously
  release(): void;
}

const dialog = Dialog(isContainerInUse, closeContainerGallery);
const container = dialog.element;
container.setAttribute("id", "ilb-container");
document.body.appendChild(container);
// As tall as the caption, so that the fullscreen button can be placed above it
const bottomBar = document.createElement("div");
bottomBar.setAttribute("id", "ilb-bottom-bar");
// Only while the caption is in the container, as a missing element describes nothing
container.setAttribute("aria-describedby", "ilb-caption");
let phase = ContainerPhase.Free;
// The body that can't be scrolled while a gallery is open, which the page may replace before it is closed
let lockedBody: HTMLElement | null = null;
let releaseCallback: (() => void) | null = null;
// Of the gallery using the container, until it starts to be released
let galleryOptions: ContainerOptions | null = null;

const isDraggedOut = trackPresses(container, isBackground);

// A lightbox closed straight after opening would otherwise be faded back in, even once it is closed
let fadeIn: ReturnType<typeof setTimeout> | undefined = undefined;

export function addToBottomBar(element: HTMLElement): void {
  // Adding the bar again would take the focus from the fullscreen button
  if (!container.contains(bottomBar)) {
    container.appendChild(bottomBar);
  }
  bottomBar.appendChild(element);
}

// Does nothing if the container is free or its gallery is already closing
export function closeContainerGallery(): void {
  galleryOptions?.close();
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

export function openContainer(options: ContainerOptions): void {
  container.setAttribute("aria-label", options.label);
  container.classList.remove("ilb-overlay");
  attachContainer();
  // Before showing it, which moves the focus, so that a focus listener of the page can't open another gallery
  phase = ContainerPhase.Opening;
  try {
    dialog.show();
  } catch (e) {
    // Otherwise no gallery could be opened any more
    phase = ContainerPhase.Free;
    throw e;
  }
  galleryOptions = options;
  lockedBody = document.body;
  lockedBody.classList.add("ilb-body");
  container.onclick = options.quitOnDocClick
    ? (e): void => {
        e.stopPropagation();
        if (!isDraggedOut(e)) {
          options.close();
        }
      }
    : null;
  const animationSpeed = `${options.animationSpeed.toString()}ms`;
  container.style.transition = `opacity ${animationSpeed} ease`;
  // Read by button.css and navigation.css
  container.style.setProperty("--ilb-animation-speed", animationSpeed);
  fadeIn = setTimeout(() => {
    container.style.opacity = "1";
  }, 50);
}

export function releaseContainer(): void {
  // First, as a focus listener may try to open a gallery, which would release a detached container again
  galleryOptions = null;
  /*
   * Returns the focus while the container is still in use, so that a focus
   * listener of the page can't open a gallery ahead of the release callback
   */
  dialog.hide();
  container.textContent = "";
  bottomBar.textContent = "";
  lockedBody?.classList.remove("ilb-body");
  lockedBody = null;
  phase = ContainerPhase.Free;
  const callback = releaseCallback;
  releaseCallback = null;
  callback?.();
}

/*
 * The gallery open when the page replaced its body can't be seen any more, so it
 * must not block the others. If the page has put the old body back since, the
 * dialog is shown again, but not as a modal one. One that is already closing is
 * then left to finish.
 */
export function releaseDetachedContainer(): void {
  if (
    !container.isConnected ||
    (!isContainerClosing() && dialog.hasLostModality())
  ) {
    galleryOptions?.release();
  }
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

function isBackground(target: EventTarget | null): boolean {
  return (
    target === container ||
    target === bottomBar ||
    (target instanceof Element &&
      target.classList.contains("ilb-image-container"))
  );
}
