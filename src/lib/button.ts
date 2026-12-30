import "./button.css";

export function createButton(id: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.setAttribute("type", "button");
  button.classList.add("ilb-button");
  button.setAttribute("id", id);
  return button;
}
