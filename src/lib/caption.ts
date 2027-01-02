import "./caption.css";
import { addToBottomBar } from "./container";
import { fadeIn } from "./transition";

// Not a <p>, so that the page's paragraph styles (margins, widths) don't reach it
const caption = document.createElement("div");
caption.setAttribute("id", "ilb-caption");
caption.addEventListener("click", (e) => {
  e.stopPropagation();
});

// The caption is shared by every image, so a removal left over from an earlier one would take away what a later one set
let removal: ReturnType<typeof setTimeout> | undefined = undefined;

export function setCaption(captionText: string, animationSpeed: number): void {
  clearTimeout(removal);
  if (captionText === "") {
    caption.style.opacity = "0";
    removal = setTimeout(() => {
      caption.remove();
    }, animationSpeed);
  } else {
    caption.textContent = captionText;
    addToBottomBar(caption);
    fadeIn(caption, animationSpeed);
  }
}
