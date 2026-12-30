import { createButton } from "./button";
import "./close-button.css";
import { getContainer } from "./container";

const closeButton = createButton("ilb-close-button");

export function addCloseButtonToDOM(onclick: () => void, label: string): void {
  closeButton.setAttribute("aria-label", label);
  closeButton.onclick = (e): void => {
    e.stopPropagation();
    onclick();
  };
  getContainer().appendChild(closeButton);
}
