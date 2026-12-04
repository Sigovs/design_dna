---
id: 09-hyperspace-tunnel
name: Hyperspace Tunnel (warp-speed starfield)
repo: https://github.com/frequin/space-travel
commit: bb79edbf4ce21268607a3f65b9138f03f6fefc52   # 2026-06-12, v2.0.1 (npm space-travel 2.0.1, published the same day)
demo: https://webgl-space-travel.requin.pro/
demo_verified: "2026-12-03 works: HTTP 200, 0 console errors, 0 failed requests; WebGL canvas 1440x900 renders a drifting starfield with nebulae at throttle 0; after five ArrowUp presses (+0.2 throttle each) the stars stretch into radial streaks with coloured nebula tunnel — warp verified in the screenshot"
stack: "TypeScript, ogl 1.0.11 (as resolved in package-lock.json), no other runtime dependency in src/lib; Vite for the demo. v1.x (three 0.127) is the older line"
licence: Unlicense
copy_allowed: yes
complexity: medium
evidence_level: working-source
gsap_compatible: "yes — it owns its own rAF loop and eases `throttle` itself with a per-frame lerp; set throttleLerpFactor to 1 and let GSAP tween the value, so GSAP owns the timing and the library only renders"
tags: [hyperspace, warp, starfield, tunnel, webgl, ogl, shader, transition, space]
runners_up:
  - https://github.com/Anemolo/Infinite-Lights
  - https://github.com/sergiss/hyperspace
---

# 09 · Hyperspace Tunnel (Space Travel)

A WebGL starfield whose stars stretch into light streaks and whose nebula "tunnel"
speeds up as one number, `throttle` (0–1), rises. Inspired by nova.app (README). Public
domain, maintained (v2.0.1, June 2026, moved from three.js to OGL), small (`src/lib`
≈1,070 lines), with a clean API: `new SpaceTravel({canvas}).start()`, `.throttle = x`,
`.opacity`, `pause()`, `resume()`, `resize()`. Runners-up: `Anemolo/Infinite-Lights`
(Codrops 2019, "High-speed light trails": a highway of light trails with distortion
presets — a different image, road not space; bundled three.min.js; Codrops' custom
licence: free to use in projects, not to redistribute as-is or as a plugin) and
`sergiss/hyperspace` (MIT, 2021, 60-line Canvas 2D "old school" radial lines, fixed
640×480 canvas, no speed control). `CliffDR/space-travel` is a stale fork of the
chosen repo at v1 (three 0.127).

## How it works

Files: `src/lib/space-travel.ts` (API, renderer), `space-travel-context.ts` (clock,
throttle/opacity easing), `starfield-object.ts` + `starfield-material.ts` +
`starfield-shader.ts` (stars), `nebula*.ts` + `cone-geometry.ts` (tunnel clouds),
`src/main.ts` (demo wiring).

1. **Stars as camera-facing quads.** `starfield-object.ts` makes 1,500 stars (seeded
   Park–Miller random, `utils.ts`) in a 40×40×40 box, four vertices each with a
   `corner` attribute 0–3 and a random `colorMix`.
2. **Infinite travel without moving geometry.** `starfield-material.ts` l.111–112:
   `distance += delta × mapLinear(throttle, 0, 1, 0.5, 60)` (time-based). The vertex
   shader adds `distance` on Z and wraps every star with `mod()` into the box, so the
   field streams past forever.
3. **The warp look.** In `starfield-shader.ts`, `rayLength`, `stretchFactor` and
   `thickness` are remapped from `throttle`; corners 0/2 and 1/3 are pushed forward and
   back along the travel direction (the streak), then each quad is rotated in view space
   to `atan(-y, -x)` so streaks radiate from the centre. Size fades in with depth. A
   noise texture sampled by `distance` adds camera shake scaled by throttle.
4. **Tunnel.** Three nebula layers: textured cones (the `cone.glb` mesh baked into
   base64 arrays in `cone-geometry.ts`, so no model loads at runtime) with scrolling,
   rotating textures whose speed, opacity and colour also follow throttle
   (`nebula-material.ts`: `distance` and `rotationDistance` integrate `delta`);
   transparent, `depthWrite: false`.
5. **Easing.** `space-travel-context.ts`: `throttle` and `opacity` approach their targets
   with `lerp(current, target, 0.035)` / `0.016` **per frame** (`lerpWithPrecision`),
   snapping within 0.01. The demo maps ↑/↓ to ±0.2 throttle and Space to pause, and
   pauses on `visibilitychange`.

## Use when

- A short transition that should feel like a jump: entering a configurator, a
  "launch" moment, a loader that hands over to the page in under a second.
- A background for a dark, near-empty section where speed is the subject — scroll
  progress mapped to throttle, so the visitor drives the acceleration.

## Do not use when

- Luxury automotive brand pages by default: the purple sci-fi palette and nova.app
  look are a genre; retune colours (`colorRange`, nebula colours) or skip it.
- Behind running text: streaks at full throttle are high-contrast moving lines.
- As a permanent, always-on background — it renders every frame.

## Performance

- One OGL renderer, DPR capped at 1.5 (`createRenderer`), 1,500 quads + 3 overlapping
  transparent cone layers (no depth writes). Light on desktop; fill-rate from the nebula layers is the cost
  on phones (not measured on a device here).
- The loop runs until `pause()`; only the demo pauses on tab hide. There is no
  off-screen (`IntersectionObserver`) pause in the library.
- Default textures hot-link to the author's demo domain (`particle-sprite.png`,
  `clouds1.jpg`, `noise3.jpg` on the demo host, hard-coded in `starfield-material.ts`
  l.57 and `nebulae-object.ts`) — always pass self-hosted URLs.

## Mobile

- Canvas sized from CSS (`offsetWidth/Height`), resize is manual (`resize()`). No touch
  control in the demo; the API is input-agnostic, so scroll progress or a button can
  drive throttle.

## Accessibility

- Pure decoration: give the canvas `aria-hidden="true"`; nothing in it may carry
  information.
- Radial streaming with camera shake is one of the strongest vestibular triggers on the
  web. Keep it short, never autoplay at high throttle, and offer pause.
- The demo's keyboard controls are global `keydown` listeners with no focus scope.

## Reduced-motion fallback

The library does not check `prefers-reduced-motion`. Designed fallback: do not start
the loop; show a still frame (a pre-rendered image of the field at the chosen throttle,
or one `render()` at throttle 0 with `distance` fixed), and cut the transition to a
plain crossfade between the two states.

## Licence and attribution

The Unlicense (public domain dedication, `LICENSE.md`; `package.json` "The Unlicense").
Copying and modifying are allowed with no attribution required; a credit to Florent
Requin in a comment is still good practice. The textures in `public/` fall under the
same repo licence as far as the repo states — self-host copies, do not hot-link.

## Implementation notes for our stack

- Either install `space-travel@2.0.1` exactly (it brings `ogl` — a second WebGL library
  if the project already uses Three.js), or port the two shaders and the wrap/stretch
  logic into a Three.js `ShaderMaterial` on an `InstancedBufferGeometry` (1,500
  instances × 4 corners). If the page already has Three.js, port; otherwise OGL is the
  smaller dependency.
- Make GSAP the only timing source: construct with `throttleLerpFactor: 1,
  opacityLerpFactor: 1`, then `gsap.to(proxy, {throttle: 1, onUpdate: () =>
  (st.throttle = proxy.throttle)})` or bind it to a `ScrollTrigger` with `scrub`. That
  also removes the per-frame lerp's frame-rate dependence.
- Start the loop in `onEnter`, `pause()` in `onLeave`/`onLeaveBack` and on
  `visibilitychange`; the canvas is `aria-hidden`, positioned behind a static poster
  that is the reduced-motion state.
- `gsap.matchMedia()`: reduced motion → poster only; coarse pointer / small screens →
  fewer stars (`starfield.count`), one nebula layer, DPR 1.
