import { createButton, setUpButton } from "./button";
import "./close-button.css";
import { getContainer } from "./container";

const closeButton = createButton("ilb-close-button");

export function addCloseButtonToDOM(onclick: () => void, label: string): void {
  setUpButton(closeButton, label, onclick);
  getContainer().appendChild(closeButton);
}
