import { createButton, setUpButton } from "./button";
import { getBottomBar } from "./container";
import { toggleFullscreen } from "./fullscreen";
import "./fullscreen-button.css";

const fullscreenButton = createButton("ilb-fullscreen-button");
fullscreenButton.innerHTML = "&#x26F6;";

export function addFullscreenButtonToDOM(label: string): void {
  setUpButton(fullscreenButton, label, toggleFullscreen);
  getBottomBar().appendChild(fullscreenButton);
}
