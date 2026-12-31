import { type ILBOptions, ImageLightbox } from "../../src/lib/imagelightbox";
import "../../src/lib/css.d";

declare const TEST: boolean | undefined;
const isTest: boolean = typeof TEST === "undefined" ? false : TEST;

// Animations are only off under test, so that the test pages can also be tried out by hand
export function createGallery(
  images: Array<HTMLAnchorElement> | NodeListOf<HTMLAnchorElement>,
  options: Partial<ILBOptions> = {},
): ImageLightbox {
  return new ImageLightbox(images, {
    ...(isTest && { animationSpeed: 0 }),
    ...options,
  });
}

export function links(set: string): NodeListOf<HTMLAnchorElement> {
  return document.querySelectorAll(`a[data-imagelightbox="${set}"]`);
}
