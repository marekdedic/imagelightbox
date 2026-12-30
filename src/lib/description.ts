/**
 * The visible caption of a link: its own, even if empty, or the alt of its thumbnail.
 */
export function captionText(link: HTMLAnchorElement): string {
  return link.dataset["ilb2Caption"] ?? thumbnailAlt(link);
}

/**
 * What the media of a link shows, for screen readers: the alt of its thumbnail, or its caption.
 */
export function mediaDescription(link: HTMLAnchorElement): string {
  const alt = thumbnailAlt(link);
  // An empty thumbnail alt only says that the thumbnail is decorative, so the caption may still describe the image
  return alt === "" ? (link.dataset["ilb2Caption"] ?? "") : alt;
}

function thumbnailAlt(link: HTMLAnchorElement): string {
  return link.getElementsByTagName("img").item(0)?.alt ?? "";
}
