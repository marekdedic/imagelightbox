# HTML attributes

These attributes can be set on the links of a gallery.

| Attribute            | Description |
| -------------------- | --- |
| `href`               | The image to open. It isn't needed with `data-ilb2-srcset` or `data-ilb2-video`. |
| `data-imagelightbox` | The name of the gallery, used in [permalinks](/guide/history) |
| `data-ilb2-caption`  | The [caption](/guide/captions) of the image |
| `data-ilb2-id`       | The ID of the image in its [permalink](/guide/history#stable-links) |
| `data-ilb2-srcset`   | The candidates of a [responsive image](/guide/responsive-images) |
| `data-ilb2-sizes`    | The sizes of a [responsive image](/guide/responsive-images) |
| `data-ilb2-video`    | The attributes of a [video](/guide/video), as JSON |

The `alt` of the thumbnail inside the link is used as well, to [describe the image](/guide/captions#describing-images-for-screen-readers) and as its fallback caption.
