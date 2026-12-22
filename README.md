# imagelightbox

[![NPM Version](https://img.shields.io/npm/v/imagelightbox?logo=npm)](https://www.npmjs.com/package/imagelightbox)
[![GitHub Actions Workflow Status](https://img.shields.io/github/actions/workflow/status/marekdedic/imagelightbox/CI.yml?branch=master&logo=github)](https://github.com/marekdedic/imagelightbox/actions)
[![Codecov (with branch)](https://img.shields.io/codecov/c/github/marekdedic/imagelightbox/master?logo=codecov)](https://app.codecov.io/gh/marekdedic/imagelightbox)
[![NPM Downloads](https://img.shields.io/npm/dm/imagelightbox?logo=npm)](https://www.npmjs.com/package/imagelightbox)
[![NPM License](https://img.shields.io/npm/l/imagelightbox)](https://github.com/marekdedic/imagelightbox/blob/master/LICENSE)
[![Documentation](https://img.shields.io/badge/docs-vitepress-blue?logo=vite)](https://marekdedic.github.io/imagelightbox/)
[![RelativeCI native bundle](https://badges.relative-ci.com/badges/mqvYqDg4xPM2gcxviDAG?branch=master&style=flat)](https://app.relative-ci.com/projects/mqvYqDg4xPM2gcxviDAG)
[![RelativeCI jquery bundle](https://badges.relative-ci.com/badges/99MW2QOdJusoWoLHsKkr?branch=master&style=flat)](https://app.relative-ci.com/projects/99MW2QOdJusoWoLHsKkr)

A responsive, touch-friendly and accessible lightbox for images and videos, with no dependencies.

**[Documentation & live demos](https://marekdedic.github.io/imagelightbox/)**

## Installation

```sh
npm install imagelightbox
```

## Usage

Write a set of links to images:

```html
<a href="image_1.jpg" data-imagelightbox="holiday">
  <img src="thumbnail_1.jpg" alt="The sun setting behind a tree">
</a>
<a href="image_2.jpg" data-imagelightbox="holiday">
  <img src="thumbnail_2.jpg" alt="Three elephants walking down a dirt road">
</a>
```

Import the styles from your CSS:

```css
@import "imagelightbox";
```

And turn the links into a gallery:

```js
import { ImageLightbox } from "imagelightbox";

new ImageLightbox(
  document.querySelectorAll('a[data-imagelightbox="holiday"]'),
);
```

See [Getting started](https://marekdedic.github.io/imagelightbox/guide/getting-started.html) for more, including how to use the library without a bundler, and the list of all [options](https://marekdedic.github.io/imagelightbox/reference/options.html).

## Browser support

All major desktop browsers, as well as mobile browsers on Android and iOS.

## Changelog

You can find all notable changes to this project in the [GitHub releases](https://github.com/marekdedic/imagelightbox/releases).

## Credits

This is a fork of the lightbox plugin created by [Osvaldas Valutis](http://osvaldas.info/image-lightbox-responsive-touch-friendly/). The photos in the documentation were taken by [rejas](https://www.veeck.de), who has also maintained the project for several years.

Used by https://wordpress.org/plugins/skaut-google-drive-gallery/
