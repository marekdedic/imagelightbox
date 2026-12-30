import { createButton } from "./button";
import { getBottomBar } from "./container";
import { toggleFullscreen } from "./fullscreen";
import "./fullscreen-button.css";

const fullscreenButton = createButton("ilb-fullscreen-button");
fullscreenButton.innerHTML = "&#x26F6;";
fullscreenButton.addEventListener("click", (e): void => {
  e.stopPropagation();
  toggleFullscreen();
});

export function addFullscreenButtonToDOM(label: string): void {
  fullscreenButton.setAttribute("aria-label", label);
  getBottomBar().appendChild(fullscreenButton);
}
