import {
  closeContainerGallery,
  isContainerClosing,
  isContainerDetached,
  isContainerInUse,
  isContainerOpening,
  releaseDetachedContainer,
  setContainerReleaseCallback,
} from "./container";
import {
  type EntryGallery,
  isWritingEntry,
  pushQuitToHistory,
  pushToHistory,
  resolveEntry,
  type WriteOptions,
} from "./history-entry";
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
export interface HistoryGallery extends EntryGallery {
  // Null also while the gallery is closing
  activeImage(): number | null;
  change(
    index: number,
    transitionDirection: TransitionDirection,
    options?: ChangeOptions,
  ): void;
  close(options?: HistoryOptions): void;
  open(index: number, options?: HistoryOptions): void;
}

export interface HistoryOptions {
  // Leaves the URL alone, e.g. when it already names the image
  skipHistory?: boolean;
}

const galleries: Array<HistoryGallery> = [];

// Also for a gallery without history, which isn't registered
export function openHistory(
  gallery: EntryGallery & Pick<HistoryGallery, "open">,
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

function isEntryOpen(): boolean {
  const resolved = resolveEntry(galleries);
  return resolved !== null && resolved.target.activeImage() !== null;
}

// Finds the gallery anew, as a listener of ilb:quit may have destroyed the one found before closing
function openEntry(): void {
  const resolved = resolveEntry(galleries);
  resolved?.target.open(resolved.index, { skipHistory: true });
}

function popHistory(): void {
  // Only the latest history entry may still be opened
  setContainerReleaseCallback(null);
  // Before looking for the open gallery, as one that can't be seen doesn't count
  releaseDetachedContainer();
  const openGallery = galleries.find(
    (gallery) => gallery.activeImage() !== null,
  );
  // The open one first, so that an entry of a shared set name changes its image instead of closing it
  const resolved = resolveEntry(
    openGallery === undefined
      ? galleries
      : [openGallery, ...galleries.filter((other) => other !== openGallery)],
  );

  if (resolved !== null && resolved.target === openGallery) {
    const { index } = resolved;
    const currentIndex = openGallery.activeImage() ?? 0;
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

window.addEventListener("popstate", (): void => {
  // The gallery writing the entry is already on its way to what the entry names
  if (isWritingEntry()) {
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
  const previousImage = gallery.activeImage();
  pushToHistory(gallery, index, options);
  if (isContainerClosing()) {
    pushQuitToHistory({ replace: true });
    return false;
  }
  const activeImage = gallery.activeImage();
  if (activeImage === previousImage) {
    return true;
  }
  if (activeImage !== null) {
    pushToHistory(gallery, activeImage, { replace: true });
  }
  return false;
}
