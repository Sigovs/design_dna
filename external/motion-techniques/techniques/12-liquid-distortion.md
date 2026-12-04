---
id: 12-liquid-distortion
name: Liquid Distortion (image hover displacement)
repo: https://github.com/robin-dela/hover-effect
commit: 1938cbff22a0379c5c5f17355550961374e7754c   # 2023-06-27
demo: https://tympanus.net/Development/DistortionHoverEffect/
demo_verified: "2026-12-03 live demo not reachable by the automated browser: HTTP 403, Cloudflare bot check. Verified instead from the cloned commit served as static files (prebuilt dist/ and vendored three + gsap, no build or install): example/index.html (the Codrops demo) and index.html (the library's own six cases) HTTP 200, 0 console errors, 0 failed requests at 1440x900; an 8-frame capture after moving the pointer onto a tile shows the displaced cross-over between the two images and its settle. Canvases measure 1440x1440 for a 720px tile: the pixel ratio is hard-coded to 2"
evidence_level: working-source
stack: "ES module / UMD library (hover-effect 1.2.0, microbundle); peer libraries three ^0.149.0 and gsap ^3.11.4 (example vendors gsap 3.11.4 and a non-module three.min.js from the r150 line)"
licence: "MIT — LICENSE © 2018 Robin Delaporte, Aarni Koskela"
copy_allowed: attribution
complexity: low
gsap_compatible: "native — one gsap.to on a shader uniform per hover; no other timing system"
tags: [hover, displacement, liquid, distortion, image, webgl, shader, three, gsap]
runners_up:
  - https://github.com/codrops/LiquidDistortion
  - https://github.com/antonbobrov/threejs-raycaster-liquid-distortion
---

# 12 · Liquid Distortion (image hover displacement)

Robin Delaporte's `hover-effect` (featured on Codrops, "WebGL Distortion Hover Effects",
2018) is the library behind most "liquid image hover" portfolio tiles: on hover, image A
melts into image B along the grain of a displacement map. It is the closest licensed,
current-enough match to "liquid distortion" as an *image/hover* effect. The name itself
comes from Codrops' earlier **Liquid Distortion** slideshow by Yannis Yannakopoulos
(2017) — runner-up below, because it is a PixiJS 4 slideshow, not a hover, and is under
the Codrops licence rather than MIT.

Runners-up: `codrops/LiquidDistortion` (PixiJS 4.5.1 `DisplacementFilter` on the whole
stage + TweenMax 1.20; the displacement sprite drifts continuously in autoplay, slide
changes tween `filter.scale` up, cross-fade, and down; Codrops licence: free in
personal/commercial projects, no as-is redistribution; served locally it renders with 0
console errors but its full-screen canvas is scaled 1.2 and overflows the page by 144px
horizontally at 1440); `antonbobrov/threejs-raycaster-liquid-distortion` (MIT, 2026,
live demo works: raycaster-spawned waves displace a 3D mesh's vertices — liquid on a
model, not on a photograph).

## How it works

Files: `src/hover-effect.js` (the whole library, ~330 lines), `index.html`,
`example/index.html`.

1. **Scene.** One `OrthographicCamera` sized to the parent element, one `PlaneGeometry`
   of the parent's pixel size, one `ShaderMaterial`; `WebGLRenderer({alpha:true})` with
   `setPixelRatio(2.0)`, appended into the parent.
2. **Textures.** `image1`, `image2` and `displacementImage` via `TextureLoader` (or two
   `VideoTexture`s when `video: true`, which then runs a permanent rAF loop).
3. **Shader.** `disp = texture2D(disp, vUv).rg`; the two images are sampled at
   `uv + rot(angle1)·disp·intensity1·dispFactor` and
   `uv + rot(angle2)·disp·intensity2·(1 − dispFactor)` and mixed by `dispFactor`. Image A
   is pushed along the map as it fades out while B arrives pulled the opposite way — the
   "liquid" is entirely in the displacement image (`fluid.jpg`, stripes, dots…).
   Object-fit is done in the shader from `imagesRatio` (`res.zw`).
4. **Motion.** `mouseenter`/`touchstart` → `gsap.to(uniforms.dispFactor, {value: 1,
   duration: speedIn (1.6), ease: 'expo.out', onUpdate: render})`; `mouseleave`/`touchend`
   tween back (`speedOut` 1.2). Rendering happens only in tween updates and texture
   loads: no idle loop. `hover: false` exposes `next()`/`previous()` for buttons.

## Use when

- A tile has two honest states of one subject (photo → the same car with its spec card,
  exterior → interior) and the swap should feel material rather than a cut.
- A small number of large tiles (2–4 in view), pointer-led browsing on desktop.
- The displacement map is chosen to suit the subject (a soft fluid map for paint and
  light; a hard stripe map reads as glitch — usually wrong for luxury).

## Do not use when

- A grid of many tiles: each instance is its own WebGL context (browsers cap them at
  ~16), so a 12-card listing breaks.
- Image B carries information that is only reachable on hover (touch users and keyboard
  users never see it; the library has no focus handling).
- The two images do not share a composition: mismatched framings produce mush, not liquid.

## Performance

- Cheap per frame (3 texture reads per pixel) and idle between hovers, but **one
  renderer and one GL context per element** — the real cost. For more than a few
  tiles use one shared canvas and scissor/viewport per tile.
- The fixed `setPixelRatio(2.0)` renders 4× the pixels on DPR-1 screens; the shader's
  `0.5 * gl_FragCoord.xy / res.xy` assumes exactly that ratio, so the DPR cannot simply
  be lowered without changing the UV maths (use `vUv` instead).
- A `window` resize listener is added per instance and never removed; there is no
  `destroy()` — a leak in any routed build.

## Mobile

- `touchstart` runs the transition and `touchend` reverses it, so a tap flashes B and
  returns to A; a scroll gesture that starts on a tile also triggers it. On phones
  prefer showing B statically, or a tap-to-toggle with a visible state.
- Video mode keeps a continuous rAF loop and two decoding videos per tile — avoid on
  phones.

## Accessibility

- The library draws into a bare canvas with no text alternative; the demo images bake
  their headlines into the bitmap. Our version keeps both states as real DOM (`<img alt>`
  for A, B's facts as text) and the canvas `aria-hidden`.
- Hover-only state change: add a keyboard path (`focus`/`blur` on the tile's link
  triggers the same tween).
- The distortion is a brief, user-initiated motion; acceptable, but under reduced motion
  it must become a cross-fade (below).

## Reduced-motion fallback

None in the source. Designed fallback: under `prefers-reduced-motion: reduce` no WebGL;
the tile swaps A→B with a 200 ms opacity cross-fade on hover/focus (or shows A with B's
facts as visible text). Same states, no displacement.

## Licence and attribution

MIT: copy and adapt with the copyright notice kept. The source also asks, in a
`console.log` banner marked "please respect authorship and do not remove", for credit
— keep a source comment and the notice in `THIRD_PARTY`. Demo images and videos in the
repo have no stated licence — do not reuse. Codrops' LiquidDistortion is under the
Codrops licence (use in projects, no redistribution as-is); antonbobrov's is MIT.

## Implementation notes for our stack

- Reimplement rather than import: the effect is ~40 lines in the project's pinned
  `three` + `gsap` — the package's `gsap ^3.11.4` / `three ^0.149.0` ranges would pull a
  second copy of each. Keep the shader idea (two rotated displacement offsets, mix by
  `dispFactor`), sample with `vUv` and cover-fit UVs from the real image aspect.
- One shared renderer for all tiles on a page (scissor per tile, or a single fixed
  canvas following the tiles' rects), DPR `min(devicePixelRatio, 1.5)`, render only in
  the tween's `onUpdate`.
- Wrap per tile in `gsap.context()`; `gsap.matchMedia()` for `(hover: hover) and
  (pointer: fine)` (WebGL path) vs. coarse/reduced (cross-fade path); tear down the
  context, textures and listeners on route change.
- Displacement map: a soft, low-frequency greyscale noise authored for the project,
  never the repo's sample maps.
