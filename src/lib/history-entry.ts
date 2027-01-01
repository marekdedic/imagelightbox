import { addQueryField, getQueryField, removeQueryField } from "./query";

/**
 * What a gallery needs to have for its images to be named by history entries.
 */
export interface EntryGallery {
  images(): Array<HTMLAnchorElement>;
  set(): string;
}

export interface WriteOptions {
  // Replaces the current history entry instead of adding one after it
  replace?: boolean;
}

const INDEX_FIELD = "imageLightboxIndex";
const SET_FIELD = "imageLightboxSet";

// While an entry is being written, when a router wrapping pushState may dispatch a popstate of its own
let writing = false;

export function isWritingEntry(): boolean {
  return writing;
}

export function pushQuitToHistory({ replace = false }: WriteOptions): void {
  let newQuery = removeQueryField(document.location.search, INDEX_FIELD);
  newQuery = removeQueryField(newQuery, SET_FIELD);
  // The page may have changed the URL while the gallery was open, the entry is then its own
  if (newQuery === document.location.search) {
    return;
  }
  writeHistory(newQuery, replace);
}

export function pushToHistory(
  gallery: EntryGallery,
  index: number,
  { replace = false }: WriteOptions = {},
): void {
  const newIndex =
    gallery.images()[index].dataset["ilb2Id"] ?? index.toString();
  const newQuery = addQueryField(
    addQueryField(document.location.search, INDEX_FIELD, newIndex),
    SET_FIELD,
    gallery.set(),
  );
  if (replace && newQuery === document.location.search) {
    return;
  }
  writeHistory(newQuery, replace);
}

/*
 * A set name belongs to one gallery (warnIfSetShared warns otherwise).
 * If several share one anyway, the first candidate that has the image wins.
 */
export function resolveEntry<T extends EntryGallery>(
  candidates: Array<T>,
): { index: number; target: T } | null {
  const id = getQueryField(document.location.search, INDEX_FIELD);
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

// A link without the field belongs to a gallery without a set name, a malformed one to none
function getSetField(): string | undefined {
  return getQueryField(document.location.search, SET_FIELD, "");
}

// A bare parseInt would read an id that merely starts with digits ("3rd") as an index
function parseIndex(id: string): number | null {
  return /^\d+$/u.test(id) ? parseInt(id, 10) : null;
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
