import type { ILBOptions } from "./interfaces/ILBOptions";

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

export type { ILBOptions };

export class ImageLightbox {
  private readonly s: State;

  public constructor(
    images:
      | Array<HTMLAnchorElement>
      | HTMLCollectionOf<HTMLAnchorElement>
      | NodeListOf<HTMLAnchorElement>,
    options?: Partial<ILBOptions>,
  ) {
    // eslint-disable-next-line prefer-object-spread -- At the ES2017 target, a spread needs a helper of over a kilobyte
    const opts: ILBOptions = Object.assign(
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
    if (image === undefined) {
      this.s.open(0);
    } else {
      this.s.openWithImage(image);
    }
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
