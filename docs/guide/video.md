# Video

A link with `data-ilb2-video` opens a video. Videos and images can be mixed in one gallery.

<Demo name="video" :picture-count="2" video />

```html
<a
  data-ilb2-video='{"controls": "controls", "sources": [{"src": "video.mp4", "type": "video/mp4"}]}'
  data-imagelightbox="holiday"
>
  <img src="video_thumbnail.jpg" alt="A lake at sunset">
</a>
```

The value is a JSON object with attributes of the [`<video>`](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/video) element. The supported ones are `autoplay`, `controls`, `loop`, `muted`, `poster`, `preload` and `src`, any others are ignored. This includes `width` and `height`, as the lightbox sizes videos on its own. The video itself is given either by `src`, or by `sources`, which is a list of the attributes of each `<source>`.

::: tip
The value has to be valid JSON, so use double quotes inside and single quotes around it.
:::

## Loading videos later

The metadata of every video is loaded as soon as the gallery is created, so that the video opens quickly. With many videos on a page, you may want to avoid that by setting `preload` to `none`:

```html
<a
  data-ilb2-video='{"controls": "controls", "preload": "none", "src": "video.mp4"}'
  data-imagelightbox="holiday"
>
  <img src="video_thumbnail.jpg" alt="A lake at sunset">
</a>
```

The metadata is then loaded once the video is opened, or once it is next in the gallery if `preloadNext` is on.
