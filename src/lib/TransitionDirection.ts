export const enum TransitionDirection {
  Right = -1,
  None = 0,
  Left = 1,
}

export function directionBetween(
  from: number,
  to: number,
): TransitionDirection.Left | TransitionDirection.Right {
  return to > from ? TransitionDirection.Right : TransitionDirection.Left;
}
