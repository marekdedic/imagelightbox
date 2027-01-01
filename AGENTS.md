# AGENTS.md

This file provides guidance to coding agents when working with code in this repository.

## Commands

- `npm start` — Vite dev server for the test pages at http://127.0.0.1:5173 (such as `/options.html`)
- `npm run docs:dev` — dev server for the documentation site; `npm run docs:build` builds it into `docs/.vitepress/dist`
- `npm run build` — builds the library bundles and type declarations (`dist/`)
- `npm run lint` — everything: eslint (JS/TS/JSON/MD/CSS), stylelint, `tsc --noEmit`, `attw --pack`
- `npm test` — Playwright (chromium, firefox, webkit) with nyc/istanbul coverage; auto-starts the dev server
- `npm run playwright-interactive` — Playwright UI mode
- Single test: `npx playwright test tests/history.spec.ts --project=chromium -g "test name"`

Codecov expects ~95% project coverage and 90% patch coverage, so new code needs tests.

## Architecture

Vanilla-TS lightbox with two published entry points built from one core:

- `src/lib/imagelightbox.ts` — the public `ImageLightbox` class. A thin facade: it fills in default options, creates exactly one `State`, and forwards every call to it.
- `src/lib/State.ts` — the heart of the library. One instance per gallery set; owns `targetImages`, an `Item` for each of them, `currentImage` (index or `null` when closed) and the `MediaCache`. Its set name is read from the first link's `data-imagelightbox` whenever it is asked for, as a gallery may get its first link only from `addImages`. Changing the image makes the current item leave and the new one enter (see the comment block inside the file); it handles what the current item reports (caption, `preloadNext`, `ilb:loaded`, `ilb:error`, the activity indicator) and drives every optional UI piece by option flag.
- `State.destroy()` takes a gallery off its links and the history and, unlike `close()`, releases the container synchronously and leaves the URL alone, so that a gallery constructed in its place reopens the image. It can run inside any event the gallery dispatches, so code after a dispatch must not assume that the gallery is still there.
- `src/lib/Item.ts` — one per link, for the life of the gallery: a small state machine (`Hidden → Loading → Entering → Shown → Leaving → Hidden`) with a single pending timer, which every transition replaces. Only the current item is loading, entering or shown, so only it reports to `State` (`ItemEvents`), with no staleness checks. An item that enters while still leaving turns back from where it is, as its element never leaves its container (`ilb-leaving` puts it below the incoming one). It holds its media only while not hidden; `src/lib/clicks.ts` and `src/lib/swipes.ts` handle clicks and swipes on it while it is in the DOM, and `src/lib/transition.ts` sets its styles. Closing hides every item once the current one has transitioned out.
- `src/lib/link.ts` — what a link needs for as long as any gallery has it, counted across galleries: `aria-haspopup`, and without an `href` also the focusability, role and key presses of a button.
- `src/lib/MediaCache.ts` — creates every video up front so that it preloads (one with `preload: none` loads its metadata only once `get` asks for it), and keeps the `cachedImages` most recently used images (`LoadingImage.ts`). Failed images and videos alike are dropped, so that they are created and tried again the next time they are asked for. `PreloadedVideo.ts` and `LoadingImage.ts` implement `interfaces/Media.ts`, which also carries what differs between the two (clicks, swipes, autoplay), and settle through `Settlement.ts`, where a failure may be followed by a load but nothing follows a load.
- The decoration modules (`arrows`, `close-button`, `fullscreen-button`, `navigation`, `caption`, `activity-indicator`, `container`, `keyboard-navigation`, `history`) are **module-level singletons with `addXToDOM` functions**, not per-instance objects. Closing doesn't remove them one by one - `releaseContainer` empties the container - so a module only needs a remove function to detach its listeners or to remove its element while a gallery is open. A click handler that depends on the gallery is set as `onclick`, which the next gallery opened replaces, so it needs no removing. They are shared across all galleries on the page, so they may only be mutated while their gallery is the open one (see the note in `State.addImages`).
- `src/lib/container.ts` — the container shared by all galleries, a single `Dialog` created at import time, and which phase of opening and closing its gallery is in. `src/lib/press.ts` tells the clicks that were pressed and released on different elements, which don't close the lightbox. `isContainerInUse()` is the page-wide guard that keeps a second gallery from opening while one is open or still closing. The exception is a gallery whose container the page has removed by replacing its body: `releaseDetachedContainer()` takes it down when another one is opened or on a `popstate`, also if the old body has been put back, which leaves the dialog open but not modal.
- `src/lib/Dialog.ts` — the `<dialog>` that the container is, implemented by either `ModalDialog.ts` or `FallbackDialog.ts`. The modal one is shown with `showModal()`. Its `cancel` event is suppressed so Escape is handled by the lightbox's own keyboard navigation rather than the browser. Because the dialog is modal, the page behind it is inert — tests use `clickThroughModal` in `tests/helpers.ts` to drive app buttons while it is open. Browsers without `showModal()` (Safari < 15.4, Firefox < 98 — still inside the browserslist) get `FallbackDialog.ts`, a plain fixed overlay (`.ilb-fallback`), so every dialog-only call must stay in `ModalDialog.ts`; `tests/fallback.spec.ts` covers this path by deleting `showModal` in an init script. Only the fallback needs `src/lib/focus-trap.ts`, as a modal dialog keeps the focus on its own.
- `src/lib/history.ts` — owns the page's single `popstate` listener. History-enabled galleries register with it (`registerHistoryGallery`) instead of listening themselves, so switching galleries doesn't depend on listener order: it closes the open gallery - one without history too, if the entry names an image - and opens the target once the container is released (`setContainerReleaseCallback`). `openHistory` waits for the release in the same way, also while a gallery is only being opened, as a focus listener, or code of the page that runs when the history entry is written, may have destroyed it; a gallery that does open drops the callback. `src/lib/history-entry.ts` translates between the image of a gallery and the URL of a history entry, and writes the entries.
- `src/lib/imagelightbox.jquery.ts` — thin legacy adapter mapping the core onto `$.fn.imageLightbox` and re-emitting the `ilb:*` events as jQuery events. Behaviour changes belong in the core, not here.
- Events (`ilb:start`, `ilb:quit`, `ilb:loaded`, `ilb:previous`, `ilb:next`, `ilb:error`) are plain bubbling DOM events dispatched from the container or the anchor.
- CSS lives next to the module that injects it (`arrows.css` beside `arrows.ts`) and is imported from the TS; `src/lib/css.d.ts` declares `*.css` (it must stay inside `src/lib`, the `entryRoot` of the declaration build).
- Public types are **generated** into `dist/` by `unplugin-dts` (api-extractor rollup), so adding an option means editing `src/lib/interfaces/ILBOptions.ts` and the option table in `docs/reference/options.md` — nothing else. `ILBOptions` is an ordinary exported interface, re-exported from `src/lib/imagelightbox.ts`. The `.d.cts` variants are plain copies made by `build:cjs-types`.
- Genuine global augmentations (`DocumentEventMap` for `ilb:error`, `JQuery` for the jQuery methods) live in `declare global` blocks **inside their entry module** — api-extractor only carries an ambient block into the rollup if it is in the entry file itself.

### Builds

Three separate Vite configs: `native.vite.config.ts` and `jquery.vite.config.ts` produce the ESM + UMD library bundles in `dist/` (jQuery external), `tests.vite.config.ts` only serves the test pages and adds `vite-plugin-istanbul` so Playwright can collect coverage. What they have in common is in `shared.vite.config.ts`.

Both lib configs also run `unplugin-dts`, which makes their ordering load-bearing — `build` uses `run-s`, not `run-p`:

- The jQuery build runs **first**. Its declaration pass emits `imagelightbox.d.ts` as an intermediate and then deletes it, which would wipe the native build's finished output if the native build ran earlier or concurrently. `build:jquery` renames its own rollup afterwards, because the plugin takes the type-entry filename from the top-level `"types"` field (which has to keep pointing at the native entry so node10 resolution works).
- The native config needs `exclude: ["src/lib/imagelightbox.jquery.ts"]`, otherwise the `JQuery` augmentation leaks into the native rollup and non-jQuery consumers fail with `TS2315: Type 'JQuery' is not generic`.

`npm run lint`'s `attw --pack` covers all of this: it resolves both entry points under node10, node16 (CJS and ESM) and bundler, so a broken declaration or a stale `types`/`style` pointer fails the lint job. The exported stylesheet is excluded, as it has no types to check.

Only `dist/`, `jquery/` and the README ship to npm.

### Docs

`docs/` is a VitePress site, deployed to GitHub Pages on each release. VitePress brings its own older Vite, separate from the one that builds the library. The Playwright tests don't cover the site, so try the demos out after changing the theme.

- `docs/.vitepress/theme/Demo.ts` — the `<Demo>` component, a live gallery running the library from `src/lib`. It imports the library only once mounted, as the pages are prerendered without a DOM and the library needs one on import. The code samples next to the demos are written by hand, so keep them in step.
- `docs/.vitepress/theme/keepPageInHistory.ts` — makes the history entries of galleries work together with the router of VitePress, which would otherwise render the page anew on some of them and ignore others.
- `docs/.vitepress/tsconfig.json` is separate because the types of VitePress don't pass the strict checks of the root one.

### Tests

Playwright drives real pages, not a unit harness. They are served only by the dev server and split by what their galleries need from the page, each `tests/pages/*.html` with a script of the same name:

- `options.html` — how a gallery with given options looks and behaves; the default place for a new one
- `video.html` — everything with a video, as videos are preloaded as soon as the page is opened
- `history.html` — galleries with history, which share the URL and one `popstate` listener; some are misconfigured and log warnings
- `api.html` — galleries driven by scripts, through their methods or from event listeners
- `jquery.html` — galleries created through the jQuery adapter
- `no-viewport.html` — the only page without a device-width viewport, for `touch-gestures.spec.ts`

They use the images of the docs (`docs/public`). Each gallery has a `data-testid`, and its links the same with their number, from 1 (`basic-1`). Images are located by the `alt` of their thumbnail and videos by a shared one, so give a new link one. Galleries are created with `createGallery` (`tests/pages/createGallery.ts`), which sets `animationSpeed: 0` if there is a global `TEST` flag; the `test` of `tests/fixtures.ts`, which specs import instead of the one from `playwright-test-coverage`, sets it on every page, along with `pressKey`, for key presses that have to come in the same task as something else. Use the `tests/helpers.ts` helpers (`expectImage`, `image`, `video` and `media` — which match two elements mid-transition — `expectShown`, which waits for the current one to transition in, `settle`, only for what nothing signals, `clickThroughModal`) instead of re-deriving those workarounds. Swipes are handled as Pointer Events: `tests/touch.spec.ts` dispatches synthetic ones in every browser, while `tests/touch-gestures.spec.ts` feeds real touch input through the DevTools protocol (Chromium only), as only real input shows which gestures the browser takes over and cancels the pointers of.

## Conventions

The eslint config is unusually strict (`strictTypeChecked`, `perfectionist` sorting, `strict-boolean-expressions`, explicit return types and member accessibility, `typedef`). Notable consequences: arrow functions are preferred except for named functions, `Array<T>` generic syntax over `T[]`, index-signature access uses brackets (`dataset["ilb2Srcset"]`), every `eslint-disable` needs a `-- description`, and comments must be capitalized. State-holding modules use the factory-function-returning-interface pattern (`export interface State` + `export function State(...)`) rather than classes.
