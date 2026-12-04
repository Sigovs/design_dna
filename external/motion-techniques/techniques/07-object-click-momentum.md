---
id: 07-object-click-momentum
name: Object Click Momentum (drag, throw, spin with inertia)
repo: https://github.com/greensock/GSAP
commit: 5e6c35ff8eedea12d4f229129def635277d8b0f2   # 2026-11-03, package.json 3.15.1
demo: https://gsap.com/docs/v3/Plugins/Draggable/
demo_verified: "2026-12-03 works: HTTP 200; the page's embedded live demo loads gsap/Draggable/InertiaPlugin 3.15.0 from jsDelivr; a synthetic flick on the `type: 'rotation', inertia: true` shape read rotate(100.4deg) at release, 320.3deg at +400 ms, 462.9deg at +1.9 s (keeps spinning, decelerates). Console: one CORS font error from the docs site inside the srcdoc iframe, none from GSAP. The GreenSock CodePen https://codepen.io/GreenSock/pen/NWeLyrq returned 403 (Cloudflare bot check), not bypassed"
stack: "gsap 3.15.1 — src/Draggable.js + src/InertiaPlugin.js + src/utils/VelocityTracker.js; no other dependency"
licence: "GSAP Standard 'no charge' licence (not an OSI/SPDX licence) — https://gsap.com/standard-license"
copy_allowed: "attribution — use and reproduce the published package (free, incl. commercial) with its notices intact; the grant names no right to modify; barred inside no-code visual animation builders that compete with Webflow"
complexity: low
evidence_level: working-source
gsap_compatible: "native — it is GSAP; adds no second animation system"
tags: [drag, inertia, momentum, throw, spin, rotation, gesture, gsap, draggable]
runners_up:
  - https://github.com/prideout/gltumble
---

# 07 · Object Click Momentum (GSAP Draggable + InertiaPlugin)

Press an object, drag or spin it, let go, and it carries the release velocity and
decelerates (optionally to a snap point). For a GSAP project the right implementation is
GSAP's own: `Draggable` with `inertia: true`, which hands the release to `InertiaPlugin`.
Runner-up: `prideout/gltumble` (MIT, 2018, ~150 lines, a trackball for WebGL that spins
and tilts with friction) — its live demo (https://prideout.net/gltumble) is broken today
(`Aborted()` from an unpinned `unpkg.com/filament/filament.js`, black 300×150 canvas) and
its friction is applied per frame (`inertiaSpeed *= 1 − friction` in `tick()`), so the
spin decays faster on 120 Hz screens. No other open, maintained, small implementation
with a live demo was found; Three.js `OrbitControls` damping is camera inertia, not object
throw.

## How it works

Files read at the commit: `src/Draggable.js` (1950 lines), `src/InertiaPlugin.js` (332),
`src/utils/VelocityTracker.js` (196).

1. **Tracking.** On press, `Draggable` calls `InertiaPlugin.track(target, "rotation")`
   (or `"x,y"` / `"top,left"`), `Draggable.js` ~l.1260/1795. `VelocityTracker` samples
   the property on the GSAP ticker and keeps a short history to compute velocity at
   release.
2. **Drag.** `type: "rotation"` maps pointer angle around the element's origin to
   `rotation` (`Draggable.js` l.671–760); `type: "x,y"` maps deltas to transforms.
   `force3D` defaults on so the inertia tween doesn't re-layerize mid-throw (l.1887).
3. **Release → inertia tween.** `animate(inertia)` (l.1031) builds
   `{resistance: (throwResistance || resistance || 1000) / (rotation ? 10 : 1)}` plus
   per-axis `{velocity: "auto", min, max, end}` from `bounds`/`snap`, and a duration
   clamp `{max: maxDuration ?? 2, min: minDuration ?? 0.5, overshoot}` (l.1055).
4. **The physics.** `InertiaPlugin` turns velocity into an end value and duration with a
   constant-deceleration model: `change = duration × checkpoint × velocity /
   checkpointRatio`, duration = `|velocity / resistance|` clamped (l.107–203). With `snap`
   (array or function) the natural end is re-targeted and the duration recomputed so it
   still lands smoothly. It is a GSAP tween, so it can be killed, reversed, or followed.
5. **Clickables.** Presses on `a, input, button, [contenteditable], [data-clickable]` are
   not captured (`_isClickable`, l.321).

## Use when

- An object the visitor would want to handle: turn a wheel or a badge, flick through a
  rail of cars, spin a 360° image sequence (`rotation` proxy → frame index) and let it
  coast to a stop on a snapped angle.
- The result must land somewhere meaningful (snap to a model, a face, a slide).

## Do not use when

- The object is just decoration: an inert spinning logo is play, not information.
- Content inside the draggable must stay selectable or scrollable.
- A 3D model with free tumble is needed: map the drag to a proxy object and apply it
  to the mesh yourself (gltumble's spin+tilt split is a good model for that).

## Performance

- Transform-only (`rotation`/`x`/`y` via GSAP's CSS plugin, 3D-forced), one tween per
  release; the tracker runs only while tracked. Cheap.
- `bounds` and `snap` are measured on press; call `draggable.applyBounds()` / refresh
  after layout changes.

## Mobile

- Draggable sets `touch-action` itself (l.1777): `none` when both axes (and for
  `rotation`), `pan-y`/`pan-x` when one axis, so a one-axis rail still lets the page
  scroll. A rotation knob blocks page scroll under the finger — keep it small, or give
  it a margin of scrollable space.
- Pointer events cover touch and pen; `allowNativeTouchScrolling` and `minimumMovement`
  tune the dead zone.

## Accessibility

- No keyboard support in `Draggable.js` (no `keydown` handling). The control needs a
  keyboard path we write: focusable element (`tabindex="0"` or a `<button>`),
  `role="slider"` with `aria-valuenow`, arrows tween to the next snap.
- Any value reached by throwing must also be reachable by buttons (prev/next) —
  dragging is a precision gesture many users cannot do.
- Long coasting spins are motion the user started, but keep `maxDuration` short (≤ 1 s).

## Reduced-motion fallback

Neither file checks `prefers-reduced-motion`. Designed fallback: keep direct manipulation
(dragging is user-driven and fine) but set `inertia: false` — release stops where the
finger stops, or snaps instantly to the nearest snap value; prev/next buttons jump
without a tween. Nothing coasts.

## Licence and attribution

GSAP's Standard "no charge" licence (read 2026-12-03): free for commercial sites,
including all former Club plugins (InertiaPlugin is one); prohibited only inside tools
that let users build animations through a visual interface competing with Webflow; do
not remove or alter GSAP's notices; reverse engineering is barred for building such
competing products. The grant is to use, reproduce, display and implement — it names no
right to modify — so: not open source in the OSI sense; use the published `gsap` package
unmodified and never vendor edited copies of its source into our repos. No attribution
line on the page is required.

## Implementation notes for our stack

- Load `gsap`, `Draggable` and `InertiaPlugin` at one exact pinned version from the
  project's import map / CDN (e.g. `gsap@3.15.1`, whichever the project pins) — never
  an unpinned URL; gltumble's dead demo is the cautionary example.
- `gsap.registerPlugin(Draggable, InertiaPlugin)` inside the project's `gsap.context()`;
  `Draggable.create(el, {type: "rotation", inertia: true, snap: v => step(v),
  maxDuration: 1, onDrag/onThrowUpdate: render})`; kill in the context's revert.
- For a Three.js object: drag an invisible DOM proxy (or use `trigger`) and copy
  `draggable.rotation` into `mesh.rotation.y` in `onDrag`/`onThrowUpdate`; GSAP owns the
  value, the render loop only reads it.
- `gsap.matchMedia()` for the reduced-motion branch (`inertia: false`) and for the
  coarse-pointer branch (larger hit area, one-axis rail instead of a knob).
- If the licence ever rules GSAP out, the from-scratch version is small: sample velocity
  over the last ~100 ms of pointer moves, then decay it with a time-based factor
  (`v *= Math.exp(−k·dt)`), not a per-frame multiplier.
