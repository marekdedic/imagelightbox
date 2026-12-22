# jQuery

There is also a version of the library for jQuery. It is meant for existing projects, so if you are starting a new one, use the [standard version](/guide/getting-started).

```js
import $ from "jquery";
import "imagelightbox/jquery";

const gallery = $('a[data-imagelightbox="holiday"]').imageLightbox({
  caption: true,
});
```

Without a bundler, load `dist/imagelightbox.jquery.umd.cjs` after jQuery. The styles and all of the [options](/reference/options) are the same.

## Methods

The methods are on the object returned by `imageLightbox()`.

| jQuery                         | Standard version    |
| ------------------------------ | ------------------- |
| `startImageLightbox(element?)` | `open(image?)`      |
| `quitImageLightbox()`          | `close()`           |
| `loadNextImage()`              | `next()`            |
| `loadPreviousImage()`          | `previous()`        |
| `addToImageLightbox(elements)` | `addImages(images)` |
| `openHistory()`                | `openHistory()`     |

## Events

The [standard events](/guide/events) are dispatched, and jQuery ones along with them: `start.ilb2`, `quit.ilb2`, `loaded.ilb2`, `next.ilb2`, `previous.ilb2` and `error.ilb2`. What is the target or the detail of the standard event is passed as the second argument:

```js
$(document).on("start.ilb2", (_, link) => {
  console.log("Opened from the link", link);
});
```
