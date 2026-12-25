# Events

The lightbox dispatches events on the page as the visitor uses it. Open the gallery, move through it and close it to see them:

<Demo name="events" events />

```js
document.addEventListener("ilb:start", (e) => {
  console.log("Opened from the link", e.target);
});
document.addEventListener("ilb:next", (e) => {
  console.log("Moved to the link", e.target);
});
document.addEventListener("ilb:quit", () => {
  console.log("Closed");
});
```

See the [list of all events](/reference/api#events).

## Changing the image from a listener

When `ilb:start`, `ilb:next` or `ilb:previous` fires, the lightbox has already changed. A listener can therefore move it on, for example to skip an image:

```js
document.addEventListener("ilb:next", (e) => {
  if (e.target.classList.contains("skipped")) {
    gallery.next();
  }
});
```

With `history` on, this replaces the history entry of the skipped image, so the Back button doesn't return to it.

Events are dispatched synchronously. The event caused by such a listener therefore reaches the listeners registered after it before the original one does.

## Handling errors

`ilb:error` is dispatched when an image or a video fails to load:

```js
document.addEventListener("ilb:error", (e) => {
  console.log("Failed to load", e.detail.target);
  console.log("Opened from the link", e.detail.anchor);
});
```

A listener can also move the gallery on or close it. With `history` on, this replaces the history entry of the broken image, as [above](#changing-the-image-from-a-listener), but only if the listener does so synchronously.

- Only the image or video that is currently open is reported. If one fails while being preloaded, it is reported once the visitor gets to it.
- It is requested again each time it is opened, and reported again if it still fails.
- A video is also reported if its `data-ilb2-video` isn't valid or names no source. The rest of the gallery keeps working.
- A video that fails later, during playback, isn't reported.
- An image that has been shown isn't reported any more, even if the browser later switches to another `srcset` candidate that fails.
