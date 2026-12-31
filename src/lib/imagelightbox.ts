import type {
  ILBLabels,
  ILBOptions,
  ResolvedOptions,
} from "./interfaces/ILBOptions";

import { openHistory } from "./history";
import { State } from "./State";

declare global {
  interface DocumentEventMap {
    "ilb:error": CustomEvent<{
      anchor: HTMLAnchorElement;
      target: HTMLImageElement | HTMLVideoElement;
    }>;
  }
}

export type { ILBLabels, ILBOptions };

type Links =
  | Array<HTMLAnchorElement>
  | HTMLCollectionOf<HTMLAnchorElement>
  | NodeListOf<HTMLAnchorElement>;

const defaultLabels: ILBLabels = {
  close: "Close",
  dialog: "Image gallery",
  fullscreen: "Toggle fullscreen",
  loading: "Loading",
  navigation: (imageNumber) => `Image ${imageNumber.toString()}`,
  navigationGroup: "Choose an image",
  next: "Next image",
  position: (imageNumber, imageCount) =>
    `Image ${imageNumber.toString()} of ${imageCount.toString()}`,
  previous: "Previous image",
};

const defaultOptions: Omit<ILBOptions, "labels"> = {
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
};

export class ImageLightbox {
  private readonly state: State;

  public constructor(images: Links, options?: Partial<ILBOptions>) {
    const resolvedOptions: ResolvedOptions = Object.assign(
      {},
      defaultOptions,
      definedOnly(options),
      {
        // Merged on their own, so that setting one of them keeps the defaults of the others
        labels: Object.assign({}, defaultLabels, definedOnly(options?.labels)),
      },
    );
    this.state = State(resolvedOptions, Array.from(images));

    if (resolvedOptions.history) {
      this.openHistory();
    }
  }

  public addImages(images: Links): void {
    this.state.addImages(Array.from(images));
  }

  public close(): void {
    this.state.close();
  }

  public destroy(): void {
    this.state.destroy();
  }

  public next(): void {
    this.state.next();
  }

  public open(image?: HTMLAnchorElement): void {
    this.state.open(
      image === undefined ? 0 : this.state.images().indexOf(image),
    );
  }

  public openHistory(): void {
    openHistory(this.state);
  }

  public previous(): void {
    this.state.previous();
  }
}

/*
 * Object.assign would copy a value set to undefined, which plain JavaScript
 * can pass, over its default.
 */
function definedOnly<T extends object>(values: T | undefined): Partial<T> {
  const defined: Partial<T> = {};
  for (const [key, value] of Object.entries(values ?? {})) {
    if (value !== undefined) {
      Object.assign(defined, { [key]: value });
    }
  }
  return defined;
}
