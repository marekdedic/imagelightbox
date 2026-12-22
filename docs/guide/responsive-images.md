# Responsive images

To let the browser choose from several sizes of an image, use `data-ilb2-srcset` and `data-ilb2-sizes`. They work the same as the [`srcset`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLImageElement/srcset) and [`sizes`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLImageElement/sizes) attributes of an `<img>`.

<Demo name="responsive-images" responsive />

```html
<a
  href="image_1.jpg"
  data-ilb2-srcset="image_1_small.jpg 600w, image_1.jpg 1200w"
  data-ilb2-sizes="80vw"
  data-imagelightbox="holiday"
>
  <img src="thumbnail_1.jpg" alt="The sun setting behind a tree">
</a>
```

The `href` isn't required then, but the link won't work without JavaScript if you leave it out.

## Space around the image

An image is never larger than its own size and always fits on the screen, with some space left around it. Set how much with the `gutter` option, in percent of the window.
