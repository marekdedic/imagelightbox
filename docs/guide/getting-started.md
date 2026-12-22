# Getting started

Imagelightbox turns a set of links to images into a gallery. Clicking on any of the links opens its image over the page, and from there the visitor can move through the rest of the set.

<Demo name="getting-started" />

## Installation

```sh
npm install imagelightbox
```

## Your first gallery

### 1. Write the links

A gallery is a set of links, each pointing to a full-size image. Usually, there is a thumbnail in each of them.

```html
<a href="image_1.jpg" data-imagelightbox="holiday">
  <img src="thumbnail_1.jpg" alt="The sun setting behind a tree">
</a>
<a href="image_2.jpg" data-imagelightbox="holiday">
  <img src="thumbnail_2.jpg" alt="Three elephants walking down a dirt road">
</a>
```

The value of `data-imagelightbox` is the name of the gallery. It is up to you what it is.

The `alt` of the thumbnail also describes the full-size image to people using a screen reader, so it is worth filling in.

### 2. Load the styles

Import the styles from your CSS:

```css
@import "imagelightbox";
```

This needs a bundler that supports the `style` field of packages, such as Vite. Otherwise, use the file `dist/imagelightbox.css` from the package.

### 3. Create the gallery

```js
import { ImageLightbox } from "imagelightbox";

new ImageLightbox(
  document.querySelectorAll('a[data-imagelightbox="holiday"]'),
);
```

The links have to be on the page by the time this runs. That's all – the gallery now works as the one above.

::: warning Server-side rendering
The library needs the DOM as soon as it is imported. If your pages are rendered on a server, import it only in the browser, for example with `await import("imagelightbox")` once your component has been mounted.
:::

## Without a bundler

You can also load the library with a `<script>` tag. It is then available as `imagelightbox.ImageLightbox`:

```html
<!DOCTYPE html>
<html>
  <head>
    <link rel="stylesheet" href="node_modules/imagelightbox/dist/imagelightbox.css">
  </head>
  <body>
    <a href="image_1.jpg" data-imagelightbox="holiday">
      <img src="thumbnail_1.jpg" alt="The sun setting behind a tree">
    </a>
    <a href="image_2.jpg" data-imagelightbox="holiday">
      <img src="thumbnail_2.jpg" alt="Three elephants walking down a dirt road">
    </a>

    <script src="node_modules/imagelightbox/dist/imagelightbox.umd.cjs"></script>
    <script>
      new imagelightbox.ImageLightbox(
        document.querySelectorAll('a[data-imagelightbox="holiday"]'),
      );
    </script>
  </body>
</html>
```

## Setting options

The second argument is an object with [options](/reference/options). For example, this gallery has captions and a dot for each image:

<Demo
  name="getting-started-options"
  :options="{ caption: true, navigation: true }"
/>

```js
new ImageLightbox(
  document.querySelectorAll('a[data-imagelightbox="holiday"]'),
  {
    caption: true,
    navigation: true,
  },
);
```

## What next?

- [Controls & closing](/guide/controls) – choose what is shown and how the lightbox closes
- [Captions & descriptions](/guide/captions) – add text to your images
- [Video](/guide/video) – put videos in a gallery
- [History & permalinks](/guide/history) – give each image its own URL
- [Options](/reference/options) – everything that can be set
