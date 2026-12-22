import { getContainer } from "./container";
import "./navigation.css";
import { TransitionDirection } from "./TransitionDirection";

const navigation = document.createElement("div");
navigation.classList.add("ilb-navigation");
navigation.setAttribute("role", "group");
navigation.addEventListener("click", (e) => {
  e.stopPropagation();
});

// Of the open gallery, set when its navigation is built
let getCurrent: () => number | null = () => null;
let changeTo: (
  index: number,
  transitionDirection: TransitionDirection,
) => void = () => undefined;
let buttonSpeed = 0;
let buttonLabel: (imageNumber: number) => string = () => "";

export function addNavigationItems(count: number): void {
  for (let i = 0; i < count; i++) {
    // The buttons are only ever appended, so each keeps its index
    const index = navigation.children.length;
    const button = document.createElement("button");
    button.setAttribute("type", "button");
    button.setAttribute("aria-label", buttonLabel(index + 1));
    button.style.transition = `background-color ${buttonSpeed.toString()}ms ease`;
    button.addEventListener("click", () => {
      const current = getCurrent();
      if (current === null || index === current) {
        return;
      }
      changeTo(
        index,
        index < current ? TransitionDirection.Left : TransitionDirection.Right,
      );
    });
    navigation.appendChild(button);
  }
}

export function addNavigationToDOM(
  count: number,
  currentIndexFn: () => number | null,
  change: (index: number, transitionDirection: TransitionDirection) => void,
  animationSpeed: number,
  label: (imageNumber: number) => string,
  groupLabel: string,
): void {
  navigation.setAttribute("aria-label", groupLabel);
  getCurrent = currentIndexFn;
  changeTo = change;
  buttonSpeed = animationSpeed;
  buttonLabel = label;
  navigation.textContent = "";
  addNavigationItems(count);
  const currentIndex = currentIndexFn();
  if (currentIndex !== null) {
    changeNavigationCurrent(currentIndex);
  }
  getContainer().appendChild(navigation);
}

export function changeNavigationCurrent(currentIndex: number): void {
  for (let i = 0; i < navigation.children.length; i++) {
    navigation.children.item(i)?.classList.remove("ilb-navigation-active");
    navigation.children.item(i)?.removeAttribute("aria-current");
  }
  const current = navigation.children.item(currentIndex);
  current?.classList.add("ilb-navigation-active");
  current?.setAttribute("aria-current", "true");
}
