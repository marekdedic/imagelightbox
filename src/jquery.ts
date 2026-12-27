import $ from "jquery";

import "./lib/imagelightbox.jquery";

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

$(document).on("error.ilb2", (e, detail: { anchor: HTMLAnchorElement }) => {
  // eslint-disable-next-line no-console -- Used in tests
  console.log(
    `${e.type}.${e.namespace ?? ""}`,
    detail.anchor.dataset["testid"],
  );
});
