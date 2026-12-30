import "./button.css";

export function createButton(id: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.setAttribute("type", "button");
  button.classList.add("ilb-button");
  button.setAttribute("id", id);
  return button;
}

export function setUpButton(
  button: HTMLButtonElement,
  label: string,
  onclick: () => void,
): void {
  button.setAttribute("aria-label", label);
  // Replaces the handler of the gallery opened before
  button.onclick = (e): void => {
    e.stopPropagation();
    onclick();
  };
}
