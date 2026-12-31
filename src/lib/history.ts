import {
  closeContainerGallery,
  isContainerClosing,
  isContainerDetached,
  isContainerInUse,
  isContainerOpening,
  releaseDetachedContainer,
  setContainerReleaseCallback,
} from "./container";
import { addQueryField, getQueryField, removeQueryField } from "./query";
import {
  directionBetween,
  type TransitionDirection,
} from "./TransitionDirection";

export interface ChangeOptions extends HistoryOptions {
  // Dispatched on the link of the new image
  navigationEvent?: "ilb:next" | "ilb:previous";
}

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
    options?: ChangeOptions,
  ): void;
  close(options?: HistoryOptions): void;
  // Non-null from opening until the closing transition has finished
  currentImage(): number | null;
  images(): Array<HTMLAnchorElement>;
  open(index: number, options?: HistoryOptions): void;
  set(): string;
}

export interface HistoryOptions {
  // Leaves the URL alone, e.g. when it already names the image
  skipHistory?: boolean;
}

interface WriteOptions {
  // Replaces the current history entry instead of adding one after it
  replace?: boolean;
}

const galleries: Array<HistoryGallery> = [];

// While an entry is being written, when a router wrapping pushState may dispatch a popstate of its own
let writing = false;

// Also for a gallery without history, which isn't registered
export function openHistory(
  gallery: Pick<HistoryGallery, "images" | "open" | "set">,
): void {
  const resolved = resolveEntry([gallery]);
  if (resolved === null) {
    return;
  }
  // One that is still opening may have been destroyed by the code calling this, but releases the container only later
  if (isContainerClosing() || isContainerOpening()) {
    // Read the URL again once the container is released, in case it has changed.
    setContainerReleaseCallback(() => {
      openHistory(gallery);
    });
  } else {
    gallery.open(resolved.index, { skipHistory: true });
  }
}

export function registerHistoryGallery(gallery: HistoryGallery): void {
  galleries.push(gallery);
}

export function unregisterHistoryGallery(gallery: HistoryGallery): void {
  const index = galleries.indexOf(gallery);
  if (index >= 0) {
    galleries.splice(index, 1);
  }
}

// To be called once a registered gallery gets its first link, as it has no set name until then
export function warnIfSetShared(set: string): void {
  const sharing = galleries.filter(
    (gallery) => gallery.images().length > 0 && gallery.set() === set,
  );
  if (sharing.length > 1) {
    // eslint-disable-next-line no-console -- The page is misconfigured, which only its author can fix
    console.warn(
      `imagelightbox: Several galleries with history share the set name "${set}", so their history entries can't be told apart. Give each of them its own data-imagelightbox value.`,
    );
  }
}

// A link without the field belongs to a gallery without a set name, a malformed one to none
function getSetField(): string | undefined {
  return getQueryField(document.location.search, "imageLightboxSet", "");
}

function isEntryOpen(): boolean {
  const target = resolveEntry(galleries)?.target;
  return (
    target !== undefined &&
    target.currentImage() !== null &&
    !isContainerClosing()
  );
}

// Finds the gallery anew, as a listener of ilb:quit may have destroyed the one found before closing
function openEntry(): void {
  const resolved = resolveEntry(galleries);
  resolved?.target.open(resolved.index, { skipHistory: true });
}

// A bare parseInt would read an id that merely starts with digits ("3rd") as an index
function parseIndex(id: string): number | null {
  return /^\d+$/u.test(id) ? parseInt(id, 10) : null;
}

function popHistory(): void {
  // Only the latest history entry may still be opened
  setContainerReleaseCallback(null);
  // Before looking for the open gallery, as one that can't be seen doesn't count
  releaseDetachedContainer();
  const openGallery = galleries.find(
    (gallery) => gallery.currentImage() !== null && !isContainerClosing(),
  );
  // The open one first, so that an entry of a shared set name changes its image instead of closing it
  const resolved = resolveEntry(
    openGallery === undefined
      ? galleries
      : [openGallery, ...galleries.filter((other) => other !== openGallery)],
  );

  if (resolved !== null && resolved.target === openGallery) {
    const { index } = resolved;
    const currentIndex = openGallery.currentImage() ?? 0;
    if (index === currentIndex) {
      return;
    }
    openGallery.change(index, directionBetween(currentIndex, index), {
      skipHistory: true,
    });
    return;
  }
  openGallery?.close({ skipHistory: true });
  if (resolved === null) {
    return;
  }
  /*
   * A gallery without history writes no entries, so an entry that names an
   * image closes it as well, to keep what is shown in step with the URL.
   * Whichever gallery holds the container may also be one still closing.
   */
  if (isContainerInUse()) {
    // Unless a listener of ilb:quit has replaced the galleries, and the new one has already opened the entry
    if (isEntryOpen()) {
      return;
    }
    setContainerReleaseCallback(openEntry);
    closeContainerGallery();
  } else {
    openEntry();
  }
}

/*
 * A set name belongs to one gallery (warnIfSetShared warns otherwise).
 * If several share one anyway, the first candidate that has the image wins.
 */
function resolveEntry<T extends Pick<HistoryGallery, "images" | "set">>(
  candidates: Array<T>,
): { index: number; target: T } | null {
  const id = getQueryField(document.location.search, "imageLightboxIndex");
  if (id === undefined) {
    return null;
  }
  const set = getSetField();
  for (const target of candidates) {
    if (target.set() === set) {
      const index = resolveIndex(target.images(), id);
      if (index !== null) {
        return { index, target };
      }
    }
  }
  return null;
}

function resolveIndex(
  images: Array<HTMLAnchorElement>,
  id: string,
): number | null {
  const index = images.findIndex((image) => image.dataset["ilb2Id"] === id);
  if (index >= 0) {
    return index;
  }
  const parsed = parseIndex(id);
  return parsed !== null && parsed < images.length ? parsed : null;
}

window.addEventListener("popstate", (): void => {
  // The gallery writing the entry is already on its way to what the entry names
  if (writing) {
    return;
  }
  if (isContainerDetached()) {
    // A later listener of the page may put the old body back, taking away the one the entry would be opened in
    setTimeout(popHistory);
  } else {
    popHistory();
  }
});

/**
 * Returns whether the change is still to be made. A navigate listener or a
 * router wrapping pushState may have closed, destroyed or moved the gallery.
 * The entry may have been written only after theirs, so it is then put back to
 * what they left.
 */
export function pushChangeToHistory(
  gallery: HistoryGallery,
  index: number,
  options: WriteOptions,
): boolean {
  const previousImage = gallery.currentImage();
  pushToHistory(gallery, index, options);
  if (isContainerClosing()) {
    pushQuitToHistory({ replace: true });
    return false;
  }
  const currentImage = gallery.currentImage();
  if (currentImage === previousImage) {
    return true;
  }
  if (currentImage !== null) {
    pushToHistory(gallery, currentImage, { replace: true });
  }
  return false;
}

export function pushQuitToHistory({ replace = false }: WriteOptions): void {
  let newQuery = removeQueryField(
    document.location.search,
    "imageLightboxIndex",
  );
  newQuery = removeQueryField(newQuery, "imageLightboxSet");
  // The page may have changed the URL while the gallery was open, the entry is then its own
  if (newQuery === document.location.search) {
    return;
  }
  writeHistory(newQuery, replace);
}

export function pushToHistory(
  gallery: HistoryGallery,
  index: number,
  { replace = false }: WriteOptions = {},
): void {
  const newIndex =
    gallery.images()[index].dataset["ilb2Id"] ?? index.toString();
  const newQuery = addQueryField(
    addQueryField(document.location.search, "imageLightboxIndex", newIndex),
    "imageLightboxSet",
    gallery.set(),
  );
  if (replace && newQuery === document.location.search) {
    return;
  }
  writeHistory(newQuery, replace);
}

function writeHistory(query: string, replace: boolean): void {
  const url = new URL(document.URL);
  url.search = query;
  // Code run by the write may write another entry
  const nested = writing;
  writing = true;
  /*
   * Browsers may refuse this, e.g. after too many calls in a short time. Then
   * only the URL is out of date, whereas throwing would leave the gallery
   * half-open or half-closed.
   */
  try {
    if (replace) {
      // The entry is the page's own if the gallery was opened from a permalink
      window.history.replaceState(window.history.state, "", url);
    } else {
      window.history.pushState(null, "", url);
    }
  } catch {
    // The lightbox works without the entry
  } finally {
    writing = nested;
  }
}
