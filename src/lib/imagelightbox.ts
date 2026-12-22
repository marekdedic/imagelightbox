import type {
  ILBLabels,
  ILBOptions,
  ResolvedOptions,
} from "./interfaces/ILBOptions";

import { openHistory } from "./history";
import { State } from "./State";

declare global {
  interface Document {
    addEventListener(
      type: "ilb:error",
      listener: (
        this: Document,
        ev: CustomEvent<{
          anchor: HTMLAnchorElement;
          target: HTMLImageElement | HTMLVideoElement;
        }>,
      ) => void,
    ): void;
  }
}

export type { ILBLabels, ILBOptions };

export class ImageLightbox {
  private readonly s: State;

  public constructor(
    images:
      | Array<HTMLAnchorElement>
      | HTMLCollectionOf<HTMLAnchorElement>
      | NodeListOf<HTMLAnchorElement>,
    options?: Partial<ILBOptions>,
  ) {
    const opts: ResolvedOptions = Object.assign(
      {
        activity: true,
        allowedTypes: "",
        animationSpeed: 250,
        arrows: true,
        button: true,
        cachedImages: 25,
        caption: false,
        enableKeyboard: true,
        fullscreen: true,
        gutter: 10,
        history: false,
        navigation: false,
        overlay: true,
        preloadNext: true,
        quitOnDocClick: true,
        quitOnEnd: true,
        quitOnImgClick: false,
      },
      options,
      {
        // Merged on their own, so that setting one of them keeps the defaults of the others
        labels: Object.assign(
          {
            close: "Close",
            dialog: "Image gallery",
            fullscreen: "Toggle fullscreen",
            loading: "Loading",
            navigation: (imageNumber: number): string =>
              `Image ${imageNumber.toString()}`,
            navigationGroup: "Choose an image",
            next: "Next image",
            position: (imageNumber: number, imageCount: number): string =>
              `Image ${imageNumber.toString()} of ${imageCount.toString()}`,
            previous: "Previous image",
          },
          definedLabels(options?.labels),
        ),
      },
    );
    this.s = State(
      opts,
      images.length > 0 ? (images[0].dataset["imagelightbox"] ?? "") : "",
      Array.from(images),
    );

    if (opts.history) {
      this.openHistory();
    }
  }

  public addImages(
    images:
      | Array<HTMLAnchorElement>
      | HTMLCollectionOf<HTMLAnchorElement>
      | NodeListOf<HTMLAnchorElement>,
  ): void {
    this.s.addImages(Array.from(images));
  }

  public close(): void {
    this.s.close();
  }

  public next(): void {
    this.s.next();
  }

  public open(image?: HTMLAnchorElement): void {
    this.s.open(image === undefined ? 0 : this.s.images().indexOf(image));
  }

  public openHistory(): void {
    openHistory(
      this.s.set(),
      this.s.images(),
      (index: number, skipHistory?: boolean) => {
        this.s.open(index, skipHistory);
      },
    );
  }

  public previous(): void {
    this.s.previous();
  }
}

/*
 * Object.assign would copy a label set to undefined, which plain JavaScript
 * can pass, over its default.
 */
function definedLabels(
  labels: Partial<ILBLabels> | undefined,
): Partial<ILBLabels> {
  const defined: Partial<ILBLabels> = {};
  if (labels === undefined) {
    return defined;
  }
  for (const key of Object.keys(labels) as Array<keyof ILBLabels>) {
    if (labels[key] !== undefined) {
      Object.assign(defined, { [key]: labels[key] });
    }
  }
  return defined;
}
