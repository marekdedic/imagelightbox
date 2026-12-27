# History & permalinks

With the `history` option, each opened image gets its own URL and an entry in the browser history. The visitor can share a link to a particular image, and the Back button returns to the previous one.

<Demo name="history" :options="{ history: true }" />

```js
new ImageLightbox(
  document.querySelectorAll('a[data-imagelightbox="holiday"]'),
  {
    history: true,
  },
);
```

Open an image above and watch the address bar, or <a href="?imageLightboxIndex=1&imageLightboxSet=history" target="_blank">open the second image from a link</a>.

## What the URL looks like

Two fields are added to the query of the URL, and the rest of it is kept:

| Field                | Value                                                                  |
| -------------------- | ---------------------------------------------------------------------- |
| `imageLightboxIndex` | The position of the image, counted from 0, or [its ID](#stable-links)  |
| `imageLightboxSet`   | The name of the gallery, which is the value of `data-imagelightbox`    |

If there are more galleries with history on a page, each of them needs its own name. Otherwise, the URL can't tell them apart, and the library logs a warning in the console. At most one of the galleries may have no name at all, and `imageLightboxSet` is then empty in its URLs. A link that leaves the field out works as well.

## Stable links

A link with the position of an image leads elsewhere once you add or reorder images. To avoid that, give each link an ID, which is then used in the URL instead:

<Demo
  name="history-ids"
  :options="{ history: true }"
  :attributes="[
    { 'data-ilb2-id': 'sunset' },
    { 'data-ilb2-id': 'elephants' },
    { 'data-ilb2-id': 'path' },
  ]"
/>

```html
<a href="image_1.jpg" data-imagelightbox="holiday" data-ilb2-id="sunset">…</a>
<a href="image_2.jpg" data-imagelightbox="holiday" data-ilb2-id="elephants">…</a>
<a href="image_3.jpg" data-imagelightbox="holiday" data-ilb2-id="path">…</a>
```

The IDs have to be unique within the gallery and must not change over time.

Images without an ID are still linked to by their position. If the value in the URL matches both an ID and a position, the ID takes precedence. When only some of the images have an ID, avoid IDs that are just a number: with `data-ilb2-id="0"` on the third image, a link to the first one would open the third.

## Images added later

The URL is read when the gallery is created. If you [add images](/guide/scripting#adding-images) after that and want links to them to work, call `openHistory()` once they are added:

```js
gallery.addImages(newLinks);
gallery.openHistory();
```
