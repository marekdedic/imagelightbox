import type { Media } from "./interfaces/Media";

import { mediaDescription } from "./description";
import { Settlement } from "./Settlement";

export interface LoadingImage extends Media {
  element(): HTMLImageElement;
}

export function LoadingImage(image: HTMLAnchorElement): LoadingImage {
  const imageElement = document.createElement("img");
  const settlement = Settlement();
  // The image loads again, or loads after all, when it switches to another srcset candidate, e.g. on a resize
  imageElement.addEventListener("load", () => {
    settlement.settle(true);
  });
  imageElement.addEventListener("error", () => {
    settlement.settle(false);
  });
  imageElement.setAttribute("id", "ilb-image");
  imageElement.setAttribute("alt", mediaDescription(image));
  imageElement.setAttribute("src", image.getAttribute("href") ?? "");
  imageElement.setAttribute("srcset", image.dataset["ilb2Srcset"] ?? "");
  imageElement.setAttribute("sizes", image.dataset["ilb2Sizes"] ?? "");

  function element(): HTMLImageElement {
    return imageElement;
  }

  return {
    element,
    navigatesOnClick: () => true,
    onSettled: (callback) => settlement.onSettled(callback),
    shown: (): void => {
      // Nothing to start
    },
    swipeable: () => true,
  };
}
