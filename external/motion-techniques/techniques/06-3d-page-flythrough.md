---
id: 06-3d-page-flythrough
name: 3D Page Flythrough
repo: https://github.com/gaspoorf/curve-gallery
commit: 51ac2f562b0af38624da939c7b4e39ba4e6e5b08   # 2026-08-25
demo: https://tympanus.net/Tutorials/CurveGallery/
demo_verified: "2026-12-03 not verified: HTTP 403, Cloudflare bot check ('Just a moment...') served to the automated browser; not bypassed. Local render needs npm install + Vite (bare imports of three/gsap), which this review does not run. Judged from source only. Article https://tympanus.net/codrops/?p=117076 opened (200, Codrops, 2026-07-07, Gaspard Hedde)"
stack: "three 0.184.0, gsap 3.15.0 (core + Observer), vite 8.0.16 — as resolved in package-lock.json; vanilla JS, no framework"
licence: "none — study only"
copy_allowed: no
complexity: medium
evidence_level: unlicensed-reference
gsap_compatible: "yes — GSAP is the only tween system (quickTo on a camera-progress proxy); it uses Observer for virtual wheel/touch input instead of native scroll, which is the part to replace"
tags: [3d, webgl, three, camera, path, scroll, flythrough, gallery, depth]
runners_up:
  - https://github.com/AndrewPrifer/CodropsCameraFlyThroughTutorial
  - https://github.com/JosephASG/codrops-cinematic-scroll-animations
---

# 06 · 3D Page Flythrough (Curve Gallery)

A Codrops tutorial (July 2026): 500 image planes scattered along a closed spline that
was drawn in Blender; scrolling moves the camera along the spline, and planes near the
camera scale up to "focus". Picked over the runners-up because it is the only one in
plain Three.js + GSAP (our stack) and the whole effect is one 270-line file
(`src/main.js`). Runners-up: AndrewPrifer's Theatre.js + R3F fly-through (MIT, 2023,
React; camera keyframed in Theatre Studio and scrubbed by drei `ScrollControls`) and
JosephASG's cinematic scroll demos (React/R3F; variant 2 tweens camera position and a
`lookAt` target per "perspective" in one scrubbed ScrollTrigger timeline under
ScrollSmoother; README says MIT but the repo has no LICENSE file).

## How it works

File: `src/main.js` (all of it), path data in `public/paths/path{1..5}.json`.

1. **Path from Blender.** Each JSON file is an array of `[x, y, z]` points; `buildCurve`
   scales them ×16 and builds a closed `THREE.CatmullRomCurve3` (`'catmullrom'`,
   tension 0.5).
2. **Scene along the path.** `TOTAL = 500` `PlaneGeometry` meshes, `MeshBasicMaterial`
   with one of 19 WebP textures, placed at `t = i/500` on the curve, offset sideways
   along the curve's 2D normal (`nx = -tangent.y, ny = tangent.x`) by ±1 and in depth by
   ±0.75. White `Fog(10, 40)` fades the far planes.
3. **Input → progress.** GSAP `Observer` on `window` (`wheel,touch,pointer`) adds
   `deltaY × 0.8 / (innerHeight × 4)` to `targetT`; `gsap.quickTo(camProxy, 't',
   {duration: 1, ease: 'power3.out'})` smooths it. An "Auto" button advances `t` at
   1/10 per second.
4. **Camera.** Every rAF: `curve.getPoint(t)` → camera position with a fixed
   `CAM_Z = 10` offset. The camera never rotates or looks along the tangent — it is a
   dolly over a flat-ish curve, which keeps the planes facing the viewer.
5. **Focus.** For each of the 500 planes, distance to the camera in XY, Z and `t`; inside
   the gate the target scale is `1 + (1 − d/5.5)³ × 13`, applied through a per-plane
   `quickTo` (0.4 s). Path buttons re-tween every plane to its slot on another curve.

## Use when

- The page is a *place* the visitor moves through: a gallery of a dealer's archive, a
  build log, a collection where depth and sequence are the content.
- The path can be authored (Blender, or hand-placed points) so the camera move is a
  designed shot, not a free camera.

## Do not use when

- Reading content must sit on top: the whole viewport is a moving field.
- The site needs native scroll semantics (anchors, scroll restoration, find-in-page,
  keyboard scroll). This build takes wheel/touch through Observer; the document never
  scrolls.
- Only one or two objects: a flythrough of nearly empty space reads as a demo.

## Performance

- Per frame, a JS loop over 500 planes with a `sqrt` each, and a `quickTo` call per plane
  (most are calls with an unchanged target of 1) — cheap individually, wasteful in
  sum; only planes within the gate need updating.
- 500 separate meshes = 500 draw calls; an `InstancedMesh` per texture (or a texture
  atlas) would cut that to a handful.
- The rAF loop never stops: no visibility pause, no idle detection, renders while
  nothing moves. `setPixelRatio(min(dpr, 2))`, `antialias: true`.
- `resize` handler updates camera and renderer only; plane layout is not responsive.

## Mobile

- Observer's `touch` type drives it, so a swipe moves the camera. There is no
  `touch-action` rule on the canvas container and no phone-specific density or camera
  offset; 500 planes and 2× DPR on a phone are untested here.

## Accessibility

- No text content, no `alt`/description for the images (they are textures), no
  keyboard path: arrow keys and Page Down do nothing because nothing scrolls.
- The five "Path N" buttons are real `<button>`s; the Scroll/Auto toggle changes its label
  but has no `aria-pressed`.
- Continuous forward motion plus scale-up of objects toward the camera is a strong
  vestibular trigger.

## Reduced-motion fallback

The source does not check `prefers-reduced-motion` (no `matchMedia` in `src/`).
Designed fallback: no canvas — the same images as a normal, natively scrolling grid or
sequence in document order, each a real `<img>` with `alt`; if the path itself carries
meaning, one still render of the scene from a chosen station as the section's lead image.

## Licence and attribution

No LICENSE file; GitHub detects none. All rights reserved: study only, no code or images
copied. The technique — a spline from points, `getPoint(t)` for the camera, scroll as `t`
— is textbook Three.js and can be written from scratch; credit Gaspard Hedde's Codrops
tutorial in a comment if the result is recognisably derived.

## Implementation notes for our stack

- Reimplement in vanilla Three.js + GSAP 3 at the project's pins (upstream resolved
  `three@0.184.0`, `gsap@3.15.0`).
- Keep native scroll: replace Observer with a pinned section and one
  `ScrollTrigger` (`scrub` with a value, `invalidateOnRefresh`) whose progress tweens
  `camProxy.t`; with Lenis, run Lenis on `gsap.ticker` as usual. That leaves GSAP as the
  only animation system — no second smoothing layer on top of `quickTo`.
- Camera: aim along the tangent (`lookAt(curve.getPoint(t + ε))`) only if the shot calls
  for it; the author's fixed-orientation dolly is easier on the eye.
- Instanced planes, focus math only for planes within a `t` window, render on demand
  (only when `t` or a focus tween changed), pause with an `IntersectionObserver`.
- `gsap.context()` / `gsap.matchMedia()` for teardown and the reduced-motion and phone
  branches; the static grid is in the HTML first, the canvas replaces it only after
  textures load.
