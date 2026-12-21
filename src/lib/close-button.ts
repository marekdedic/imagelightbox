import "./button.css";
import "./close-button.css";
import { getContainer } from "./container";

const closeButton = document.createElement("button");
closeButton.setAttribute("type", "button");
closeButton.classList.add("ilb-button");
closeButton.setAttribute("id", "ilb-close-button");

export function addCloseButtonToDOM(onclick: () => void, label: string): void {
  closeButton.setAttribute("aria-label", label);
  closeButton.onclick = (e): void => {
    e.stopPropagation();
    onclick();
  };
  getContainer().appendChild(closeButton);
}
