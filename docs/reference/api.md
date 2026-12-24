# API

## `ImageLightbox`

```ts
import { ImageLightbox } from "imagelightbox";

new ImageLightbox(images, options?);
```

- `images` – the links of the gallery, as an array, a `NodeList` or an `HTMLCollection` of `<a>` elements
- `options` – an object with [options](/reference/options), all of them optional

An empty list of links is fine, as they can be added later.

### `open(image?)`

Opens the lightbox on the given link, or on the first image if there is none. Nothing happens if the link isn't in the gallery, or if a gallery is already open.

### `close()`

Closes the lightbox.

### `next()`

Goes to the next image.

### `previous()`

Goes to the previous image.

### `addImages(images)`

Adds links to the end of the gallery. Those that are already in it, or repeated in `images`, are skipped.

### `openHistory()`

Opens the image given by the URL of the page, if it is in this gallery. With the `history` option, this is done when the gallery is created, so you only need to call it after [adding images](/guide/history#images-added-later). It does nothing while a gallery is open.

### `destroy()`

Takes the gallery off its links, for when the page removes or replaces them. See [Removing a gallery](/guide/scripting#removing-a-gallery). An open lightbox disappears at once, without a transition, and dispatches `ilb:quit`, but the URL stays as it is. The other methods do nothing afterwards.

## Events

All of the events bubble, so you can listen to them on `document`.

| Event          | Dispatched when                                                                           | Target                 |
| -------------- | ----------------------------------------------------------------------------------------- | ---------------------- |
| `ilb:start`    | The lightbox is opened                                                                    | The link of the image  |
| `ilb:loaded`   | The current image or video is loaded and starts to be shown, each time it is navigated to | The lightbox           |
| `ilb:next`     | The lightbox goes to the next image                                                       | The link of that image |
| `ilb:previous` | The lightbox goes to the previous image                                                   | The link of that image |
| `ilb:error`    | An image or video fails to load                                                           | The lightbox           |
| `ilb:quit`     | The lightbox is closed, or its gallery is destroyed while it is open                      | The lightbox           |

`ilb:next` and `ilb:previous` aren't dispatched when the image is changed in another way, such as by the navigation dots.

`ilb:error` is a `CustomEvent`, whose `detail` has these properties:

| Property | Type                                     | Description                       |
| -------- | ---------------------------------------- | --------------------------------- |
| `anchor` | `HTMLAnchorElement`                      | The link of the image or video    |
| `target` | `HTMLImageElement` \| `HTMLVideoElement` | The element that failed to load   |

See [Events](/guide/events) for more on using them.

## Types

The package comes with TypeScript types. Apart from the class, it exports `ILBOptions` and `ILBLabels`:

```ts
import { ImageLightbox, type ILBOptions } from "imagelightbox";

const options: Partial<ILBOptions> = { caption: true };
```
