import type { Router } from "vitepress";

/**
 * Lets galleries add entries to the browser history next to those of VitePress.
 *
 * On going back or forward to an entry that differs only in its query, VitePress
 * would render the page anew, which scrolls to the top and replaces the links
 * of the gallery. On the other hand, it ignores entries with a null state,
 * which are those of galleries, even if they belong to another page.
 */
export function keepPageInHistory(router: Router): void {
  // Set by links and the search, but not by going back or forward
  let navigating = false;
  // Its path differs from the one of the route while a page is loading
  let requested: URL | null = null;

  router.onBeforeRouteChange = (): void => {
    navigating = true;
  };

  router.onBeforePageLoad = (to): boolean => {
    const target = new URL(to, window.location.href);
    const isShown =
      target.pathname === router.route.path &&
      target.pathname === requested?.pathname &&
      target.hash === requested.hash;
    const skipped = isShown && !navigating;
    navigating = false;
    requested = target;
    return !skipped;
  };

  // Links to headings of the page don't load it
  window.addEventListener("hashchange", () => {
    requested = new URL(window.location.href);
  });

  window.addEventListener("popstate", (e) => {
    if (e.state === null && window.location.pathname !== requested?.pathname) {
      void router.go(window.location.href);
    }
  });
}
