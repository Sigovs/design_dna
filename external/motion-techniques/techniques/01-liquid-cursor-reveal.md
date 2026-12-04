---
id: 01-liquid-cursor-reveal
name: Liquid Cursor Reveal
repo: https://github.com/dghez/mouse-effects-webgl-water
upstream: https://github.com/cortiz2894/mouse-effects
commit: 1ad5e444ffac54b9562ed4b86d373ac6f5bdc380   # 2026-02-03, identical in fork and upstream
demo: https://mouse-effects.vercel.app/mask-cursor
demo_verified: "2026-12-03 renders (HTTP 200, WebGL canvas 1440x900, 0 console errors; 390 touch: renders, tap opens the mask)"
stack: "Next.js 16.1.1, React 19.2.3, three 0.182.0, @react-three/fiber 9.5.0, @react-three/drei 10.7.7, postprocessing 6.38.2 (water page only), gsap 3.14.2 (image-trail page only), leva 0.10.1 — versions as resolved in pnpm-lock.yaml"
licence: "none — study only"
copy_allowed: no
complexity: medium
evidence_level: unlicensed-reference
gsap_compatible: "yes — the effect has no GSAP in it; it adds a WebGL render loop, not a second tween system"
tags: [cursor, webgl, shader, mask, reveal, image, ripple]
---

# 01 · Liquid Cursor Reveal

**Repo note.** `dghez/mouse-effects-webgl-water` is a GitHub fork of
`cortiz2894/mouse-effects` (Christian Ortiz) with no commits of its own: same HEAD,
same README, which still says `git clone …/cortiz2894/mouse-effects`. The project is a
three-effect tutorial site (water ripple, image trail, mask reveal); the technique
catalogued here is the **Mask Reveal** page. Neither repo has a licence.

## How it works

Files: `src/components/mask-cursor/index.tsx` (all of the effect),
`src/app/mask-cursor/canvas.tsx` (R3F `<Canvas>`, `dpr [1,2]`), `src/app/mask-cursor/page.tsx`
(leva defaults: intensity .73, scale .1, viscosity .59, decay .96, revealSize 1.9,
edgeSoftness .1, distortionStrength .002, lightIntensity 0).

1. **Height field in render targets.** Three `WebGLRenderTarget`s, 512×512,
   `THREE.FloatType`, rotated each frame (prev / current / next — a triple buffer, the
   README calls it ping-pong). A full-screen quad runs `fluidUpdateShader`: a damped
   **2D wave equation** (average of 4 neighbours ×2 − previous, `mix`ed by viscosity,
   × decay). It is a ripple height field, not a Navier–Stokes fluid.
2. **Injection.** Each frame the cursor's UV and last UV are uniforms; if velocity >
   0.0001 the shader adds a `smoothstep` disc at the cursor plus 8 interpolated discs
   along the segment from the previous position (the trail), scaled by
   `min(velocity·10, 1)`. A still cursor injects nothing.
3. **Mask + refraction.** The visible plane's `maskFragmentShader` samples two
   textures (base, reveal) with a cover-fit UV function, derives a normal from the
   height field's 4-neighbour gradient, offsets UVs by `normal.xy × distortionStrength`,
   and `mix`es base→reveal by `smoothstep(0, edgeSoftness, height × revealSize)`.
   Optional Blinn specular + fresnel on the ripple (off by default).
4. Because the field decays (`× 0.96` per frame), the hole closes behind the cursor in
   about a second. The reveal is transient by design, never a persistent scratch-off.

Mouse is read from `window` `mousemove` / `touchmove` as viewport fractions.

## Use when

- A single full-bleed image has a meaningful second state of the *same frame*: render
  vs wireframe, finished car vs clay/bare body, day vs night, painted vs primer. The
  demo pairs a render with its wireframe; that is the honest use — the hidden layer is
  a commentary on the visible one.
- Hero or interlude, one per page, where exploration is the content and nothing
  required sits in the hidden layer.

## Do not use when

- The hidden image carries information (price, spec, CTA) — it is pointer-only and
  closes again within a second.
- Two unrelated images: the liquid edge reads as a gimmick when the layers do not
  register to each other pixel for pixel.
- Behind body text. The refraction shifts the image under the text constantly.
- On a page that already has a WebGL hero; two full-viewport GL contexts compete.

## Performance

- R3F default `frameloop="always"`: two passes every frame (512² sim + full-viewport
  composite) **even when the cursor is idle and when the canvas is off-screen**. Nothing
  pauses except the browser throttling rAF in a hidden tab.
- Memory: 3 × 512² RGBA float targets ≈ 12 MB GPU, plus both images as textures.
- Float render targets need `EXT_color_buffer_float`; `HalfFloatType` is the safer
  choice for mobile GPUs (not tested here on a real device).
- The fragment cost is fixed (9 texture reads + the trail loop of 8 distances per
  sim texel); fine on desktop, measurable on low-end phones at `dpr 2`.

## Mobile

- `touchmove` drives it, and a tap also produced a reveal in the 390px emulation
  (synthesised mouse events). There is no designed touch state: on a phone nobody
  "hovers", so most visitors never see the second image.
- **Aspect bug, seen in the 390 screenshot:** `distance(vUv, uMouse)` is measured in
  UV space on a square sim mapped to a non-square viewport, so the reveal is an ellipse
  stretched along the long axis (vertical on phones, horizontal on desktop). Fix by
  scaling the x delta by the plane aspect in the sim shader.

## Accessibility

- Cursor-only content: the second image is unreachable by keyboard, switch or screen
  reader. Treat it as decoration; the base image carries the `alt`, and anything the
  reveal shows must also be stated in plain content.
- Constant refraction under a pointer is mild, but the ripple on large surfaces is
  a vestibular trigger for some users.
- The page title sits over the canvas with no scrim; contrast varies with the image
  (`page-header` overlay, no measurement in the source).

## Reduced-motion fallback

The source does **not** check `prefers-reduced-motion` (grep: no `matchMedia` in
`src/`). Designed fallback: no canvas at all — the base image as a plain `<img>`, and
the reveal image shown as a deliberate second state (a split, a hover-free side-by-side,
or a click/press toggle that crossfades with no distortion). Never ship the shader with
"less ripple" as the reduced state.

## Licence and attribution

No LICENSE file in the fork or upstream; GitHub detects none. All rights reserved:
we may study and describe it, **not copy code or the demo images**
(`public/art-*.jpg` are the author's artwork). The underlying technique — a damped
wave-equation height field in feedback render targets driving a UV offset and a mix
mask — is a textbook method (the classic "2D water" ripple) and can be written from
scratch. Credit Christian Ortiz's demo as inspiration in a code comment if the look is
recognisably derived.

## Implementation notes for our stack

- Reimplement, do not port. Vanilla Three.js pinned by exact version in an import map
  (e.g. `three@0.182.0`, the version upstream resolved — confirm against the project's
  own pin), no R3F/Next/leva.
- One `WebGLRenderer`, an `OrthographicCamera` full-screen quad, two or three
  `WebGLRenderTarget`s at 256–512², `HalfFloatType`.
- Correct the aspect in the injection distance; inject only on `pointermove`
  (`pointerType === 'mouse'`), and **stop the loop** when the field has decayed below a
  threshold and the pointer is still; restart on the next move. Pause via
  `IntersectionObserver` when off-screen.
- Gate: `(hover: hover) and (pointer: fine)` and not `prefers-reduced-motion`, else the
  static fallback above. The `<img>` is in the HTML first; the canvas replaces it only
  after textures load (enhancement over a correct static state).
- GSAP can coexist: if the hero also scrubs on scroll, GSAP may tween a uniform
  (e.g. reveal size) — GSAP owns that one property, the render loop owns the sim.
