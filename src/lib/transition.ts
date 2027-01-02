/**
 * Transitions from wherever the element is, which for one still transitioning is where that transition has got to.
 */
export function animateTo(
  element: HTMLElement,
  left: number,
  opacity: number,
  speed: number,
): void {
  element.style.transition = `left ${speed.toString()}ms ease, opacity ${speed.toString()}ms ease`;
  element.style.left = `${left.toString()}px`;
  element.style.opacity = opacity.toString();
}

/**
 * Moves the element along with a finger, without transitioning.
 */
export function dragTo(element: HTMLElement, left: number): void {
  element.style.transitionProperty = "opacity";
  element.style.left = `${left.toString()}px`;
}

/**
 * Fades in from the opacity the element has now, which is flushed first, also for one that has only just been added.
 */
export function fadeIn(element: HTMLElement, speed: number): void {
  element.style.transition = `opacity ${speed.toString()}ms ease`;
  element.getBoundingClientRect();
  element.style.opacity = "1";
}

/**
 * Sets the position and opacity without transitioning to them, and flushes
 * them, so that the next change transitions from there.
 */
export function placeAt(
  element: HTMLElement,
  left: number,
  opacity: number,
): void {
  element.style.transition = "none";
  element.style.left = `${left.toString()}px`;
  element.style.opacity = opacity.toString();
  element.getBoundingClientRect();
}

/**
 * Transitions back to the centre from where a drag left the element.
 */
export function snapBack(element: HTMLElement): void {
  element.style.transitionProperty = "left, opacity";
  element.style.left = "0";
}
