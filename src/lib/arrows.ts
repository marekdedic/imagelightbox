import "./arrows.css";
import { createButton } from "./button";
import { getContainer } from "./container";

interface ArrowOptions {
  next(): void;
  nextLabel: string;
  previous(): void;
  previousLabel: string;
}

const leftArrow = createButton("ilb-arrow-left");
leftArrow.classList.add("ilb-arrow");
const rightArrow = createButton("ilb-arrow-right");
rightArrow.classList.add("ilb-arrow");

export function addArrowsToDOM(options: ArrowOptions): void {
  leftArrow.setAttribute("aria-label", options.previousLabel);
  rightArrow.setAttribute("aria-label", options.nextLabel);
  leftArrow.onclick = (e): void => {
    e.stopPropagation();
    options.previous();
  };
  rightArrow.onclick = (e): void => {
    e.stopPropagation();
    options.next();
  };
  getContainer().append(leftArrow, rightArrow);
}
