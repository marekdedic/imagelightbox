import $ from "jquery";

import "../../src/lib/imagelightbox.jquery";

const gallery = $('a[data-imagelightbox="jquery"]');
gallery.imageLightbox({ animationSpeed: 0 });

$(".jquery_start").on("click", () => {
  gallery.startImageLightbox();
});
$(".jquery_start_third").on("click", () => {
  gallery.startImageLightbox($<HTMLAnchorElement>('a[data-testid="jquery-3"]'));
});
$(".jquery_start_empty").on("click", () => {
  gallery.startImageLightbox($<HTMLAnchorElement>("a.missing"));
});

$(".jquery_next").on("click", () => {
  gallery.loadNextImage();
});
$(".jquery_previous").on("click", () => {
  gallery.loadPreviousImage();
});
$(".jquery_quit").on("click", () => {
  gallery.quitImageLightbox();
});

// Its links are only added after it is constructed
const historyGallery = $<HTMLAnchorElement>([]);
historyGallery.imageLightbox({ animationSpeed: 0, history: true });
historyGallery.addToImageLightbox($('a[data-imagelightbox="jquery-history"]'));
historyGallery.openHistory();

for (const type of ["start", "quit", "loaded", "previous", "next"]) {
  $(document).on(`${type}.ilb2`, (e, target?: HTMLAnchorElement) => {
    // eslint-disable-next-line no-console -- Used in tests
    console.log(
      [`${e.type}.${e.namespace ?? ""}`, target?.dataset["testid"]]
        .filter((part) => part !== undefined)
        .join(" "),
    );
  });
}

$(document).on("error.ilb2", (e, detail: { anchor: HTMLAnchorElement }) => {
  // eslint-disable-next-line no-console -- Used in tests
  console.log(
    `${e.type}.${e.namespace ?? ""}`,
    detail.anchor.dataset["testid"],
  );
});
