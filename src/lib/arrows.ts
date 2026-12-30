import "./arrows.css";
import { createButton } from "./button";
import { getContainer } from "./container";

const leftArrow = createButton("ilb-arrow-left");
leftArrow.classList.add("ilb-arrow");
const rightArrow = createButton("ilb-arrow-right");
rightArrow.classList.add("ilb-arrow");

export function addArrowsToDOM(
  onleft: () => void,
  onright: () => void,
  leftLabel: string,
  rightLabel: string,
): void {
  leftArrow.setAttribute("aria-label", leftLabel);
  rightArrow.setAttribute("aria-label", rightLabel);
  leftArrow.onclick = (e): void => {
    e.stopPropagation();
    onleft();
  };
  rightArrow.onclick = (e): void => {
    e.stopPropagation();
    onright();
  };
  getContainer().append(leftArrow, rightArrow);
}
