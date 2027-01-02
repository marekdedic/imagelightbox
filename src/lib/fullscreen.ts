interface LegacyDocument extends Document {
  webkitExitFullscreen?(): void;
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
}

interface LegacyHTMLElement extends HTMLElement {
  webkitRequestFullScreen?(): void;
}

export const fullscreenEnabled: boolean =
  // eslint-disable-next-line compat/compat -- The prefixed version fixes the incompatibility
  document.fullscreenEnabled ||
  ((document as LegacyDocument).webkitFullscreenEnabled ?? false);

const LEGACY_TIMEOUT = 1000;

// The lightbox may only leave its own fullscreen - a page fullscreen on its own has to stay that way
let ownFullscreen = false;
let pendingRequest = false;
let pendingExit = false;
// Once the fullscreen element returns to this, the lightbox's fullscreen has been left
let fullscreenBelow: Element | null = null;

// Browsers can't be reliably told apart by the API they have, and handling a change twice is harmless
export function addFullscreenChangeListener(listener: () => void): void {
  document.addEventListener("fullscreenchange", listener);
  document.addEventListener("webkitfullscreenchange", listener);
}

export function fullscreenElement(): Element | null {
  return (
    // eslint-disable-next-line compat/compat -- The prefixed version fixes the incompatibility
    document.fullscreenElement ??
    (document as LegacyDocument).webkitFullscreenElement ??
    null
  );
}

addFullscreenChangeListener((): void => {
  // A video going fullscreen on top of the page doesn't end the lightbox's fullscreen
  const current = fullscreenElement();
  if (!pendingRequest && (current === null || current === fullscreenBelow)) {
    ownFullscreen = false;
  }
});

// The legacy API returns nothing and reports the outcome only with events, which may never come
const legacyOutcome = async (isDone: () => boolean): Promise<void> => {
  let settle = (): void => undefined;
  let fail = (): void => undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined = undefined;
  try {
    await new Promise<void>((resolve, reject): void => {
      settle = (): void => {
        if (isDone()) {
          resolve();
        }
      };
      fail = (): void => {
        reject(new Error("Fullscreen change refused"));
      };
      timeout = setTimeout((): void => {
        if (isDone()) {
          resolve();
        } else {
          fail();
        }
      }, LEGACY_TIMEOUT);
      document.addEventListener("webkitfullscreenchange", settle);
      document.addEventListener("webkitfullscreenerror", fail);
    });
  } finally {
    clearTimeout(timeout);
    document.removeEventListener("webkitfullscreenchange", settle);
    document.removeEventListener("webkitfullscreenerror", fail);
  }
};

// Async, so that the legacy API throwing turns into a rejection
/* eslint-disable compat/compat, @typescript-eslint/no-unnecessary-condition, @typescript-eslint/strict-boolean-expressions -- Polyfills for very old browsers */
const requestFullscreen = async (element: HTMLElement): Promise<void> => {
  const request = (
    element.requestFullscreen ||
    (element as LegacyHTMLElement).webkitRequestFullScreen
  ).call(element);
  await (request instanceof Promise
    ? request
    : legacyOutcome(() => fullscreenElement() === element));
};

const exitFullscreen = async (): Promise<void> => {
  const previous = fullscreenElement();
  const exit = (
    document.exitFullscreen || (document as LegacyDocument).webkitExitFullscreen
  ).call(document);
  await (exit instanceof Promise
    ? exit
    : legacyOutcome(() => fullscreenElement() !== previous));
};
/* eslint-enable */

export function leaveFullscreen(): void {
  // A pending request is left once it's granted
  if (ownFullscreen && !pendingRequest) {
    leaveOwnFullscreen();
  }
  ownFullscreen = false;
}

export function toggleFullscreen(): void {
  // Requesting only after a pending call finishes would be refused - browsers require a click right before
  if (pendingRequest || pendingExit) {
    return;
  }
  if (ownFullscreen) {
    leaveFullscreen();
    return;
  }
  // The page is fullscreen on its own
  if (fullscreenElement() === document.documentElement) {
    return;
  }
  /*
   * Browsers refuse to make a modal <dialog> fullscreen, so the whole page is
   * made fullscreen instead (see ModalDialog.ts for keeping the dialog on top).
   */
  ownFullscreen = true;
  pendingRequest = true;
  fullscreenBelow = fullscreenElement();
  requestFullscreen(document.documentElement).then(
    (): void => {
      pendingRequest = false;
      // The lightbox was closed while waiting for the request
      if (!ownFullscreen) {
        leaveOwnFullscreen();
      }
    },
    (): void => {
      pendingRequest = false;
      ownFullscreen = false;
    },
  );
}

async function exitOwnFullscreen(): Promise<void> {
  // A video in the lightbox may be fullscreen on top of the page
  if ((fullscreenElement()?.closest("#ilb-container") ?? null) !== null) {
    await exitFullscreen();
  }
  if (fullscreenElement() === document.documentElement) {
    await exitFullscreen();
  }
}

function leaveOwnFullscreen(): void {
  pendingExit = true;
  void exitOwnFullscreen()
    .catch((): void => {
      // The browser refused, there is nothing to do about it
    })
    .then((): void => {
      pendingExit = false;
    });
}
