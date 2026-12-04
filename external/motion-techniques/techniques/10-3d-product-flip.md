---
id: 10-3d-product-flip
name: 3D Product Flip (scroll-driven)
repo: https://github.com/codrops/RotatingOnScrollAnimations
commit: 6c6ea42d3f4f3d122240ec931871afcac80b388e   # 2026-10-04
demo: https://tympanus.net/Development/RotatingOnScrollAnimations/
demo_verified: "2026-12-03 live demo not reachable by the automated browser: HTTP 403, Cloudflare bot check, not bypassed. Verified instead from the cloned commit served as static files (no build, libraries vendored in js/): index.html (01), index3.html (03) and index10.html (10, WebGL) all HTTP 200, 0 console errors, 0 failed requests at 1440x900; after scrolling, 03 shows cards flipping about X with depth and 10 shows tiles flipping in from scattered depth; with reducedMotion emulated, 03 shows flat images and native scroll"
stack: "vanilla HTML/CSS/JS, no build; vendored gsap 3.15.0 + ScrollTrigger 3.15.0, lenis 1.3.23, three 0.186.1 (WebGL variations 07–15 only)"
licence: MIT
copy_allowed: attribution
complexity: low
evidence_level: local-poc
gsap_compatible: "native — GSAP + ScrollTrigger drive every variation (Lenis runs on gsap.ticker); no second animation system"
tags: [3d, flip, rotate, card, scroll, scrolltrigger, css-3d, perspective, webgl, gallery]
runners_up:
  - https://github.com/codrops/3DStackMotion
  - https://github.com/codrops/3DCarousel
---

# 10 · 3D Product Flip (Rotating On-Scroll Animations)

Codrops, 2026: fifteen ways to rotate images in 3D as they pass through the viewport,
01–06 in CSS 3D transforms, 07–15 in Three.js. The flip variations (01, 03, and the
WebGL tile flips 10/11) are the technique: an object turns about an axis as a direct
function of its own scroll position, flat and readable at the centre of the viewport.
It is a scroll-driven *card/image* flip — a two-faced product (front/back) is a small
addition, noted below. Picked because it is MIT, current (GSAP 3.15, three r186), has no
build step, keeps each variation in one self-contained file, and is the only candidate
that handles `prefers-reduced-motion`. Runners-up: `codrops/3DStackMotion` (MIT, 2024,
a card stack set in `rotate3d` and animated by a scrubbed ScrollTrigger timeline; GSAP +
bundled Lenis; no reduced-motion handling) and `codrops/3DCarousel` (MIT, a scroll-driven 3D carousel
with a page transition; a ring of cards, not a single object). JS Mastery's iPhone/MacBook
product pages turn a real 3D model but are React and unlicensed (see 05).

## How it works

Files: `js/index.js` (01), `js/index3.js` (03), `js/index10.js` (10), `css/base.css`,
`AGENTS.md` (the author's own map of the repo — a good read).

1. **Stage.** `createGalleryWrappers()` wraps each `.gallery__item` (a div with a
   `background-image`) in `.gallery__item-wrap`, which carries the `perspective`
   (900 px / 1400 px per demo, `base.css` l.422/439); `positionGalleryItems()` offsets
   each wrap sideways on a sine wave.
2. **Scroll.** Lenis on `gsap.ticker` (`lenis.raf(time*1000)`), `lenis.on('scroll',
   ScrollTrigger.update)`, `lagSmoothing(0)`.
3. **01 — tumble.** Per item, `gsap.fromTo(item, {rotationX: r(70..120), rotationY:
   r(−20..20), rotationZ: r(−20..20)}, {to the negatives, ease: 'none', scrollTrigger:
   {trigger: item, start: 'top bottom+=20%', end: 'bottom top-=20%', scrub: true,
   invalidateOnRefresh: true}})`; `onUpdate` pushes it back in Z by
   `sin(progress·π)·−50` via `quickSetter`. Flat (0°) exactly at mid-progress.
4. **03 — X flip on a circular path.** `ScrollTrigger.create` with `scrub: true` and an
   `onUpdate` that computes, from `p = self.progress`: `rotationX = sign(cos pπ)·|cos
   pπ|^0.6·90`, `z = sin(pπ)^8·−800`, `yPercent = 1 + cos²(pπ)·−40`, and
   `filter: saturate(sin³) brightness(sin³)` — the card is dark and edge-on at entry and
   exit, lit and face-on in the middle. Applied with `gsap.quickSetter(item, 'css')`.
5. **10 — WebGL tiles.** A `PerspectiveCamera` at z = 1000 with FOV matched so 1 unit =
   1 CSS px; each plane follows its DOM item's `getBoundingClientRect()` every tick; a
   per-item ScrollTrigger (`scrub: true`) sets uniforms; tiles flip and scatter in depth,
   then assemble. Renders only when `needsRender` is set or the first item moved.

## Use when

- A product image (wheel, badge, interior detail, a spec card) should *turn* to reveal a
  second face as it reaches the reading position: front photo → back with the facts.
- A vertical gallery where each object gets one short, identical gesture — the flip is
  the rhythm, and each item rests flat where it is read.

## Do not use when

- Every item would flip: fifteen flipping cards is a demo, not a page. One or two
  objects, or one gesture per section.
- The object carries text that must be read while moving.
- A real 3D model exists and the angle is the argument — move a camera on the model
  instead (techniques 05, 06).

## Performance

- CSS variations: transforms on `quickSetter`, cheap; 03 also animates `filter` on every
  item every scroll frame, which repaints — drop the filter or swap it for an overlay's
  `opacity`.
- WebGL variations: one renderer, DPR ≤ 2, draw-on-change, `frustumCulled = false`
  (shaders move vertices off the geometry bounds); planes read layout from the DOM.
- All images are decoded before init (`preloadImages` / `TextureLoader.loadAsync`).

## Mobile

- Same code at all widths; the frame layout changes at `min-width: 53em`. Lenis is used
  with defaults (touch stays native). Not tested on a device; the 03 `z: −800` dive
  needs the wrap's perspective checked on narrow screens.

## Accessibility

- Images are CSS backgrounds with no text alternative — fine as decoration, wrong for a
  product: use `<img alt>` (or the face's real text) in our version.
- Content is never hidden by the motion: items are visible and flat by default, and at
  the centre of their range.
- Repeated tumbling is a vestibular trigger; the reduced-motion branch below covers it.

## Reduced-motion fallback

Handled in the source: `reduceMotion = matchMedia('(prefers-reduced-motion:
reduce)').matches` (checked once at load); when true, `init()` returns before Lenis and
the gallery animation, so the images stay flat and scrolling is native. The marquee still
scrubs with scroll (moving type — we would stop that too). Designed fallback for a
two-faced product: show front and back side by side (or stacked on phones), no rotation.

## Licence and attribution

MIT, `LICENSE` © 2009–2026 Codrops: code may be copied and adapted with the copyright and
permission notice kept (in the file header or a `THIRD_PARTY` note). The README credits
Jason Booth as inspiration; `AGENTS.md` says variations 06–15 were made with Claude. The
images in `assets/` have no stated licence — do not reuse them.

## Implementation notes for our stack

- Copying is allowed, but the 01/03 logic is ~30 lines: reimplement in the project's
  `gsap.context()` with scoped selectors and the project's pinned `gsap` + `ScrollTrigger`
  (upstream vendors 3.15.0); keep `invalidateOnRefresh: true`. Lenis only if the project
  already uses it.
- Two-faced product: `.flip { transform-style: preserve-3d }` with `.face--front` and
  `.face--back { transform: rotateY(180deg) }`, both `backface-visibility: hidden`; tween
  the container's `rotationY` 0 → 180 over a pinned, scrubbed range (with a short hold at
  each face via the timeline, not via snap). Both faces are real DOM with text, so the
  back is readable and selectable when it faces the viewer; set `aria-hidden` on the face
  turned away.
- `gsap.matchMedia()` with `(prefers-reduced-motion: reduce)` → side-by-side faces, no
  ScrollTrigger; coarse pointer → a button that flips with a short tween as well as
  scroll.
- Use the CSS route for one or a few objects; the WebGL route (10/11) only if the flip
  is of a photograph broken into tiles and the page already runs Three.js.
