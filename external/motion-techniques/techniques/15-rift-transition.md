---
id: 15-rift-transition
name: Rift Transition (tear / rift between two images)
repo: https://github.com/gl-transitions/gl-transitions
commit: 181b1d735adeb5bd78df9ea59da33a92bfd5f3ca   # 2026-12-03
demo: https://gl-transitions.com/editor/PaperTear
demo_verified: "2026-12-03 works: gl-transitions.com/editor/PaperTear, /editor/LightningRift and /editor/OutlineTear HTTP 200, 0 console errors, 0 failed requests. A 12-frame capture of the preview canvas shows PaperTear opening a ragged vertical seam whose halves part with white fibre rims over a soft shadow, and LightningRift cracking forked white-hot slits that widen until the incoming image fills the frame. Image-to-image only: no source found does this as a live DOM page transition, so for whole pages this entry is an approximation (see Implementation notes). Previews 256x200, headless Chromium, software WebGL"
evidence_level: working-source
stack: "one GLSL ES 1.00 function per transition (gl-transitions spec v1: progress, ratio, getFromColor / getToColor, plus @range/@color uniforms); the host supplies the quad and two textures; npm gl-transitions@3.5.0 ships the sources"
licence: "MIT (repo LICENSE; PaperTear, LightningRift and OutlineTear headers: Author gre, License MIT)"
copy_allowed: attribution
complexity: medium
gsap_compatible: "yes — one progress float for GSAP or ScrollTrigger to own"
tags: [rift, tear, paper, crack, split, transition, image, shader, webgl, scroll]
runners_up:
  - https://github.com/maxpain-sys/dimensional-rift-tear
  - https://github.com/codemure-official/shattering-transition
---

# 15 · Rift Transition (tear / rift between two images)

**Approximation for page transitions.** No open-source "rift" *page* transition was
found (GitHub, Codrops, Awwwards element listings, CodePen search); every real tear or
rift found works on two images or a captured frame. The best of those are three recent
shaders by Gaëtan Renaudeau (gre, the author of GL Transitions) in **gl-transitions**:
`PaperTear.glsl` (2026-10/11 — a ragged vertical seam, the halves pulled apart with
paper fibres), `OutlineTear.glsl` (2026-11 — the tear follows the image's own strongest
horizontal edge, e.g. a horizon) and `LightningRift.glsl` (2026-11 — forked slits
crack down and widen into the next image). PaperTear is the primary: it is the rift
without a genre costume; LightningRift is the literal name, but its electric styling is
rarely right for a luxury brand.

Runners-up: `maxpain-sys/dimensional-rift-tear` (MIT, 2026, Canvas 2D + MediaPipe hands
+ WebAudio): `public/js/tear.js` builds a 16-point jagged seam between two points
(half-width `open · maxW · sin(πt)^0.65` plus band-limited sine noise), clips to it and
paints the "other side" (inverted, hue-stepped camera feed, glitch slices, chromatic
ghosts, ben-day dots, glowing magenta→cyan rims). The live page loads its start screen
with 0 console errors, but the rift needs a camera and two fists — read, not seen. Its
`DimensionalTear.update(A, B, targetOpen…)` would take a scroll value just as well.
`codemure-official/shattering-transition` (2026-11, **no licence**): a vanilla DOM page
transition that snapshots the page, cuts Voronoi shards by polygon clipping, draws the
crack, then drops the shards — the only true *page* break found, study only, not run.

## How it works

Files: `transitions/PaperTear.glsl`, `transitions/OutlineTear.glsl`,
`transitions/LightningRift.glsl`; contract in `README.md`.

1. **Contract.** As in entry 11: `vec4 transition(vec2 uv)` with `progress` 0→1,
   `ratio`, `getFromColor`, `getToColor`.
2. **PaperTear.** The seam is `tear(y) = meander(y) + jags(y)`: two low sines for the
   wander (`roughness` 0.12) plus triangle-wave and sine terms at 19–47 cycles for the
   sharp teeth. Each half is "unfolded" — shifted out by `away = p²·(…)` (far enough to
   leave the frame) and leaned by `tilt·p(2−p)` so the top opens first. A pixel shows
   the left half if it lies left of the shifted seam, the mirrored right half likewise,
   otherwise the incoming image; a `fibers(y)` band past the edge is tinted `paper`
   (the white torn rim, `rim` 0.012), and a `shadow` (alpha 0.35) falls on the incoming
   image near the seam. Fibres fade in over the first 15 % so the intact image has no
   edge.
3. **OutlineTear.** Samples luminance on a coarse ladder per column, weights the
   strongest vertical brightness change, and runs a quadratic B-spline through those
   knots: the tear follows the horizon/skyline; the top half peels up from the left,
   the bottom drops from the right.
4. **LightningRift.** Up to five bolts (`strikes` 3) strike one after another; each is a
   piecewise-linear zig-zag trunk with three branches; the slit width grows with
   `sqrt(age)` and then all slits dilate (`grow`) until the incoming image covers the
   frame; a heat glow and a white-hot rim fade by the end.

## Use when

- A chapter turn between two full-bleed photographs where the *break* is the idea:
  before → after, archive → present, the old car → its restoration. Scroll-scrubbed
  across a pinned section, or a one-shot on a deliberate click.
- OutlineTear when the first image has a strong horizon (a road, a skyline) — the tear
  reads as the landscape splitting.

## Do not use when

- Routine navigation between pages: a tear on every link is a gimmick, and it needs
  the outgoing page as an image (below).
- Over text the visitor must read during the transition.
- LightningRift on a quiet, premium brand: it reads as a game trailer.
- When the two images do not belong together — a tear implies the second was "behind"
  the first.

## Performance

- One quad, one fragment shader. PaperTear ≈ 4–6 texture reads per pixel and cheap
  maths; LightningRift loops 5 strikes × 3 branches with value noise — the heaviest.
  The editor's meter (software WebGL, 256×200): PaperTear draw ≈ 13 ms, LightningRift
  ≈ 20 ms ("50 fps" at that tiny size) — relative only; on a GPU at full screen both are
  fine, but cap DPR at 1.5 and render only while progress changes.
- OutlineTear evaluates its outline per pixel from 3 knots × 9 samples; precompute it
  into a 1-D texture if it is used full-screen on phones.

## Mobile

- Shaders are resolution-independent (`ratio` keeps the jags proportional); on a tall
  390px frame PaperTear's seam is long and thin — raise `roughness` slightly for the
  portrait image, and author a portrait image pair rather than cropping the desktop one.
- Scroll-scrubbed on touch behaves like any scrubbed section; no hover.

## Accessibility

- Both images remain real `<img alt>` in the DOM; the canvas is `aria-hidden`.
- A tear is a sudden, high-contrast motion — keep it user-initiated or tied to a short
  scroll range, never autoplaying or looping. LightningRift's flashes: keep below three
  per second (it strikes three times in ~0.3 of progress — slow the progress so a strike
  is not a flash).

## Reduced-motion fallback

None in the source (it is a function). Designed fallback: under
`prefers-reduced-motion: reduce`, no canvas; the second image replaces the first with a
short opacity cross-fade (or both are shown in sequence as stills). No tear frames.

## Licence and attribution

MIT (`LICENSE`, © 2017-present gl-transitions contributors); keep each file's header
(`Author: gre`, `License: MIT`) in our shader. Editor sample images are not ours.
`dimensional-rift-tear` is MIT (© 2026 LO) — its seam code may be adapted with the
notice; `shattering-transition` has no licence — study only.

## Implementation notes for our stack

- Image-to-image (the honest use): same runner as entry 11 — Three.js `ShaderMaterial`
  on a full-frame quad, `getFromColor/getToColor` with cover-fit UVs, `progress` owned
  by a ScrollTrigger (`pin: true, scrub: 0.6`) or a 1.4 s `power2.inOut` tween; render
  in `onUpdate` only. Expose `roughness`, `rim`, `paper`, `shadow` as tokens (the paper
  tint should be the page's own off-white, the shadow its ink).
- Page-level (approximation): do not screenshot the DOM (html2canvas is slow and
  inexact). Either (a) tear between the two pages' hero images while the rest of the
  page cross-fades, or (b) do it in the DOM: two clones of the outgoing section, each
  clipped with a CSS `clip-path: polygon()` built from the same `tear(y)` function
  (sampled at ~40 points), translated apart with GSAP, revealing the incoming section
  underneath — live text, no WebGL.
- `gsap.matchMedia()`: reduced motion → cross-fade; coarse pointer → same scrub, portrait
  image pair.
