import { getContainer } from "./container";
import "./navigation.css";
import {
  directionBetween,
  type TransitionDirection,
} from "./TransitionDirection";

interface NavigationOptions {
  change(index: number, transitionDirection: TransitionDirection): void;
  currentIndex(): number | null;
  groupLabel: string;
  label(imageNumber: number): string;
}

const navigation = document.createElement("div");
navigation.classList.add("ilb-navigation");
navigation.setAttribute("role", "group");
navigation.addEventListener("click", (e) => {
  e.stopPropagation();
});

// Of the open gallery, set when its navigation is built
let galleryOptions: NavigationOptions | null = null;

export function addNavigationItems(count: number): void {
  for (let i = 0; i < count; i++) {
    // The buttons are only ever appended, so each keeps its index
    const index = navigation.children.length;
    const button = document.createElement("button");
    button.setAttribute("type", "button");
    button.setAttribute("aria-label", galleryOptions?.label(index + 1) ?? "");
    button.addEventListener("click", () => {
      const current = galleryOptions?.currentIndex() ?? null;
      if (current === null || index === current) {
        return;
      }
      galleryOptions?.change(index, directionBetween(current, index));
    });
    navigation.appendChild(button);
  }
}

export function addNavigationToDOM(
  count: number,
  options: NavigationOptions,
): void {
  navigation.setAttribute("aria-label", options.groupLabel);
  galleryOptions = options;
  navigation.textContent = "";
  addNavigationItems(count);
  const current = options.currentIndex();
  if (current !== null) {
    changeNavigationCurrent(current);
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
