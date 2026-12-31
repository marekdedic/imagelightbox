import "./arrows.css";
import { createButton, setUpButton } from "./button";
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
  setUpButton(leftArrow, options.previousLabel, () => {
    options.previous();
  });
  setUpButton(rightArrow, options.nextLabel, () => {
    options.next();
  });
  getContainer().append(leftArrow, rightArrow);
}
