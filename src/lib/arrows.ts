import "./arrows.css";
import "./button.css";
import { getContainer } from "./container";

const leftArrow = document.createElement("div");
leftArrow.classList.add("ilb-button", "ilb-arrow");
leftArrow.setAttribute("id", "ilb-arrow-left");
const rightArrow = document.createElement("div");
rightArrow.classList.add("ilb-button", "ilb-arrow");
rightArrow.setAttribute("id", "ilb-arrow-right");

export function addArrowsToDOM(onleft: () => void, onright: () => void): void {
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
