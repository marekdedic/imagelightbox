import "./button.css";
import "./arrows.css";
import { getContainer } from "./container";

const leftArrow = document.createElement("button");
leftArrow.setAttribute("type", "button");
leftArrow.classList.add("ilb-button", "ilb-arrow");
leftArrow.setAttribute("id", "ilb-arrow-left");
const rightArrow = document.createElement("button");
rightArrow.setAttribute("type", "button");
rightArrow.classList.add("ilb-button", "ilb-arrow");
rightArrow.setAttribute("id", "ilb-arrow-right");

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
