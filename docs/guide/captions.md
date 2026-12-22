# Captions & descriptions

## Showing captions

Turn on the `caption` option and add the text to the links as `data-ilb2-caption`. An image without one uses the `alt` of its thumbnail.

<Demo
  name="captions"
  :options="{ caption: true }"
  :attributes="[{ 'data-ilb2-caption': 'Sunset in Tanzania' }]"
/>

```html
<!-- The caption is "Sunset in Tanzania" -->
<a href="image_1.jpg" data-imagelightbox="holiday" data-ilb2-caption="Sunset in Tanzania">
  <img src="thumbnail_1.jpg" alt="The sun setting behind a tree">
</a>
<!-- The caption is "Three elephants walking down a dirt road" -->
<a href="image_2.jpg" data-imagelightbox="holiday">
  <img src="thumbnail_2.jpg" alt="Three elephants walking down a dirt road">
</a>
```

```js
new ImageLightbox(links, {
  caption: true,
});
```

## Describing images for screen readers

The image in the lightbox is described by the `alt` of its thumbnail, or by `data-ilb2-caption` if the thumbnail has none. This works even if the `caption` option is off, so always give your thumbnails an `alt`.

## Translating the controls

The names of the buttons and the announcements for screen readers are in English by default. Translate them with the `labels` option. Those that you leave out stay as they are.

```js
new ImageLightbox(links, {
  labels: {
    close: "Zavřít",
    next: "Další obrázek",
    previous: "Předchozí obrázek",
    position: (imageNumber, imageCount) =>
      `Obrázek ${imageNumber} z ${imageCount}`,
  },
});
```

See the [list of all labels](/reference/options#labels).
