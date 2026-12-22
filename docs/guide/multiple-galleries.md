# Multiple galleries

There can be any number of galleries on a page. Create each of them separately, with its own links and its own options. The visitor only moves through the images of the gallery they opened.

<Demo name="landscapes" :picture-count="2" />
<Demo name="animals" :options="{ navigation: true }" />

```html
<a href="image_1.jpg" data-imagelightbox="landscapes">…</a>
<a href="image_2.jpg" data-imagelightbox="landscapes">…</a>

<a href="image_3.jpg" data-imagelightbox="animals">…</a>
<a href="image_4.jpg" data-imagelightbox="animals">…</a>
```

```js
new ImageLightbox(
  document.querySelectorAll('a[data-imagelightbox="landscapes"]'),
);
new ImageLightbox(
  document.querySelectorAll('a[data-imagelightbox="animals"]'),
  {
    navigation: true,
  },
);
```

Only one gallery can be open at a time.
