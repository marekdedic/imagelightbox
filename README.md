# imagelightbox

[![NPM Version](https://img.shields.io/npm/v/imagelightbox?logo=npm)](https://www.npmjs.com/package/imagelightbox)
[![GitHub Actions Workflow Status](https://img.shields.io/github/actions/workflow/status/marekdedic/imagelightbox/CI.yml?branch=master&logo=github)](https://github.com/marekdedic/imagelightbox/actions)
[![Codecov (with branch)](https://img.shields.io/codecov/c/github/marekdedic/imagelightbox/master?logo=codecov)](https://app.codecov.io/gh/marekdedic/imagelightbox)
[![NPM Downloads](https://img.shields.io/npm/dm/imagelightbox?logo=npm)](https://www.npmjs.com/package/imagelightbox)
[![NPM License](https://img.shields.io/npm/l/imagelightbox)](https://github.com/marekdedic/imagelightbox/blob/master/LICENSE)
[![RelativeCI native bundle](https://badges.relative-ci.com/badges/mqvYqDg4xPM2gcxviDAG?branch=master&style=flat)](https://app.relative-ci.com/projects/mqvYqDg4xPM2gcxviDAG)
[![RelativeCI jquery bundle](https://badges.relative-ci.com/badges/99MW2QOdJusoWoLHsKkr?branch=master&style=flat)](https://app.relative-ci.com/projects/99MW2QOdJusoWoLHsKkr)

Image Lightbox, Responsive and Touch‑friendly.

This is a fork of the lightbox plugin created by [Osvaldas Valutis](http://osvaldas.info/image-lightbox-responsive-touch-friendly/).

See most of the available options at the [Demo Page](http://marekdedic.github.io/imagelightbox/)

## Requirements and Browser support

* All major desktop browsers and versions as well as mobile browsers on Android and iOS.

## How to install

```sh
$ npm install --save imagelightbox
```

After that include the `dist/imagelightbox.css` and `dist/imagelightbox.umd.cjs` files. Alternatively, you can use the `dist/imagelightbox.js` file if you are using ES6 modules.

If you prefer to use jQuery, there are also jQuery versions available in `dist/imagelightbox.jquery.umd.cjs` or `dist/imagelightbox.jquery.js`. These mostly adapt the interface of the library to work with jQuery types and emit jQuery events. These are here mostly for legacy reasons and their use is discouraged.

TypeScript declarations are bundled with the package, so no separate `@types` package is needed.

## How to use

```html
<!DOCTYPE html>
<html>
    <head>
        <link rel="stylesheet" href="node_modules/imagelightbox/dist/imagelightbox.css">
        <script src="node_modules/imagelightbox/dist/imagelightbox.umd.cjs"></script>
        <script>
            new Imagelightbox(
                document.querySelectorAll('a[data-imagelightbox="xyz"]'),
            )
        </script>
    </head>
    <body>
        <a data-imagelightbox="xyz" href="image_1.jpg">
            <img src="thumbnail_1.jpg" alt="Caption 1"/>
        </a>
        <a data-imagelightbox="xyz" href="image_2.jpg">
            <img src="thumbnail_2.jpg" alt="Caption 2"/>
        </a>
    </body>
</html>
```

## Options

You can pass an object with options to the `ImageLightbox` constructor as a second argument. In TypeScript, the option type is exported as `ILBOptions`:

```ts
import { ImageLightbox, type ILBOptions } from "imagelightbox";

const options: Partial<ILBOptions> = { caption: true };
```

The available options are:

| Option           | Type      | Default value | Description |
| ---------------- | --------- | ------------- | --- |
| `activity`       | `boolean` | `true`        | Whether to show an activity indicator when loading or changing the images |
| `allowedTypes`   | `string`  | `""`          | A list of allowed file types. Use an empty string to allow any type. |
| `animationSpeed` | `number`  | `250`         | The duration (in milliseconds) of all animations. When the user prefers reduced motion, there are no animations at all. |
| `arrows`         | `boolean` | `true`        | Whether to show navigation arrows |
| `button`         | `boolean` | `true`        | Whether to show a close button |
| `cachedImages`   | `number`  | `25`          | How many of the most recently shown images to keep loaded, so that they are shown again without loading. `0` loads an image again each time it is shown. Videos are always kept, unless they fail to load. |
| `caption`        | `boolean` | `false`       | Whether to show image captions, if they are available |
| `enableKeyboard` | `boolean` | `true`        | Whether to enable keyboard navigation (previous/next with arrows). Escape closes the lightbox regardless, unless the page stops the propagation of its `keyup` event. |
| `history`        | `boolean` | `false`       | Whether to save the current lightbox state to the browser history and add perma-linkable URLs |
| `labels`         | `Partial<ILBLabels>` | see below | The accessible names of the lightbox controls, read by screen readers |
| `fullscreen`     | `boolean` | `true`        | Whether to show a button that switches the page to fullscreen |
| `gutter`         | `number`  | `10`          | The minimum amount of free space (in % relative to the window size) to always keep around the image |
| `navigation`     | `boolean` | `false`       | Whether to show a navigation (panel with clickable dots for each image) |
| `overlay`        | `boolean` | `true`        | Whether to show a dark page overlay under the image |
| `preloadNext`    | `boolean` | `true`        | Whether to start preloading the next image upon navigation |
| `quitOnEnd`      | `boolean` | `true`        | Whether to close the lightbox when navigation past the last image. Alternatively, the lightbox just loops to the first image. |
| `quitOnImgClick` | `boolean` | `false`       | Whether to close the lightbox when the image is clicked or tapped. Alternatively, the previous/next image is shown based on the position of the click. |
| `quitOnDocClick` | `boolean` | `true`        | Whether to close the lightbox when clicking outside of the image. |

The `labels` option takes an object with any of the following keys. The ones left out keep their default value. In TypeScript, its type is exported as `ILBLabels`.

| Label        | Type                              | Default value            | Description |
| ------------ | --------------------------------- | ------------------------ | --- |
| `close`      | `string`                          | `"Close"`                | The close button |
| `dialog`     | `string`                          | `"Image gallery"`        | The lightbox itself. Its caption, if shown, is its description. |
| `fullscreen` | `string`                          | `"Toggle fullscreen"`    | The fullscreen button |
| `loading`    | `string`                          | `"Loading"`              | Announced when an image has been loading for a second, if `activity` is enabled |
| `navigation` | `(imageNumber: number) => string` | ``(n) => `Image ${n}` `` | Each navigation dot. Images are numbered from 1. |
| `navigationGroup` | `string` | `"Choose an image"` | The group of the navigation dots |
| `next`       | `string`                          | `"Next image"`           | The right arrow |
| `position`   | `(imageNumber: number, imageCount: number) => string` | ``(n, count) => `Image ${n} of ${count}` `` | Announced each time an image is shown, followed by its description (the `alt` of the thumbnail, or its caption). Images are numbered from 1. |
| `previous`   | `string`                          | `"Previous image"`       | The left arrow |

## Opening the lightbox with a JavaScript call

The lightbox can be opened with the `open()` method call.

### Example:

```js
import { ImageLightbox } from "imagelightbox";

const gallery = new ImageLightbox(
    document.querySelectorAll('a[data-imagelightbox="xyz"]'),
);
gallery.open();
```
### Example: Open specific image

```js
import { ImageLightbox } from "imagelightbox";

const gallery = new ImageLightbox(
    document.querySelectorAll('a[data-imagelightbox="xyz"]'),
);
gallery.open(
    document.querySelectorAll('a[href="image_1.jpg"]').item(0),
);
```

## Adding captions to lightbox

To use captions, add an "ilb2-caption" data-attribute to the element, or as a fallback value, the `alt` attribute of the thumbnail image is used.

```html
<a data-imagelightbox="xyz" data-ilb2-caption="caption text" href="image.jpg">
    <img src="thumbnail.jpg" alt="Fallback caption" />
</a>
```

The image in the lightbox gets the `alt` attribute of the thumbnail image as its alternative text for screen readers, or as a fallback value, the "ilb2-caption" data-attribute. This is independent of the `caption` option.

## Fullscreen

To enable fullscreen, set the `fullscreen` option to true. The user can then switch the page to fullscreen with the fullscreen button in the lightbox.

## Video

Videos can be displayed in lightbox by including a `data-ilb2-video` attribute in the link. This attribute should contain a JSON-encoded list of parameters as they would be in an HTML5 video tag. For multiple video sources, the `sources` field can be added, containing a list of similarily encoded HTML5 source tags.

```html
<a data-imagelightbox="xyz" data-ilb2-video='{"controls": "controls", "autoplay": "autoplay", "sources": [{"src": "images/video.m4v", "type": "video/mp4"}], "width": 1920, "height": 1080}'>
    <img src="images/video-thumb.jpg">
</a>
```

The metadata of every video in a gallery is loaded as soon as the gallery is created. To avoid that, give a video `"preload": "none"`: its metadata is then loaded only once it is opened, or once it is next and `preloadNext` is on.

## Custom events

The lightbox dispatches custom events upon opening, closing, image loading, and when either the next or previous image is requested (beware that these are not dispatched when the image is changed in other ways, such as the navigation panel).
These events are, respectively, `ilb:start`, `ilb:quit`, `ilb:loaded`, `ilb:next`, and `ilb:previous`.
When an image or video fails to load and so cannot be shown, `ilb:error` is dispatched with the failed `<img>` or `<video>` element as `detail.target` and its link as `detail.anchor`. A failure is reported only while the image or video is the current item: one that fails after the lightbox has moved past it or has been closed is not reported then. An image or video that has failed is requested again each time it is opened, and is reported if it fails again. So is a video whose `data-ilb2-video` isn't valid JSON, has a value of the wrong type, or names no source: it doesn't stop the rest of the gallery from working. An image or video that fails and then loads after all is shown, if the browser tries again: for example, Chrome and Firefox, but not Safari, load another `srcset` candidate after a resize. An image is reported at most once each time it is opened, and not at all once it has been shown, for example when a resize switches it to a `srcset` candidate that fails. A video that fails later, during playback, is not reported.

`ilb:start`, `ilb:next` and `ilb:previous` are dispatched once the lightbox has changed: when they fire, the lightbox is already open, or the new image is already the current one.
A listener may therefore redirect the lightbox by calling `close()`, `next()` or `previous()`, for example to skip an image. With `history` enabled, such a call replaces the history entry of the change that fired the event instead of adding another one.
The events are dispatched synchronously, so an event caused by a listener this way reaches the listeners after it before the event that caused it does.

Usage example:

```js
document.addEventListener("ilb:start", (e) => {
    console.log("The lightbox was started with element: ");
    console.log(e.target);
});
document.addEventListener("ilb:quit", () => {
    console.log("The lightbox was closed.");
});
document.addEventListener("ilb:loaded", () => {
    console.log("A new image was loaded");
});
document.addEventListener("ilb:previous", (e) => {
    console.log("Previous image: ");
    console.log(e.target);
});
document.addEventListener("ilb:next", (e) => {
    console.log("Next image: ");
    console.log(e.target);
});
document.addEventListener("ilb:error", (e) => {
    console.log("Error loading image or video");
    console.log(e.detail.anchor);
    console.log(e.detail.target);
});
```
## Using multiple lighboxes

Imagelightbox supports multiple independent image sets on the same page, each initialized indepently.

For example:

```html
<a data-imagelightbox="a" href="image_1.jpg">
    <img src="thumbnail_1.jpg" alt="caption"/>
</a>
<a data-imagelightbox="a" href="image_2.jpg">
    <img src="thumbnail_2.jpg" alt="caption"/>
</a>

<a data-imagelightbox="b" href="image_3.jpg">
    <img src="thumbnail_3.jpg" alt="caption"/>
</a>
<a data-imagelightbox="b" href="image_4.jpg">
    <img src="thumbnail_4.jpg" alt="caption"/>
</a>
```
When the user clicks any of the thumbnails with a data-imagelightbox value of "a", only those images will appear in the 
lightbox. The same is true when clicking an image with data-imagelightbox value of "b" and any other.

## Adding images dynamically to lightbox

More images can be added to the lightbox after it has been initialized.

### Example:

```js
import { ImageLightbox } from "imagelightbox";

const lightbox = new ImageLightbox(
    document.querySelectorAll('a[data-imagelightbox="xyz"]'),
)
const newAnchor = document.createElement("a");
newAnchor.dataset.imagelightbox = "xyz";
newAnchor.href = "images/demo4.jpg";

const newImg = document.createElement("img");
newImg.src = "images/thumb4.jpg";
newAnchor.appendChild(newImg);

lightbox.addImages([newAnchor]);
```

## Permalinks & History

When history is enabled, upon clicking on an image, the query field `imageLightboxIndex=X` is added to the URL, where `X` is the index of the currently opened image. This means that such an URL can be copied and used as a permanent link to that particular image. When somebody opens the URL, the lightbox will be open on the image in question. Another query field `imageLightboxSet=Y` is added as well, where `Y` is the value of `data-imagelightbox`, to distinguish between the sets in one page. It may only be left out of a link if the images have no `data-imagelightbox` value.

Each gallery with history therefore needs its own `data-imagelightbox` value, and at most one of them may be without one. The URL can't tell apart galleries that share a value, so the lightbox logs a warning about them in the browser console.

In some cases, this could lead to a different image being opened, for example if new images have been added to the set, or if the order of the images has changed. To solve this issue, whenever the HTML attribute `data-ilb2-id=X` is present in the image tag, this value is used instead of the image index (this means this id has to be different for each image and mustn't change over time to keep links working).

### Example:

```html
<a href="image1.jpg" data-imagelightbox="images" data-ilb2-id="img1">
    <img src="thumb1.jpg">
</a>
<a href="image2.jpg" data-imagelightbox="images" data-ilb2-id="img2">
    <img src="thumb2.jpg">
</a>
<a href="image3.jpg" data-imagelightbox="images" data-ilb2-id="img3">
    <img src="thumb3.jpg">
</a>

<script>
    new Imagelightbox(
        document.querySelectorAll('a[data-imagelightbox="images"]'),
        {
            history: true,
        },
    )
</script>
```

If you want a dynamically add images after the page has loaded and still support direct links to them, you have to call `lightbox.openHistory()` manually on the lightbox object yourself after adding the image.

## Changelog

You can find all notable changes to this project in the [GitHub releases](https://github.com/marekdedic/imagelightbox/releases).

## See also

Used by https://wordpress.org/plugins/skaut-google-drive-gallery/
