/**
 * A click pressed and released on different elements goes to their closest
 * common ancestor, past the elements that would have stopped it. Returns a
 * function telling whether a click on the element is such a one, unless it was
 * pressed on the background.
 */
export function trackPresses(
  element: HTMLElement,
  isBackground: (target: EventTarget | null) => boolean,
): (click: MouseEvent) => boolean {
  let pressTarget: EventTarget | null = null;
  let draggedOut = false;
  // Both are listened to while capturing, so that the page can't hide them
  element.addEventListener(
    "pointerdown",
    (e): void => {
      pressTarget = e.target;
      draggedOut = false;
    },
    true,
  );
  element.addEventListener(
    "pointerup",
    (e): void => {
      /*
       * Firefox hides a press on the native controls of a video, but not its
       * release elsewhere, so a release without a press counts as dragged out
       * too
       */
      draggedOut = pressTarget !== e.target && !isBackground(pressTarget);
      pressTarget = null;
    },
    true,
  );
  // A click made by a script has no press, the last one belongs to an earlier click
  return (click) => click.isTrusted && draggedOut;
}
