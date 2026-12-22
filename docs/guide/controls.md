# Controls & closing

By default, the lightbox has arrows, a close button, a fullscreen button and a dark overlay over the page. Visitors can move through a gallery by

- clicking on the arrows,
- clicking on the left or right part of the image,
- swiping, or
- pressing the left and right arrow keys, which are left to the browser when pressed with Alt, Ctrl or Cmd.

## Showing the position in the gallery

With `navigation`, there is a dot for each image. Clicking on a dot goes straight to its image.

<Demo name="controls-navigation" :options="{ navigation: true }" />

```js
new ImageLightbox(links, {
  navigation: true,
});
```

## Hiding the controls

Each of the controls can be turned off. This gallery shows nothing but the images:

<Demo
  name="controls-minimal"
  :options="{
    activity: false,
    arrows: false,
    button: false,
    fullscreen: false,
    overlay: false,
  }"
/>

```js
new ImageLightbox(links, {
  activity: false,
  arrows: false,
  button: false,
  fullscreen: false,
  overlay: false,
});
```

It can still be closed by clicking outside of the image or by pressing Escape.

## Choosing what closes the lightbox

| Option           | Default | The lightbox closes when                                         |
| ---------------- | ------- | ---------------------------------------------------------------- |
| `quitOnDocClick` | `true`  | the visitor clicks outside of the image                          |
| `quitOnEnd`      | `true`  | the visitor moves past either end of the gallery                 |
| `quitOnImgClick` | `false` | the visitor clicks on the image, instead of moving to another one |

With `quitOnEnd` turned off, the gallery loops around instead. The following gallery loops, and closes when the image is clicked, but not when anything around it is:

<Demo
  name="controls-quit"
  :options="{ quitOnDocClick: false, quitOnEnd: false, quitOnImgClick: true }"
/>

```js
new ImageLightbox(links, {
  quitOnDocClick: false,
  quitOnEnd: false,
  quitOnImgClick: true,
});
```

Escape closes the lightbox whatever the options, even with `enableKeyboard` turned off, which only disables the arrow keys.

## Animations

The `animationSpeed` option sets the duration of all animations in milliseconds. Visitors who prefer reduced motion get no animations at all.
