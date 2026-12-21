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

export function addStatusToDOM(): void {
  position.textContent = "";
  description.textContent = "";
  getContainer().appendChild(status);
}

export function setStatus(positionText: string, descriptionText: string): void {
  position.textContent = positionText;
  description.textContent = descriptionText;
}
