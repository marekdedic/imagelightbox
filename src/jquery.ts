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
