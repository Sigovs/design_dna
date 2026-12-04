---
id: 11-dot-matrix-reveal
name: Dot Matrix Reveal
repo: https://github.com/gl-transitions/gl-transitions
commit: 181b1d735adeb5bd78df9ea59da33a92bfd5f3ca   # 2026-12-03
demo: https://gl-transitions.com/editor/PolkaDotsCurtain
demo_verified: "2026-12-03 works: gl-transitions.com/editor/PolkaDotsCurtain and /editor/Halftone HTTP 200, 0 console errors, 0 failed requests; a 12-frame capture of each preview canvas shows the incoming image arriving through a growing dot grid (PolkaDotsCurtain) and the outgoing image breaking into printed dots that re-form as the incoming one (Halftone). /editor/DotMatrix answers 'Page not found': the file was merged on the day of reading and is not deployed yet, so it was read, not seen. Previews are 256x200 in headless Chromium with software WebGL"
evidence_level: working-source
stack: "one GLSL ES 1.00 function per transition (gl-transitions spec v1: uniforms progress + ratio, getFromColor / getToColor); no runtime of its own — the host supplies a full-screen quad, two textures and the progress value. npm package gl-transitions@3.5.0 ships the sources"
licence: "MIT (repo LICENSE; each file restates 'License: MIT' in its header — PolkaDotsCurtain by bobylito, Halftone and DotMatrix by gre)"
copy_allowed: attribution
complexity: low
gsap_compatible: "yes — the whole effect is one float (progress) that GSAP or ScrollTrigger can own; no second animation system"
tags: [dots, halftone, dot-matrix, reveal, image, transition, shader, webgl, scroll]
runners_up:
  - https://github.com/jhereg00/halftone-reveal-prototype
  - https://github.com/codrops/PixelTransition
  - https://ui.aceternity.com/components/canvas-reveal-effect
  - https://github.com/d3adrabbit/ScanningEffectWithDepthMap
---

# 11 · Dot Matrix Reveal

An image (or a frame) appears through a grid of dots that grow until they close into the
whole picture — or, in the halftone variant, the picture itself turns into print dots and
back. No single "original" exists: the look comes from print halftone and LED/LCD
matrices and is rebuilt in every portfolio. The best real, licensed, runnable sources are
three small shaders in **gl-transitions** (Gaëtan Renaudeau's open transition collection,
2017–): `PolkaDotsCurtain.glsl` (bobylito, 2018 — the plain dot-grid reveal),
`Halftone.glsl` (gre, 2026 — the editorial one) and `DotMatrix.glsl` (gre, merged
2026-12-03 — an olive LCD look, too kitsch for most briefs). Each is a pure function of
`progress`, so it can be scrubbed by scroll, which is how portfolios use it.

Runners-up: `jhereg00/halftone-reveal-prototype` (2016, **no licence**: Canvas 2D, an
`<img>` drawn through dot circles whose radii grow along a diagonal as a function of
scroll position — the exact scroll-scrubbed image reveal, but study only and it deletes
the `<img>`); `codrops/PixelTransition` (MIT, 2023, GSAP grid-staggered *square* cells
for page transitions; round them with `border-radius` and it is a DOM dot curtain);
Aceternity "Canvas Reveal Effect" (React + R3F `DotMatrix` shader, "inspiration taken
from Clerk's website"; live page works and the dots appear on hover; **Aceternity
licence**, no public repo — not reusable as source here); `d3adrabbit/ScanningEffectWithDepthMap`
(Codrops 2025, WebGPU/TSL dot-grid scan front over a depth map; README says MIT but the
repo has no LICENSE file).

## How it works

Files: `transitions/PolkaDotsCurtain.glsl` (12 lines), `transitions/Halftone.glsl`,
`transitions/DotMatrix.glsl`; the contract is in `README.md` ("GL Transition
Specification v1").

1. **Contract.** The host draws a full-frame quad and calls `vec4 transition(vec2 uv)`
   for each pixel, with `progress` 0→1, `ratio` = width/height, and `getFromColor(uv)`
   / `getToColor(uv)` sampling the outgoing and incoming textures. At 0 only "from" may
   show, at 1 only "to".
2. **PolkaDotsCurtain.** `fract(uv * dots)` puts every pixel in a cell; the pixel shows
   the incoming image when its distance to the cell centre is below
   `progress / distance(uv, center)`. Dots therefore start small near `center` and grow
   outward; a hard step, no anti-aliasing (`dots` = 20 default).
3. **Halftone.** A rotated grid (`angle` 45°, `dots` 28 across the short side). For each
   pixel the four nearest cell centres are evaluated; each dot's radius follows the
   luminance of the image at its centre (darker = bigger), the from→to swap moves across
   the frame (`clamp(2.5t − 1.5·uv.x)`), and an envelope `h` grows the dots out of the
   full image (radius 0.78 cell) and back. The paper colour shows between dots;
   edges are smoothed with `smoothstep(−0.06, 0.06, sd)`.
4. **DotMatrix.** Pixelates to a `pixelCount` grid, 2×2 Bayer dither, 4-level olive
   quantisation, a per-cell body/inner-shadow mask, and a scanline front that swaps
   from→to row by row.

## Use when

- A single hero or chapter photograph should *arrive* with a printed, graphic quality —
  the dots are the brand's texture (print catalogue, auction lot, editorial plate).
- Scroll-scrubbed between two photographs of the same subject (studio → road), where
  the dot state is a deliberate middle frame, not decoration.
- Halftone over PolkaDots when the image is the argument: the dots carry its tones, so
  the middle frames still read as the picture.

## Do not use when

- On every image of a page: it becomes the default reveal with a filter on it.
- Over or behind text that must be read during the transition.
- For product photographs that must be judged for colour or finish (paint, leather):
  quantised dots misrepresent them while visible — keep the dot state brief.
- PolkaDotsCurtain on large, sharp-edged images at high DPR: its hard step aliases.

## Performance

- One fragment shader on one quad. PolkaDotsCurtain is ~2 texture reads per pixel;
  Halftone does 4 cells × 2 textures + the pixel itself (≈ 9 reads) — fine for one frame
  in view, not for a grid of twelve canvases.
- The editor's own meter (software WebGL, 256×200): PolkaDotsCurtain draw ≈ 5 ms,
  Halftone similar; relative numbers only.
- Render on demand: draw when `progress` changes, not every rAF tick. Cap DPR at 1.5.
- Decode both images before the first scrubbed frame (`img.decode()`), or the first
  frames sample a black texture.

## Mobile

- Same shader; cost scales with pixels, so cap DPR (1–1.5) and the canvas to the image's
  box rather than the viewport. `dots` is relative to the short side, so the grid stays
  proportional on a 390px phone (fewer, larger dots on screen — check they still read as
  dots, not blobs; raise `dots` on narrow screens).
- Scroll-scrubbed on touch works as normal scroll; no hover dependency.

## Accessibility

- The canvas is decoration over a real `<img alt>` (keep the image in the DOM, visually
  replaced by the canvas, or use the canvas as `aria-hidden` over it).
- Halftone/LCD middle frames are low-legibility by design: no text inside the frame.
- Dense moving dot grids can shimmer (moiré) on scroll; keep the dot count moderate and
  the transition short.

## Reduced-motion fallback

The source has none (it is a function, not a page). Designed still: under
`prefers-reduced-motion: reduce`, show the final image (progress = 1) with no canvas, or
a short opacity cross-fade between the two images if both must be seen. Never leave the
page at a dotted middle frame.

## Licence and attribution

MIT (`LICENSE`, © 2017-present gl-transitions contributors). Each transition file
carries its own header (`Author`, `License: MIT`); keep that header comment when copying
the GLSL into our shader. The sample images on gl-transitions.com are theirs — do not
reuse them. The runners-up are not copyable: jhereg00 has no licence; Aceternity is a
proprietary licence without a public repo; d3adrabbit has no LICENSE file.

## Implementation notes for our stack

- Wrap the transition in a Three.js `ShaderMaterial` on a `PlaneGeometry(2,2)` with an
  orthographic camera: define `progress`, `ratio`, `uniform sampler2D from, to;` and
  `getFromColor(uv) = texture2D(from, uv)` (apply object-fit: cover in UV space so
  `ratio` and the image aspect agree). The npm package `gl-transitions@3.5.0` (pinned)
  ships every source string if we would rather import than paste.
- Drive `uniforms.progress.value` with one tween inside `gsap.context()`, or with a
  ScrollTrigger (`scrub: 0.5`) on the image's section; render in the tween's `onUpdate`
  only.
- `gsap.matchMedia()`: reduced motion → no canvas, final image; coarse pointer → same
  scroll behaviour, raised `dots`.
- No Three.js on the page? A 40-line raw WebGL runner is enough; do not add a library
  for one effect.
