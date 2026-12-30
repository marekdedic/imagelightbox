import { getContainer } from "./container";
import "./status.css";

// A live region, which announces what is put into it, but not the region itself when it is added
const status = document.createElement("div");
status.setAttribute("id", "ilb-status");
status.setAttribute("role", "status");
const position = document.createElement("div");
// A block of its own, so that screen readers pause between the two
const description = document.createElement("div");
status.append(position, description);
let loadingTimer: ReturnType<typeof setTimeout> | undefined = undefined;
/*
 * An image that loads at once would only have its position announcement
 * crowded out by a loading one, so loading is announced only once it takes
 * this long.
 */
const LOADING_DELAY = 1000;

export function addStatusToDOM(): void {
  clearTimeout(loadingTimer);
  position.textContent = "";
  description.textContent = "";
  getContainer().appendChild(status);
}

// Until the next status is set
export function announceLoading(loadingText: string): void {
  clearTimeout(loadingTimer);
  loadingTimer = setTimeout(() => {
    setStatus(loadingText, "");
  }, LOADING_DELAY);
}

// Nothing is loading any more for a lightbox that is closing
export function cancelLoadingAnnouncement(): void {
  clearTimeout(loadingTimer);
}

export function setStatus(positionText: string, descriptionText: string): void {
  clearTimeout(loadingTimer);
  position.textContent = positionText;
  description.textContent = descriptionText;
}
