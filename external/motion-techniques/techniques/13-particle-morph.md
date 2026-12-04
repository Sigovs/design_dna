---
id: 13-particle-morph
name: Particle Morph (point cloud between shapes)
repo: https://github.com/iamtechartist/human-cell-visualizer
commit: 6d2cc31cda73e40fe0bb53e0d57a70b1c4ebf3c0   # 2026-07-28
demo: https://iamtechartist.github.io/human-cell-visualizer/
demo_verified: "2026-12-03 works: HTTP 200, 0 console errors, 0 failed requests, WebGL canvas 1440x900; ArrowRight morphed the cone photoreceptor into the melanocyte (frames at +2.5 s and +5 s show particles in flight, then the new cell; the state line returned to 'Anatomical motion active'). 390x844 touch: renders, no horizontal overflow. With reducedMotion emulated the morph never runs: 6 s after ArrowRight the body still has class is-morphing, the label reads 'Reconfiguring into Melanocyte', the cone is unchanged and the nav buttons stay disabled (source: morph progress only advances while !motionPaused, and reduced motion starts paused)"
evidence_level: working-source
stack: "one self-contained index.html: three 0.185.0 (importmap to jsDelivr, pinned) + es-module-shims 1.10.0; OrbitControls, EffectComposer + UnrealBloomPass; custom GLSL Points shaders; no build"
licence: "MIT — LICENSE © 2026 Techartist"
copy_allowed: attribution
complexity: high
gsap_compatible: "yes — the morph is one uniform (uMorphProgress) advanced by the source's own rAF loop; GSAP can own that value instead (or ScrollTrigger, for a scroll-driven morph)"
tags: [particles, morph, points, three, shader, point-cloud, 3d, transition]
runners_up:
  - https://github.com/J0SUKE/particles-morphing
  - https://github.com/MisterPrada/morph-particles
---

# 13 · Particle Morph (point cloud between shapes)

A cloud of points holds one shape, then flies into another — model to model, logo to
text, object to object — usually scrubbed by scroll or stepped by a control. The
technique is the Three.js Journey "particles morphing" pattern (several position
buffers, one progress uniform, per-particle stagger by noise); the chosen source is the
most complete *licensed and running* version found: Techartist's **Human Cell
Visualizer** (2026, MIT), three procedurally built cells (≈108k particles on desktop)
morphing along curved, field-bent paths, with keyboard control and a pause.

Runners-up, both **unlicensed (study only)** but closer to a site build:
`J0SUKE/particles-morphing` (2024, Vite + TS, three 0.167 + gsap 3.12) morphs between
three **car** models sampled from GLTF (Nissan Skyline, Suzuki Alto, VW van — Sketchfab
CC-BY-4.0 models), with a GPGPU flow-field (`GPUComputationRenderer`) keeping each shape
alive and a `gsap.to(uProgress, {value: 1, duration: 2})` on next/prev; its Vercel demo
now answers 404. `MisterPrada/morph-particles` (2025, three 0.164 + Lenis + GSAP) is the
scroll-driven version: an FBO simulation shader mixes five position textures by
`uScroll` with a per-particle random delay; its live site
(christmas.misterprada.com) renders with 0 console errors, but the repo omits the `.glb`
models, so it does not run from source.

## How it works

File: `index.html` (≈3,300 lines; shader in a template string around l.2090–2780,
loop around l.3240).

1. **Shapes as attributes.** Three generators (`buildConePhotoreceptor`,
   `buildMelanocyte`, `buildPurkinjeNeuron`) each return `PARTICLE_COUNT` points with
   position, meta (role, hierarchy), flow direction and normal; all three are stored on
   **one** `BufferGeometry` (`position`, `aPosition1`, `aPosition2`, `aMeta0..2`,
   `aFlow0..2`, `aNormal0..2`). `semanticSpatialSort` orders each set so that particle *i*
   in shape A and in shape B belong to comparable parts — the reason the morph reads as
   reorganisation rather than noise. (For GLTF models, J0SUKE pads every model to the
   largest vertex count by re-using random vertices.)
2. **Morph in the vertex shader.** `uCurrentShape`, `uTargetShape`, `uMorphProgress`.
   Per particle a release/capture window is derived from its role and a hash
   (`releaseStart ≈ 0.02–0.05`, `captureEnd ≈ 0.59–0.9`), giving a stagger; the point
   travels a **cubic Bézier** from A to B whose control points push out along A's
   normal/flow and pull in along B's, bent by a curl-like `fluidField`; colour, alpha and
   glow energy blend on the same `flight` value.
3. **Driver.** `morphTo(index)` sets the target, disables the nav, adds
   `body.is-morphing`; the loop adds `delta * 0.35` per frame (≈2.9 s), then commits the
   new shape and re-enables the nav. Two `Points` (base + additive glow) share the
   geometry; a bloom composer runs at ≤ 0.68× the pixel ratio.
4. **Render on demand.** A frame renders only when motion is on, controls or pointer
   changed, or `renderDirty` is set.

## Use when

- One object should *become* another and the change is the message: the car → its
  engine, the badge → the model, one model year → the next — a deliberate chapter turn,
  stepped by a control or scrubbed across one pinned section.
- The particle state is the brand's material (light, dust, precision), on a dark ground.

## Do not use when

- The subject must be seen as a photograph: a point cloud of a car is an abstraction of
  it, never a product shot (and never a stand-in for missing photography).
- As ambient decoration behind copy — 100k moving points pull every eye.
- On a page that has no other WebGL: three + bloom + 100k points for one moment is a
  heavy dependency; a video of the morph may serve.

## Performance

- Desktop 108k / tablet 86k / mobile 62k particles (`PARTICLE_COUNT` by media query);
  DPR capped 1.65 / 1.45 / 1.25; bloom at ≤ 0.68× resolution; render-on-demand when idle.
- Every shape lives in vertex attributes: memory grows linearly with the number of
  shapes (12 attributes for 3 shapes). For more than ~4 shapes use position textures
  (MisterPrada's FBO approach) instead.
- The vertex shader is heavy (two shape evaluations, Bézier, two field samples per
  point); the fragment side is light (`depthWrite: false`, additive glow pass).
- Loads three from jsDelivr at a pinned version — fine for a demo, not for our builds
  (bundle the project's own pin).

## Mobile

- Fewer particles and lower DPR on ≤ 700px; OrbitControls maps one finger to rotate,
  two to dolly-rotate — on a scrolling page that captures the scroll gesture; disable
  orbit on touch in our version.
- Verified at 390px: renders, no overflow. Battery cost of a continuous loop: pause it
  when the section is off-screen (`IntersectionObserver`).

## Accessibility

- Good bones: arrow keys morph, Space pauses, the cell name sits in an `aria-live`
  region, nav buttons are real buttons with `aria-current` dots.
- The canvas itself has no text alternative; each shape's name and description must be
  in the DOM (here they are, in the info panel).
- Particle swarms are a vestibular trigger; morphs should be user-initiated or tied to a
  short scroll range, never looping.

## Reduced-motion fallback

The source starts paused under `prefers-reduced-motion: reduce` and kills CSS
animation — but the morph is gated on the same pause, so a step request leaves the
page stuck mid-state with the controls disabled (verified, see front matter). Designed
fallback: under reduced motion, a step **cuts** to the target shape (set current =
target, progress = 0, one render), keeps the ambient drift off, and leaves the controls
live.

## Licence and attribution

MIT: copy and adapt with the notice kept. The procedural cells are code, not assets, so
nothing else to clear. Runners-up: J0SUKE and MisterPrada carry no licence — study only;
J0SUKE's car models are CC-BY-4.0 (Sketchfab, credit required) and the wrong cars for
any client anyway.

## Implementation notes for our stack

- Shapes: sample the client's own model with `MeshSurfaceSampler` (even density, unlike
  raw vertices) or rasterise text/logo SVG to points; equalise counts; sort both sets
  spatially (e.g. by height then angle) before upload so the flight is coherent.
- Keep the idea, not the file: one `BufferGeometry` with `aPositionA/aPositionB` (swap
  buffers between steps), a vertex shader with per-particle delay from a hash and a
  curved path, `uProgress` owned by GSAP — `gsap.to(u, {value: 1, duration: 1.6})` for a
  stepped morph, or a pinned ScrollTrigger (`scrub: 0.6`) for a scroll morph. One
  `gsap.context()` per section.
- `gsap.matchMedia()`: reduced motion → cut between shapes (or show the target model as
  a still render); coarse pointer → no orbit, fewer particles, DPR ≤ 1.25.
- The bloom pass is optional; additive blending with soft round sprites gives most of
  the glow at a fraction of the cost.
