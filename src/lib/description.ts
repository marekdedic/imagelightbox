/**
 * What the media of a link shows, for screen readers: the alt of its thumbnail, or its caption.
 */
export function mediaDescription(link: HTMLAnchorElement): string {
  // An empty thumbnail alt only says that the thumbnail is decorative, so the caption may still describe the image
  const thumbnailAlt = link.getElementsByTagName("img").item(0)?.alt ?? "";
  return thumbnailAlt === ""
    ? (link.dataset["ilb2Caption"] ?? "")
    : thumbnailAlt;
}
