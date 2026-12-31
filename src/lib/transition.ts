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
