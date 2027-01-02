import type { ILBLabels } from "./interfaces/ILBOptions";
import type { Navigation } from "./interfaces/Navigation";

import "./arrows.css";
import { createButton, setUpButton } from "./button";
import { getContainer } from "./container";

const leftArrow = createButton("ilb-arrow-left");
leftArrow.classList.add("ilb-arrow");
const rightArrow = createButton("ilb-arrow-right");
rightArrow.classList.add("ilb-arrow");

export function addArrowsToDOM(
  navigation: Navigation,
  labels: ILBLabels,
): void {
  setUpButton(leftArrow, labels.previous, () => {
    navigation.previous();
  });
  setUpButton(rightArrow, labels.next, () => {
    navigation.next();
  });
  getContainer().append(leftArrow, rightArrow);
}
