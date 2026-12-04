---
id: 08-genie-scroll-transition
name: Genie Scroll Transition
repo: https://github.com/LorisSigrist/genie-demo
commit: 20d90c42e521781d07b6f3dfbcddd44539fe7ee2   # 2024-02-26
demo: https://genie.sigrist.dev/
demo_verified: "2026-12-03 works (click-driven, not scroll): HTTP 200, 0 console errors, 0 failed requests; clicking the first card produced the funnel toward the header cart (screenshot taken mid-animation at +250 ms shows the card squeezed into a ribbon converging on the target). Chromium only; the repo itself says it does not work in Safari"
stack: "vanilla ES modules, no dependencies: SVG filter (feImage + feColorMatrix + feDisplacementMap), canvas ImageData, SMIL <animate>, Web Animations API"
licence: "none — study only"
copy_allowed: no
complexity: medium
evidence_level: unlicensed-reference
gsap_compatible: "yes once rewritten — the source drives the filter with SMIL and the travel with WAAPI (two timing systems outside GSAP); both are values GSAP can own instead"
tags: [genie, distortion, svg-filter, displacement-map, transition, minimise, funnel, dom]
runners_up:
  - https://github.com/kamilkp/geniejs
  - https://github.com/hbi99/genie.js
---

# 08 · Genie Scroll Transition

**No exact implementation exists.** No open-source, scroll-driven genie (an element or
page funnelling between two states as you scroll) was found on GitHub, Codrops or the
wider web; every web genie found is a click-triggered, timed animation. The closest real
one is documented here, because its mechanism is the one that can be put on a scroll
progress: an SVG displacement filter whose strength is a single number.

How the runners-up differ: `kamilkp/geniejs` (MIT, 2014) slices the element into N
strips (`.genie-step` divs, default step quantum 3 px) and animates their `background-position`
with CSS transitions (800 ms / 300 ms in `src/genie.css`), needs jQuery for the example
and `html2canvas` to genie arbitrary HTML, and it commits a 712-file `node_modules/` whose
long paths broke the clone's checkout on Windows here (source read via `git show`). `hbi99/genie.js` (no licence,
2013) does the same strip slicing for dock images only, with `window.chrome`-dependent
step heights. Strip slicing is staircase-y at the edges and timer-bound; neither can be
scrubbed cleanly.

## How it works

Files: `code/genie.js` (341 lines, the whole effect), `code/utils.js` (helpers),
`code/entry.js` (click wiring), `index.html`.

1. **Geometry.** `genieExit(element, target, {duration})` takes the element's and the
   target's `getBoundingClientRect()`, builds the bounding box of both bottom edges, and
   moves the element into a body-level `position:absolute; overflow:hidden` container of
   that size (`genie.js` l.24–66).
2. **Displacement map on the CPU.** A per-pixel loop over the box fills an `ImageData`
   (l.121–137): for each row `y`, the content's left and right edges follow quadratic
   curves (`createQuadratic`) from the element's width at the bottom to the target's
   width at the top; the red channel stores how far each pixel must be pulled sideways to
   squeeze the row between those edges. Only X is displaced (`yChannelSelector="B"`, a
   constant 0.5).
3. **SVG filter.** The map becomes a data URL (`canvas.toDataURL()`) in an `<feImage>`;
   `<feColorMatrix>` rescales it so "no displacement" is exactly 0.5; `<feDisplacementMap
   in="SourceGraphic">` applies it, with `scale` from 0 to `−2 × maxDisplacement × 1.15`
   (l.153–232). The filter goes on the inner wrapper via `filter: url(#id)`.
4. **Two phases.** 30 % of the duration: a SMIL `<animate attributeName="scale">`
   squeezes the element into the funnel (l.236–242). 70 %: the element translates up by
   the box height (WAAPI, `ease-in`, or an rAF loop on Safari for the WebKit filter bug
   noted at l.266), so it is drawn into the target through the clipped container. Then
   the container and SVG are removed — **with the element in it**.

## Use when

- One object goes somewhere the visitor should remember: a car "saved" to a shortlist,
  a configured spec sent to an enquiry, a gallery item collapsing into its index.
- Scroll version: a hero image or panel that, as the visitor scrolls past, funnels into
  a persistent element (the header logo, a "saved" tray) — the transition then explains
  where the thing went.

## Do not use when

- Text the visitor is reading: the displacement shreds glyphs.
- More than one instance per view, or as a page-to-page wipe on every navigation — the
  macOS reference makes it read as an OS gimmick quickly.
- Downward or sideways targets without rework: the map and the travel assume the target
  is above the element.

## Performance

- The map loop is O(width × height) in JS on every call (a 600×400 box = 240k pixels),
  plus `toDataURL()` — tens of ms on a mid phone. Do it once per geometry and cache;
  recompute only on resize.
- `feDisplacementMap` on a large element is a CPU/GPU filter pass per frame while the
  scale changes; keep the filtered box small and remove the filter at rest.
- The container is `position:absolute` in document coordinates (`scrollY` added once),
  so the effect is wrong if the page scrolls during it — which a scroll-driven version
  must solve by building the stage inside a pinned section.

## Mobile

- Works in Chromium on Android (not tested on a device here). iOS/macOS Safari: the
  repo says it does not work (WebKit filter-on-animated-element bug); the rAF fallback
  in the code is the author's attempt. Treat iOS as needing the static fallback.

## Accessibility

- Cards are `tabindex="0"` but only `click` is wired: keyboard users can focus and not
  activate. Use a `<button>`.
- The element is deleted from the DOM; nothing announces where it went. Pair with a
  live-region message ("Added to shortlist") and a visible count change on the target.
- Distortion plus travel is a vestibular trigger; keep it under ~600 ms when timed.

## Reduced-motion fallback

Not handled (no `matchMedia` in `code/`). Designed fallback: no filter, no travel — the
element's state changes in place (e.g. collapses with a short opacity crossfade or simply
leaves), and the target updates visibly (count, highlight). For the scroll version, the
two states are shown as two static compositions in the flow.

## Licence and attribution

No LICENSE file; GitHub detects none (README is one sentence). Study only. The
underlying method — an SVG `feDisplacementMap` driven by a generated map — is a standard
filter technique and can be written from scratch; credit Loris Sigrist in a comment if
the funnel maths is recognisably his. `kamilkp/geniejs` is MIT but its strip method is
the weaker one; there is nothing in it worth copying.

## Implementation notes for our stack

- Reimplement in vanilla JS + GSAP 3 (project pin). Build the SVG filter once; compute
  the map once per geometry (an `OffscreenCanvas`, or a WebGL plane with the same
  quadratic edges in a vertex shader if the element is an image).
- Scroll-driven: a pinned section, one `ScrollTrigger` with `scrub` and
  `invalidateOnRefresh` (re-measure and rebuild the map on refresh). One timeline owns
  two values: `attr: {scale}` on the `<feDisplacementMap>` (GSAP's AttrPlugin tweens SVG
  attributes) for the first ~30 % and `yPercent` of the inner element for the rest. That
  replaces both SMIL and WAAPI, so GSAP stays the only timing system and the effect
  reverses on scroll-back; never remove the element.
- `gsap.matchMedia()`: reduced motion → the static two-state version; Safari →
  feature-test and fall back to a clip-path/scale funnel (`clip-path: polygon()`
  narrowing to the target plus `scaleY`), which loses the curve but keeps the meaning.
