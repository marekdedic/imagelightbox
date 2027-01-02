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

The details of each module are in its comments. This is how they fit together:

- `src/lib/imagelightbox.ts` — the public `ImageLightbox` class, a thin facade over one `State`.
- `src/lib/State.ts` — the heart of the library, one instance per gallery: its links, the current image, opening and closing.
- `src/lib/decorations.ts` — everything in the lightbox except for the images. `State` tells it what the gallery does, and it drives the modules of the decorations according to the options.
- `src/lib/Item.ts` — one per link, a state machine that loads, shows and hides its media. Only the current item reports to `State`. `clicks.ts` and `swipes.ts` handle the input on it, `transition.ts` sets its styles.
- `src/lib/MediaCache.ts` — creates and keeps the media: `LoadingImage.ts` and `PreloadedVideo.ts`, which implement `interfaces/Media.ts` and settle through `Settlement.ts`.
- `src/lib/link.ts` — the attributes and key presses of a link, counted across all the galleries that have it.
- `src/lib/container.ts` — the container shared by all galleries, and the phase of opening and closing it is in. `press.ts` tells it which clicks not to close on.
- `src/lib/Dialog.ts` — the `<dialog>` of the container, either `ModalDialog.ts` or, in browsers without `showModal()`, `FallbackDialog.ts` with `focus-trap.ts`.
- `src/lib/history.ts` — the page's single `popstate` listener and the galleries registered with it. `history-entry.ts` translates between images and URLs.
- `src/lib/imagelightbox.jquery.ts` — a thin legacy adapter. Behaviour changes belong in the core, not here.

Rules that span modules:

- The container and the decorations (`arrows`, `close-button`, `fullscreen-button`, `navigation`, `caption`, `status`, `activity-indicator`, `keyboard-navigation`) are **module-level singletons** shared by all galleries on the page, so they may only be changed while their gallery is the open one. Closing empties the container, so a decoration needs a remove function only to detach listeners or to be removed while a gallery is open. Click handlers that depend on the gallery are set as `onclick`, which the next gallery replaces.
- Only one gallery can be open at a time. `isContainerInUse()` guards that, also while one is still closing. What has to wait for the container uses `setContainerReleaseCallback`. A gallery whose container the page has removed along with its body is taken down by `releaseDetachedContainer()`.
- Code of the page can run inside any event the gallery dispatches, and also when the focus moves or a history entry is written. It may close, destroy or move the gallery, so code after any of these must check that the gallery is still where it was.
- `destroy()`, unlike `close()`, releases the container synchronously and leaves the URL alone, so that a gallery constructed in its place reopens the image.
- Dialog-only calls must stay in `ModalDialog.ts`, as Safari < 15.4 and Firefox < 98, which don't have them, are still in the browserslist. `tests/fallback.spec.ts` covers the fallback by deleting `showModal`.
- The modal dialog makes the page behind it inert, so tests use `clickThroughModal` to drive the buttons of the page.
- Events (`ilb:start`, `ilb:quit`, `ilb:loaded`, `ilb:previous`, `ilb:next`, `ilb:error`) are plain bubbling DOM events dispatched from the container or the link.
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
