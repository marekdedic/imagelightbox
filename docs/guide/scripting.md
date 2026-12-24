# Control from JavaScript

Keep the object you create to control the gallery from your own code.

## Opening a gallery

`open()` opens the first image. To open another one, pass its link.

<Demo name="scripting-open">
  <template #default="{ gallery }">
    <button type="button" @click="gallery.open()">Open the gallery</button>
  </template>
</Demo>

```js
const gallery = new ImageLightbox(
  document.querySelectorAll('a[data-imagelightbox="holiday"]'),
);

button.addEventListener("click", () => {
  gallery.open();
});

// Open a given image
gallery.open(document.querySelector('a[href="image_2.jpg"]'));
```

Once it is open, use `next()`, `previous()` and `close()`.

## Adding images

If you load more images after the gallery has been created, pass their links to `addImages()`. Links that are already in the gallery are skipped, so you can simply pass all of them again.

<Demo name="scripting-add">
  <template #default="{ add }">
    <button type="button" @click="add()">Add another image</button>
  </template>
</Demo>

```js
const link = document.createElement("a");
link.href = "image_4.jpg";
link.dataset.imagelightbox = "holiday";

const thumbnail = document.createElement("img");
thumbnail.src = "thumbnail_4.jpg";
thumbnail.alt = "A surfer wading into the sea";
link.append(thumbnail);

document.querySelector("#gallery").append(link);
gallery.addImages([link]);
```

## Removing a gallery

If the page removes the links of a gallery or renders them anew, for example in a component of a framework or when navigating without a full page load, call `destroy()` before creating another gallery in its place:

```js
gallery.destroy();
gallery = new ImageLightbox(newLinks, { history: true });
```

This leaves the URL as it is, so with [`history`](/guide/history) on, the new gallery opens the image that was open in the old one. To remove the image from the URL instead, close the gallery first:

```js
gallery.close();
gallery.destroy();
```

See the [API reference](/reference/api) for all of the methods.
