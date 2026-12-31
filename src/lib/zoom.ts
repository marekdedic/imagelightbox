import { getContainer } from "./container";

/*
 * Marks the container while the page is zoomed in (see Item.css), which is when
 * the visual viewport is narrower than the layout one. The scale doesn't tell,
 * as it is below 1 at rest on a page without a device-width viewport. Without
 * visualViewport (Firefox < 91), a drag on a zoomed-in image is still a swipe.
 */
function updateZoomed(): void {
  const viewport = window.visualViewport;
  getContainer().classList.toggle(
    "ilb-zoomed",
    // Undefined rather than null where unsupported, unlike what its type says
    (viewport?.width ?? Infinity) < document.documentElement.clientWidth - 1,
  );
}

window.visualViewport?.addEventListener("resize", updateZoomed);
updateZoomed();
