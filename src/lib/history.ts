import { setContainerReleaseCallback } from "./container";
import { addQueryField, getQueryField, removeQueryField } from "./query";
import { TransitionDirection } from "./TransitionDirection";

/*
 * The galleries share one container, so a history entry of one gallery can only
 * be opened once whichever gallery is open has closed. That is decided here for
 * all of them at once rather than by a popstate listener per gallery, whose
 * order would decide which one runs first.
 */
export interface HistoryGallery {
  change(
    index: number,
    transitionDirection: TransitionDirection,
    skipHistory?: boolean,
  ): void;
  close(skipHistory?: boolean): void;
  // Non-null from opening until the closing transition has finished
  currentImage(): number | null;
  images(): Array<HTMLAnchorElement>;
  isClosing(): boolean;
  open(index: number, skipHistory?: boolean): void;
  set(): string;
}

const galleries: Array<HistoryGallery> = [];

export function openHistory(
  set: string | undefined,
  images: Array<HTMLAnchorElement>,
  open: (index: number, skipHistory?: boolean) => void,
): void {
  if (getSetField() !== set) {
    return;
  }
  const id = getQueryField("imageLightboxIndex");
  if (id === undefined) {
    return;
  }
  const index = resolveIndex(images, id);
  if (index !== null) {
    open(index, true);
  }
}

export function registerHistoryGallery(gallery: HistoryGallery): void {
  galleries.push(gallery);
}

// A link without the field belongs to a gallery without a set name, a malformed one to none
function getSetField(): string | undefined {
  return getQueryField("imageLightboxSet", "");
}

// A bare parseInt would read an id that merely starts with digits ("3rd") as an index
function parseIndex(id: string): number | null {
  return /^\d+$/u.test(id) ? parseInt(id, 10) : null;
}

function popHistory(): void {
  // Only the latest history entry may still be opened
  setContainerReleaseCallback(null);
  const openGallery = galleries.find(
    (gallery) => gallery.currentImage() !== null && !gallery.isClosing(),
  );
  const resolved = resolveTarget(
    getQueryField("imageLightboxIndex"),
    getSetField(),
    openGallery,
  );

  if (resolved !== null && resolved.target === openGallery) {
    const { index } = resolved;
    const currentIndex = openGallery.currentImage() ?? 0;
    if (index === currentIndex) {
      return;
    }
    openGallery.change(
      index,
      index > currentIndex
        ? TransitionDirection.Right
        : TransitionDirection.Left,
      true,
    );
    return;
  }
  openGallery?.close(true);
  if (resolved === null) {
    return;
  }
  /*
   * Only a gallery handled here is waited for - one opened without history
   * keeps the container until the user closes it, so the entry is dropped as
   * any other open would be.
   */
  if (galleries.some((gallery) => gallery.currentImage() !== null)) {
    setContainerReleaseCallback(() => {
      resolved.target.open(resolved.index, true);
    });
  } else {
    resolved.target.open(resolved.index, true);
  }
}

function resolveIndex(
  images: Array<HTMLAnchorElement>,
  id: string,
): number | null {
  const index = images.findIndex((image) => image.dataset["ilb2Id"] === id);
  return index >= 0 ? index : parseIndex(id);
}

/*
 * Several galleries may share a set name, each knowing only the ids of its own
 * images. An exact id wins over an index. For an exact id, the open gallery is
 * tried first, so that the entry changes its image instead of closing it.
 */
function resolveTarget(
  id: string | undefined,
  set: string | undefined,
  openGallery: HistoryGallery | undefined,
): { index: number; target: HistoryGallery } | null {
  if (id === undefined) {
    return null;
  }
  const candidates = galleries
    .filter((gallery) => gallery.set() === set)
    .sort((a, b) => Number(b === openGallery) - Number(a === openGallery));
  for (const target of candidates) {
    const index = target
      .images()
      .findIndex((image) => image.dataset["ilb2Id"] === id);
    if (index >= 0) {
      return { index, target };
    }
  }
  const index = parseIndex(id);
  if (index === null) {
    return null;
  }
  const inRange = candidates.filter(
    (gallery) => index < gallery.images().length,
  );
  if (inRange.length === 0) {
    return null;
  }
  /*
   * The lightbox pushes an image with an id by its id, so an index more likely
   * belongs to an image without one. An index of an image with an id is still
   * accepted - a link may predate the id.
   */
  const target =
    inRange.find(
      (gallery) => gallery.images()[index].dataset["ilb2Id"] === undefined,
    ) ?? inRange[0];
  return { index, target };
}

window.addEventListener("popstate", popHistory);

export function pushQuitToHistory(replace = false): void {
  let newQuery = removeQueryField(
    document.location.search,
    "imageLightboxIndex",
  );
  newQuery = removeQueryField(newQuery, "imageLightboxSet");
  writeHistory(newQuery, replace);
}

export function pushToHistory(
  index: number,
  set: string | undefined,
  images: Array<HTMLAnchorElement>,
  replace = false,
): void {
  const newIndex = images[index].dataset["ilb2Id"] ?? index.toString();
  let newQuery = addQueryField(
    document.location.search,
    "imageLightboxIndex",
    newIndex,
  );
  if (set !== undefined) {
    newQuery = addQueryField(newQuery, "imageLightboxSet", set);
  }
  writeHistory(newQuery, replace);
}

function writeHistory(query: string, replace: boolean): void {
  const url = new URL(document.URL);
  url.search = query;
  if (replace) {
    window.history.replaceState(null, "", url);
  } else {
    window.history.pushState(null, "", url);
  }
}
