---
id: 19-warped-grid
name: Warped Grid (image sampled through a cursor-displaced cell grid)
repo: https://github.com/akella/DistortedPixels
commit: 807e5497d9da9177df700d5694f9e3a5fd6df03a   # 2022-01-12
demo: https://tympanus.net/Development/DistortedPixels/
demo_verified: "2026-12-03 live demo not reachable by the automated browser: HTTP 403, Cloudflare bot check, not bypassed. The repo has no build output (Parcel + glsl imports), so it was rendered as a local POC: the cloned files served statically, js/app.js served with its bare imports rewritten to three@0.136.0 and lil-gui@0.16.0 (full versions, jsDelivr) and the two .glsl files inlined — no other change. index.html and index2.html at 1440x900 and index.html at 390x844 (touch): HTTP 200, the canvas fills the viewport, 0 errors of its own (the only console errors were the Codrops ad scripts we blocked), no horizontal overflow; first frame is a scrambled mosaic that settles into the photo within ~2.5 s; a synthetic mouse sweep tore a trail of displaced blocks behind the cursor that relaxed back. rAF ran at ~60/s permanently, idle included; reduced motion emulated: identical (no handling). Runner-up React Bits GridDistortion live page: HTTP 200, renders, 0 console errors"
stack: "three r136 (pinned by RGBFormat, removed in later releases) WebGLRenderer + OrthographicCamera, one full-screen ShaderMaterial plane, a Float32 DataTexture as the displacement grid, lil-gui; Parcel build with glslify"
licence: "MIT — LICENSE © 2009-2021 Codrops"
copy_allowed: attribution
complexity: medium
evidence_level: local-poc
gsap_compatible: "yes — independent render loop; GSAP can own the settings (strength, relaxation, an intro 'settle' or a scroll-scrubbed strength) as plain values the loop reads; it does not replace the per-frame grid update"
tags: [grid, distortion, warp, displacement, datatexture, webgl, three, cursor, hover, image, pixel]
runners_up:
  - https://github.com/DavidHDev/react-bits
---

# 19 · Warped Grid (Distorted Pixels)

A photograph behind a coarse invisible grid (15–600 cells per side). Moving the pointer
pushes the cells under it in the direction and speed of the movement, so the picture tears
into displaced blocks along the cursor's path, then every cell eases back to rest. On load
the grid starts randomised and "settles" into the photo. Yuri Artiukh (akella), Codrops
tutorial January 2022; the README credits the Infinite Bad Guy website as the original.
Picked as the original, MIT and small (`app.js` 263 lines, a 20-line fragment shader).

Runner-up: **React Bits `GridDistortion`** (David Haz, `src/content/Backgrounds/
GridDistortion/GridDistortion.jsx` at commit `5427a690fb5f489113f83cbfbde0f29e7f345e0c`,
2026-12-03; live page https://reactbits.dev/backgrounds/grid-distortion renders). The same
idea, rewritten in raw WebGL2 for React: drag / push / swirl modes, soft (bilinear) vs
blocky cells, optional chromatic split, click ripples, intro scramble, idle drift,
render-only-while-busy, and a reduced-motion branch. Better engineered, but **MIT + Commons
Clause** (use inside a site allowed; redistributing the component, alone or ported, is
not) and React-only.

"Warped grid" can also mean a visible line grid bent by the cursor (a lens on a mesh) or a
grid of cards curved on scroll; no reference implementation of those was found that beat
these two.

## How it works

Files: `js/app.js`, `js/shader/fragment.glsl`, `index*.html` (`data-grid`, `data-mouse`,
`data-strength`, `data-relaxation` per demo).

1. **The grid is a texture.** `regenerateGrid()` creates a `size × size` `Float32Array`
   (RGB) and wraps it in a `DataTexture` with `NearestFilter` — each texel is one cell's
   (dx, dy) offset. Initial values are random ±125 → the scrambled first frame.
2. **Every frame (CPU):** all offsets are multiplied by `relaxation` (0.9 default, 0.96 in
   demo 2) — the settle; then for every cell within `mouse × size` of the pointer, the
   pointer's velocity (`vX`, `vY`, from the last `mousemove`) times `strength × 100 ×
   power` is added, `power = clamp(maxDist / distance, 0, 10)`; velocity decays ×0.9.
   `texture.needsUpdate = true`.
3. **Fragment shader:** cover-fit UV for the photo, then
   `texture2D(uTexture, newUV - 0.02 * offset.rg)` where `offset` is the cell's texel —
   nearest filtering is what makes it blocky.
4. Grid sizes in the demos: 50 (1), 607 (2, near per-pixel smear), 15 (3, 4, big blocks).

## Use when

- One full-bleed image whose subject survives being torn for a moment — a texture, an
  architectural detail, an abstract campaign visual — on a page whose voice is digital,
  glitchy or editorial-experimental.
- A hero that rewards the pointer with a material response, with the static photo as a
  complete composition.

## Do not use when

- The image is a product that must stay true (a car's paint, a face, a watch dial):
  tearing reads as damage.
- Text sits on the image and must stay legible; the displaced blocks sample across the
  type's backing area and change the contrast under it.
- A luxury or calm register — it is loud. Also never as a background on several
  sections.
- Touch-first audiences without a designed alternative (see Mobile).

## Performance

- The grid update is CPU work every frame: `size²` cells for relaxation plus a nested loop
  over all `size²` cells for the brush — 2 500 at grid 50, ~368 000 at grid 607, every
  frame, plus a full texture upload. Keep grids ≤ 60 or move the brush to the GPU
  (ping-pong render targets).
- The loop never stops (measured ~60 rAF/s at idle) and ignores visibility; pause when
  off-screen, when the tab is hidden, and when all offsets are below a threshold
  (React Bits does the last).
- One plane, one draw call; DPR capped at 2. The canvas is sized from its container but
  the photo's aspect is hard-coded (`imageAspect = 1 / 1.5`) — derive it from the image.

## Mobile

- Input is `mousemove` on `window` only: on a phone nothing reacts except the load-time
  settle (verified at 390: renders, settles, no overflow). Options: map `pointermove`
  during touch-drag (it competes with scroll — use only on a non-scrolling hero), or a
  scroll-velocity brush along the centre line, or just the settle as an intro.
- Full-screen WebGL on low-end phones: cap DPR at 1.5 and the grid at 20–30.

## Accessibility

- The `<img>` stays in the DOM as the texture source with `alt=""` in the demo; in our
  version give it a real `alt` and keep it (visually hidden or under the canvas) so the
  image has a text alternative; mark the canvas `aria-hidden="true"`.
- Motion is tied to the user's own pointer movement and stops when they stop — less
  intrusive than autoplay, but the random first frame is an unrequested flash of noise.
- No content depends on it; if WebGL fails, show the `<img>` (the demo has no fallback path at
  all).

## Reduced-motion fallback

Not handled at source (verified). Designed fallback: the plain photograph, no canvas (or a
canvas with offsets fixed at zero), no intro settle. React Bits shows the minimum: under
`reduce` no idle drift, no intro scramble, no click ripple, immediate reveal — we would go
further and not mount the canvas at all.

## Licence and attribution

- DistortedPixels: MIT, `LICENSE` © 2009-2021 Codrops — copy and adapt with the notice
  kept. Photos are from Unsplash per the README (not ours; use our own imagery).
- React Bits: "MIT + Commons Clause License Condition v1.0" © 2026 David Haz — use in an
  application/website allowed with the notice; selling, sublicensing or redistributing the
  component itself (alone, bundled or ported) is not. Read as: study the mechanism; if we
  ship its code inside a client site, keep the notice and never republish it as a
  component.

## Implementation notes for our stack

- Reimplement (≈80 lines) in the project's pinned three.js, not r136: use `RGFormat` or
  `RGBAFormat` with `FloatType` (or `HalfFloatType` for mobile), `NearestFilter`; one
  `ShaderMaterial` on a plane, orthographic camera.
- Use `pointermove` with velocity in CSS px / frame normalised by size; compute the brush
  only over the cells inside the radius (bounding box), not the whole grid.
- Render on demand: run the loop while the pointer moves or any |offset| > ε; pause via
  IntersectionObserver and `visibilitychange`.
- GSAP owns the parameters, not the loop: e.g. tween `strength` from 0 on section entry,
  or a one-shot "settle" intro (random offsets × a tweened factor), inside the section's
  `gsap.context()`; `gsap.matchMedia()` for reduced motion and `(pointer: coarse)`.
- Choose `grid` by composition: 12–20 for bold architectural blocks, 40–60 for a fine
  tear; anything above ~100 is a smear, not a grid.
