# Options

Options are passed to `ImageLightbox` as the second argument. All of them are optional.

```js
new ImageLightbox(links, {
  caption: true,
  quitOnEnd: false,
});
```

| Option           | Type      | Default value | Description |
| ---------------- | --------- | ------------- | --- |
| `activity`       | `boolean` | `true`        | Whether to show an activity indicator when loading or changing the images |
| `allowedTypes`   | `string`  | `""`          | The allowed file extensions of images, separated by `\|`, such as `"jpg\|png"`. Links to other files are left out of the gallery. The query and the fragment of a URL are ignored. An empty string allows any of them. |
| `animationSpeed` | `number`  | `250`         | The duration (in milliseconds) of all animations. When the user prefers reduced motion, there are no animations at all. |
| `arrows`         | `boolean` | `true`        | Whether to show navigation arrows |
| `button`         | `boolean` | `true`        | Whether to show a close button |
| `cachedImages`   | `number`  | `25`          | How many of the most recently shown images to keep loaded, so that they are shown again without loading. `0` loads an image again each time it is shown. Videos are always kept, unless they fail to load. |
| `caption`        | `boolean` | `false`       | Whether to show image captions, if they are available |
| `enableKeyboard` | `boolean` | `true`        | Whether to enable keyboard navigation (previous/next with arrows). Escape closes the lightbox regardless, unless the page stops the propagation of its `keyup` event. |
| `fullscreen`     | `boolean` | `true`        | Whether to show a button that switches the page to fullscreen |
| `gutter`         | `number`  | `10`          | The minimum amount of free space (in % relative to the window size) to always keep around the image |
| `history`        | `boolean` | `false`       | Whether to save the current lightbox state to the browser history and add perma-linkable URLs |
| `labels`         | `Partial<ILBLabels>` | [see below](#labels) | The accessible names of the lightbox controls, read by screen readers |
| `navigation`     | `boolean` | `false`       | Whether to show a navigation (panel with clickable dots for each image) |
| `overlay`        | `boolean` | `true`        | Whether to show a dark page overlay under the image |
| `preloadNext`    | `boolean` | `true`        | Whether to start preloading the next image upon navigation |
| `quitOnDocClick` | `boolean` | `true`        | Whether to close the lightbox when clicking outside of the image. |
| `quitOnEnd`      | `boolean` | `true`        | Whether to close the lightbox when navigating past either end of the gallery. Otherwise, it loops around. |
| `quitOnImgClick` | `boolean` | `false`       | Whether to close the lightbox when the image is clicked or tapped. Otherwise, the previous or next image is shown, based on the position of the click. |

## Labels

The `labels` option takes an object with any of the following keys. The ones left out keep their default value. See [Translating the controls](/guide/captions#translating-the-controls) for an example.

| Label        | Type                              | Default value            | Description |
| ------------ | --------------------------------- | ------------------------ | --- |
| `close`      | `string`                          | `"Close"`                | The close button |
| `dialog`     | `string`                          | `"Image gallery"`        | The lightbox itself. Its caption, if shown, is its description. |
| `fullscreen` | `string`                          | `"Toggle fullscreen"`    | The fullscreen button |
| `loading`    | `string`                          | `"Loading"`              | Announced when an image has been loading for a second, if `activity` is enabled |
| `navigation` | `(imageNumber: number) => string` | ``(n) => `Image ${n}` `` | Each navigation dot. Images are numbered from 1. |
| `navigationGroup` | `string` | `"Choose an image"` | The group of the navigation dots |
| `next`       | `string`                          | `"Next image"`           | The right arrow |
| `position`   | `(imageNumber: number, imageCount: number) => string` | ``(n, count) => `Image ${n} of ${count}` `` | Announced each time an image is shown, and when images are added while one is, followed by its description (the `alt` of the thumbnail, or its caption). Images are numbered from 1. |
| `previous`   | `string`                          | `"Previous image"`       | The left arrow |
