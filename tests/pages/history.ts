import { createGallery, links } from "./createGallery";

// Without history, but the history of the others affects it too
createGallery(links("basic"));

for (const set of ["history", "history-ids"]) {
  createGallery(links(set), { history: true });
}

// Selected by their test id, as they have no set name, one that needs escaping, or share one, which only gets a warning
for (const list of [
  "history-unnamed",
  "history-encoding",
  "duplicate-history-1",
  "duplicate-history-2",
  "late-duplicate-history-1",
]) {
  createGallery(document.querySelectorAll(`[data-testid="${list}"] a`), {
    history: true,
  });
}

// Its links are only added after it is constructed
const initiallyEmptyGallery = createGallery([], { history: true });
initiallyEmptyGallery.addImages(links("history-initially-empty"));
initiallyEmptyGallery.openHistory();
document.getElementById("open-history")?.addEventListener("click", () => {
  initiallyEmptyGallery.openHistory();
});

createGallery([], { history: true }).addImages(
  document.querySelectorAll('[data-testid="late-duplicate-history-2"] a'),
);
