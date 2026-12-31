interface Claim {
  // The attributes that the page hasn't set itself
  added: Array<string>;
  // How many galleries have the link
  galleries: number;
}

const claims = new WeakMap<HTMLAnchorElement, Claim>();

// Whether Space has been pressed on the focused link, as its release may come to a link focused only since
let spacePressed = false;

// Capturing, so that it is also called for every element that loses the focus
window.addEventListener(
  "blur",
  (): void => {
    spacePressed = false;
  },
  true,
);

/**
 * Marks the link as opening a dialog, until every gallery that has claimed it
 * releases it. The browser doesn't make one without an href focusable or turn
 * key presses on it into clicks, so it is made into a button.
 */
export function claimLink(link: HTMLAnchorElement): void {
  const claim = claims.get(link);
  if (claim !== undefined) {
    claim.galleries++;
    return;
  }
  const attributes: Record<string, string> = { "aria-haspopup": "dialog" };
  if (!link.hasAttribute("href")) {
    Object.assign(attributes, { role: "button", tabindex: "0" });
    link.addEventListener("keydown", pressLink);
    link.addEventListener("keyup", pressLink);
  }
  const added = Object.keys(attributes).filter(
    (name) => !link.hasAttribute(name),
  );
  for (const name of added) {
    link.setAttribute(name, attributes[name]);
  }
  claims.set(link, { added, galleries: 1 });
}

/**
 * Whether the lightbox can open what the link points to. The allowed types are
 * file extensions separated by |, an empty string allows any.
 */
export function isMediaLink(
  link: HTMLAnchorElement,
  allowedTypes: string,
): boolean {
  // The page may pass any elements from JavaScript
  if (link.tagName.toLowerCase() !== "a") {
    return false;
  }
  if (
    link.dataset["ilb2Srcset"] !== undefined ||
    link.dataset["ilb2Video"] !== undefined
  ) {
    return true;
  }
  return allowedTypes === ""
    ? link.href !== ""
    : new RegExp(`\\.(${allowedTypes})$`, "iu").test(link.pathname);
}

export function releaseLink(link: HTMLAnchorElement): void {
  const claim = claims.get(link);
  if (claim === undefined || --claim.galleries > 0) {
    return;
  }
  claims.delete(link);
  link.removeEventListener("keydown", pressLink);
  link.removeEventListener("keyup", pressLink);
  for (const name of claim.added) {
    link.removeAttribute(name);
  }
}

// As on a button, Enter acts when pressed, but Space only when released
function pressLink(this: HTMLAnchorElement, e: KeyboardEvent): void {
  // The page may have put e.g. a button inside the link
  if (e.target !== this) {
    return;
  }
  if (![" ", "Enter"].includes(e.key) || e.altKey || e.ctrlKey || e.metaKey) {
    return;
  }
  // Space would scroll the page, and the rest of an Enter press would go to what the lightbox focuses
  e.preventDefault();
  if (e.key === "Enter") {
    if (e.type === "keydown") {
      this.click();
    }
  } else if (e.type === "keydown") {
    // A key held since before the link was focused repeats to it
    if (!e.repeat) {
      spacePressed = true;
    }
  } else if (spacePressed) {
    spacePressed = false;
    this.click();
  }
}
