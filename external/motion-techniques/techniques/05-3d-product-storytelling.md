---
id: 05-3d-product-storytelling
name: 3D Product Storytelling
repo: https://github.com/adrianhajdin/gsap_macbook_landing
commit: 5312059f07a5311503927158f87c984962b40f44   # 2025-10-07
demo: "none published — README links only to the YouTube tutorial (youtu.be/DEeaT6FxEws) and course pages; repo homepage field is https://jsmastery.com; no GitHub Pages or deployments; a web search found no hosted build"
demo_verified: "2026-12-03 not verified in a browser: no hosted demo, and a local render needs npm install + vite (React/JSX/Tailwind), which this review does not run. Judged from source only"
stack: "React 19.1.1, Vite 7.1.7, three 0.180.0, @react-three/fiber 9.3.0, @react-three/drei 10.7.6, gsap 3.13.0 + ScrollTrigger, @gsap/react 2.1.2 (useGSAP), Tailwind 4.1.13, zustand 5.0.8, react-responsive 10 — versions as resolved in package-lock.json"
licence: "none — study only (code). Bundled third-party assets: MacBook GLB models CC-BY-4.0 (jackbaeten, Sketchfab); SF Pro font files (Apple, not licensed for web redistribution); Apple product copy and footage"
copy_allowed: no
complexity: high
evidence_level: unlicensed-reference
gsap_compatible: "yes — GSAP drives everything, including the Three.js object (tweens group.rotation and material opacity); no second animation system, but a continuous R3F render loop"
tags: [3d, product, webgl, scroll, scrolltrigger, pin, mask, video-texture, react-three-fiber]
---

# 05 · 3D Product Storytelling (MacBook landing)

A JavaScript Mastery tutorial project: an Apple MacBook Pro product page rebuilt in
React + R3F + GSAP. Useful as a map of the standard "Apple-style" devices, not as a
quality reference: it is a teaching build that recreates Apple's own page, copy and
assets.

## How it works

- **Scroll-driven model turn** — `src/components/Features.jsx`: an R3F `<Canvas
  id="f-canvas">` with the MacBook GLB in a `<group>`. `useGSAP` builds two
  ScrollTriggers on the same trigger: one pins `#f-canvas` (`start 'top top'`,
  `end 'bottom top'`, `scrub: 1`) and tweens `groupRef.current.rotation.y` to `2π`
  (GSAP tweening a Three.js object directly); the other (`start 'top center'`,
  `scrub: 1`) is a timeline of `.call(() => setTexture('/videos/feature-N.mp4'))`
  + `.to('.boxN', {opacity: 1, y: 0})` that swaps the laptop's screen video and fades
  in five feature callouts.
- **Screen as video texture** — `src/components/models/Macbook.jsx`: drei
  `useVideoTexture(texture)` from a zustand store; all five feature videos are
  preloaded by throwaway `<video>` elements on mount.
- **Configurator** — `ProductViewer.jsx` + `three/ModelSwitcher.jsx`: two models
  (14"/16") in drei `PresentationControls` (drag-rotate, snap back); size switch tweens
  each group's `position.x` ±5 and every mesh material's `opacity` (set
  `transparent = true`) over 1 s; colour switch rewrites `material.color` on traversal.
- **Studio light** — `three/StudioLights.jsx`: drei `<Environment resolution={256}>`
  with two rect `Lightformer`s (intensity 10) plus three narrow spotlights; no shadows,
  no tone-mapping choices beyond R3F defaults.
- **Masked video reveal** — `Showcase.jsx` + `index.css` `#showcase .mask img`: an SVG
  (`mask-logo.svg`, 1920×1080 dark frame with a cut-out shape) over an autoplaying
  video, initially `transform: matrix(80,…)` (scaled 80×, so the hole fills the view);
  a pinned, `scrub: true` timeline scales it to `scale(1.1)`, closing the frame down to
  the cut-out, then fades in `.content`. Desktop only (`isTablet` skips it).
- **Performance.jsx**: scrubbed image parallax, skipped below 1024px.

## Use when (the technique, not this build)

- A single hero product with a real, licensed 3D model whose *form* is the argument
  (a car's silhouette, a wheel, an engine), and a short sequence (3–5 beats) where each
  scroll step changes one thing about the object: angle, material, what is on its
  surface.
- The mask-zoom device: one moment where a brand shape opens onto footage.

## Do not use when

- No production-grade model exists. A Sketchfab GLB on default lighting reads as a
  game asset; for luxury automotive it is below the photographs.
- The 360° spin is the whole idea — "a model on a turntable" (a full `rotation.y` of
  `2π` tied to scroll is exactly that). The camera should move with intent instead.
- Pages with several heavy media chapters already; this build ships ~24 MB of video
  plus three ~630 KB models before any optimisation.

## Performance

- Two R3F canvases with the default `frameloop="always"`: both render every frame for
  the life of the page, on- or off-screen. No `frameloop="demand"`, no visibility pause.
- Video textures upload a frame per render; five feature videos are preloaded
  eagerly (~9.5 MB) plus `game.mp4` (13.5 MB) autoplaying in the showcase.
- The `.call()` texture swaps sit inside a scrubbed timeline: they fire when the
  playhead passes them in either direction, but each passes its forward value, so on
  scroll-back the screen shows the video of the *next* step, not the current one (read
  from the code; not run).
- Selectors are document-global (`'.box1'`, `'.mask img'`, `'.content'`) — no scope
  passed to `useGSAP` in Features/Showcase. `useGSAP` does give context teardown.

## Mobile

- Branches by `react-responsive` media queries at 1024px: smaller model scale; the
  showcase mask and Performance parallax are skipped (static). The 3D chapters still
  run full WebGL on phones. Not tested on a device.

## Accessibility

- Feature callouts and `.content` start at `opacity: 0` in CSS (`lg:opacity-0`) and
  rely on GSAP to appear — if the script fails or stalls, the copy stays invisible.
- Colour and size controls are clickable `<div>`s (`ProductViewer.jsx`): no button
  role, no keyboard access, no label beyond the visual.
- Spin-on-scroll and a large scale-down mask are classic vestibular triggers.
- The `Loading...` fallback is an `<h1>` inside `Html` — a second h1 on the page.

## Reduced-motion fallback

Not handled: no `prefers-reduced-motion` in `src/`. Designed fallback for our version:
no pin, no scrub — a still render of the object at the chosen hero angle (exported
from the scene, not a lesser live scene), the feature beats as a normal list with a
still per beat, the mask device as its end frame. Configurator controls still work and
switch instantly (no opacity crossfade travel).

## Licence and attribution

- **Code: no licence** (no LICENSE file, GitHub detects none) — study only, no copying.
- MacBook models: CC-BY-4.0, jackbaeten on Sketchfab (header comments in
  `models/*.jsx`) — reusable with attribution, but they are Apple products.
- `public/fonts/*.otf` are SF Pro (the name table says so): Apple's font licence does
  not allow web redistribution. Copy, product names, footage and logo shape belong to
  Apple. None of it is usable for a client.

## Implementation notes for our stack

- Reimplement from the pattern, in vanilla Three.js + GSAP, pinned exactly (e.g.
  `three@0.180.0` / `gsap@3.13.0` as upstream locked them, or the project's pins).
- One renderer, one canvas, `renderer.setAnimationLoop` started by an
  `IntersectionObserver` and stopped when the section leaves; or render on demand from
  the ScrollTrigger `onUpdate` only.
- One pinned section with **one** timeline: camera position/target and material state
  as tweened properties; feature beats as labels; per-beat media swapped from
  `onUpdate` by comparing progress to the label times (direction-safe), not with
  `.call()`.
- Copy visible in CSS by default, hidden only under a JS-added class; real `<button>`s
  for the configurator with `aria-pressed`.
- `gsap.context()`/`gsap.matchMedia()` with a scope element; the reduced-motion and
  phone branches authored, not just skipped.
- The mask-zoom device needs no WebGL: an SVG/PNG frame scaled from a large value to 1
  on `transform` in a pinned scrub — cheap and worth keeping as its own technique.
