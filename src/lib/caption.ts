import "./caption.css";
import { getBottomBar } from "./container";

// Not a <p>, so that the page's paragraph styles (margins, widths) don't reach it
const caption = document.createElement("div");
caption.setAttribute("id", "ilb-caption");
caption.addEventListener("click", (e) => {
  e.stopPropagation();
});

// The caption is shared by every image, so a timer left over from an earlier one would undo what a later one set
let pending: ReturnType<typeof setTimeout> | undefined = undefined;

export function setCaption(captionText: string, animationSpeed: number): void {
  clearTimeout(pending);
  if (captionText === "") {
    caption.style.opacity = "0";
    pending = setTimeout(() => {
      caption.remove();
    }, animationSpeed);
  } else {
    getBottomBar().appendChild(caption);
    caption.style.transition = `opacity ${animationSpeed.toString()}ms ease`;
    pending = setTimeout(() => {
      caption.style.opacity = "1";
    }, 1);
    caption.textContent = captionText;
  }
}
