import type { ILBOptions } from "./interfaces/ILBOptions";
import type { Media } from "./interfaces/Media";
import type { Navigation } from "./interfaces/Navigation";

/**
 * Returns a function that stops handling the clicks.
 */
export function attachClicks(
  media: Media,
  options: ILBOptions,
  navigation: Navigation,
): () => void {
  const imageElement: HTMLElement = media.element();

  function onClick(e: MouseEvent): void {
    e.stopPropagation();
    if (!media.navigatesOnClick()) {
      return;
    }
    if (options.quitOnImgClick) {
      navigation.close();
      return;
    }
    /*
     * From where the image comes to rest, as it takes clicks while still
     * sliding in. The outgoing one may be of another size, so a click near the
     * boundary can go the other way than what is visible suggests.
     */
    const slideOffset = parseFloat(getComputedStyle(imageElement).left) || 0;
    const xPosRelativeToImage =
      (e.clientX - (imageElement.offsetLeft - slideOffset)) /
      imageElement.offsetWidth;
    if (xPosRelativeToImage <= 1 / 3) {
      navigation.previous();
    } else {
      navigation.next();
    }
  }

  imageElement.addEventListener("click", onClick);
  return () => {
    imageElement.removeEventListener("click", onClick);
  };
}
