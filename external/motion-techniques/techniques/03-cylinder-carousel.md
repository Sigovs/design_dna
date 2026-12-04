---
id: 03-cylinder-carousel
name: Cylinder Carousel
repo: https://github.com/fabiomrosa/curvesel
commit: d8c0350fdf8945ef9dbdc1f25093b51a6add98ba   # 2026-11-24
demo: "none hosted (no GitHub Pages, no homepage field, packages not on npm: @curvesel/vanilla and @curvesel/core return 404)"
demo_verified: "2026-12-03 no live demo. The repo's demo/ was rendered locally from source: TS types stripped with Node 24's built-in module.stripTypeScriptTypes into the scratchpad (no npm install, no repo scripts), served statically — renders, drag moves the ring and snaps to card 3, 0 console errors"
stack: "TypeScript 7.0.2 source, zero runtime dependencies; DOM + CSS 3D (matrix3d, perspective); dev only: vite 8.3.8, vitest 5.1.1, @playwright/test 1.65.1, biome 2.6.8; Node >= 26 required by the repo"
licence: MIT
copy_allowed: attribution
complexity: medium
evidence_level: local-poc
gsap_compatible: "partly — the vanilla engine runs its own rAF physics (inertia + spring snap), a second motion system beside GSAP, but it idles at rest; the pure core (curvePose) can be driven by a GSAP tween instead"
tags: [carousel, 3d, css-3d, drag, inertia, keyboard, a11y, headless]
---

# 03 · Cylinder Carousel (curvesel)

A young (1 star, first pushed 2026-11), very carefully engineered **headless** 3D
carousel: your own elements laid on a curve (cylinder, flat or wavy ribbon, tilted
wheel, arc) with drag, inertia and snap. "A lab rewriting a 2012 jQuery carousel."
Not WebGL — every slide is a real DOM element with a CSS `matrix3d`.

## How it works

- `packages/core/src/curve-pose.ts` — a pure function `curvePose(offset, options,
  {size, position})` returns `{x, y, z, rotation (3×3), zIndex, visible}` for the slide
  at `offset` from the active one: a circle of radius `step / curvature` in the chosen
  plane (`xz` cylinder, `yz` wheel, `xy` arc), exact through curvature 0 (flat), with an
  optional wave (numerically integrated), twist and tilt. `presets.ts`: `cylinder` =
  curvature `2π/10` (a closed ring of 10), gap 20, `visibleRange 2.5` (back half hidden).
- `packages/core/src/track.ts` — the physics as pure state functions: drag with rubber
  band past the ends, release into inertia (friction solved in closed form, so any
  frame rate lands on the same position), then a critically damped spring snap
  (ω = 12/s). `land()` jumps to the target at rest (used for reduced motion).
- `packages/vanilla/src/carousel.ts` — `createCarousel(stage, opts)` sets `perspective`
  on the stage and per slide writes only `transform: <centre> matrix3d(…)`, `z-index`,
  `visibility`, `--cs-offset`, `--cs-abs-offset`, `data-cs-active`, `data-cs-visible`.
  Styling (dimming, scale of side cards) is the user's CSS reading those variables
  (`demo/style.css`). `ResizeObserver` + `MutationObserver` re-measure; `destroy()`
  restores every written property.
- `packages/vanilla/src/drag.ts` — one pointer, captured past a 10px threshold, click
  guard after a drag, `touch-action` set from the curve's axis; wheel along the curve
  moves it, a 150ms pause snaps.

## Use when

- A finite, comparable set (6–12 items) where "turning" is the honest metaphor: a
  collection of cars, finishes, chapters of a story, each with real content and
  controls inside the slide (the demo's cards keep live buttons and inputs).
- The surrounding page is calm; the ring is the one spatial idea in its viewport.

## Do not use when

- Many items (30+): a cylinder hides most of them; use a list or grid.
- The content must be compared side by side — only one slide faces the viewer.
- The page already has a WebGL scene doing the "3D" job; two depth languages compete.
- You need scroll-scrubbed rotation: the engine has no scroll mode and `position` is
  read-only (use the core directly, below).

## Performance

- One `requestAnimationFrame` loop that runs **only during inertia or snap**; at rest
  nothing ticks (STATE.md, and `frame` guard in `carousel.ts`).
- Geometry is measured on mount/resize/child change; a frame only writes. Culled
  slides are written once (`visibility: hidden`).
- Cost is ordinary compositing of N transformed layers; heavy media inside slides
  (video, big images) is the real cost — not measured here.

## Mobile

- Pointer events with `touch-action` along the curve's cross axis, so vertical page
  scroll still works over a horizontal ring. Drag threshold prevents accidental taps.
- Perspective and slide size are the user's to set per breakpoint; the demo stage is a
  fixed 900×520 (`demo/style.css`), not a mobile composition. Not tested at 390.

## Accessibility

The best of the five by far, and tested (`e2e/aria.e2e.ts`, `focus.e2e.ts`,
`keys.e2e.ts`, `motion.e2e.ts`): stage is a `region` with
`aria-roledescription="carousel"`, each slide a `group` "n of N"; stage gets
`tabindex="0"`; arrows along the curve step, Home/End go to the ends; focus entering a
slide brings it to the front; an optional user-supplied polite live region announces
the new slide at rest (never during a drag). Back slides are `visibility: hidden`, so
they leave the tab order.

## Reduced-motion fallback

Handled at source (DEC-16): `prefers-reduced-motion` is read at each move (or the
`reducedMotion` option); release, `goTo`, keys and wheel land instantly with no
inertia or spring; a drag still follows the finger. Designed static state for us: the
same ring at rest, instant steps, plus visible Previous/Next buttons (the demo has
them) — no autoplay ever.

## Licence and attribution

MIT, © 2026 Fábio Rosa (`LICENSE`, and per-package `packages/core/LICENSE`,
`packages/vanilla/LICENSE`). We may copy or vendor the source; keep the copyright and
licence text with any copied file.

## Implementation notes for our stack

- No npm package and no compiled build exist upstream, and the repo needs Node ≥ 26
  to build. Options: vendor `packages/core/src` + `packages/vanilla/src` pinned to the
  commit above, converted to JS with Node's built-in type stripping (the sources use
  only erasable TS syntax — verified, the demo ran stripped), with the MIT notice; or
  wait for a published version and pin it exactly. Never point at a moving branch.
- Plain use: `createCarousel(stageEl, { layout: 'cylinder', announcer: liveRegionEl })`,
  style side slides from `--cs-abs-offset`, put scale/opacity on an inner face (the
  demo explains why: a `scale` on the slide would compound with the library's
  transform).
- With GSAP on the page: keep curvesel's own loop for drag/inertia (it idles, and owns
  only `transform`/`z-index`/`visibility` of the slides — do not let GSAP tween those).
  For a scroll-scrubbed ring, skip the vanilla engine: tween a `position` number with a
  ScrollTrigger scrub and in `onUpdate` write `curvePose(i - position, presets.cylinder,
  {size, position})` to each slide via `matrix3d`. Then GSAP is the only time source.
- It is young, single-author and unreleased; treat the API as unstable.
