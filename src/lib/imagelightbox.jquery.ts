import $ from "jquery";

import type { ILBOptions } from "./interfaces/ILBOptions";

import { ImageLightbox } from "./imagelightbox";

declare global {
  interface JQuery {
    addToImageLightbox(elements: JQuery<HTMLAnchorElement>): void;
    imageLightbox(opts?: Partial<ILBOptions>): JQuery;
    loadNextImage(): void;
    loadPreviousImage(): void;
    openHistory(): void;
    quitImageLightbox(): JQuery;
    startImageLightbox(element?: JQuery<HTMLAnchorElement>): void;
  }
}

$.fn.imageLightbox = function (opts?: Partial<ILBOptions>): JQuery {
  const lightbox = new ImageLightbox(
    this.get() as Array<HTMLAnchorElement>,
    opts,
  );

  this.addToImageLightbox = (elements: JQuery<HTMLAnchorElement>): void => {
    lightbox.addImages(elements.get());
  };

  this.openHistory = (): void => {
    lightbox.openHistory();
  };

  this.loadPreviousImage = (): void => {
    lightbox.previous();
  };

  this.loadNextImage = (): void => {
    lightbox.next();
  };

  this.quitImageLightbox = function (): JQuery {
    lightbox.close();
    return this;
  };

  this.startImageLightbox = (image?: JQuery<HTMLAnchorElement>): void => {
    // An empty object has no element, which open() would take as a call without an image
    if (image?.length === 0) {
      return;
    }
    lightbox.open(image?.get(0));
  };

  return this;
};

// The trigger() method also calls on<type> handlers, which for "error" include window.onerror.
// It skips them for types with a colon, so an alias delivered as "error" is triggered instead.
$.event.special["ilb2:error"] = { bindType: "error", delegateType: "error" };

const doc = $(document);
doc.on("ilb:start", (e) => {
  $("#ilb-container").trigger("start.ilb2", e.target);
});
doc.on("ilb:quit", () => {
  $("#ilb-container").trigger("quit.ilb2");
});
doc.on("ilb:loaded", () => {
  $("#ilb-container").trigger("loaded.ilb2");
});
doc.on("ilb:previous", (e) => {
  $("#ilb-container").trigger("previous.ilb2", e.target);
});
doc.on("ilb:next", (e) => {
  $("#ilb-container").trigger("next.ilb2", e.target);
});
doc.on("ilb:error", (e) => {
  $("#ilb-container").trigger("ilb2:error.ilb2", e.detail);
});
