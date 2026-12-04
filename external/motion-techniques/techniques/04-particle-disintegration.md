---
id: 04-particle-disintegration
name: Particle Disintegration
repo: https://github.com/ZachSaucier/Disintegrate
commit: a61a2d1ac30c6fa71eb234640362e19bfa0c3218   # master, 2025-02-22 (README-only change); demos on gh-pages @ 83731e5, 2020-04-19
demo: https://zachsaucier.github.io/Disintegrate/disintegrate-self-contained.html
demo_verified: "2026-12-03 renders (index + self-contained demo: HTTP 200, 0 console errors). Clicking a panel breaks the button into particles (painted particle pixels sampled 210 → 590 → 315 over ~650 ms). The page creates six 1448x2960 canvases (full document size) and its document is 1448px wide at a 1440 viewport (8px overflow)"
stack: "vanilla ES2015 UMD (disintegrate.js, 772 lines) + html2canvas 1.0.0-alpha.12 (package-lock + the copy vendored on gh-pages); npm package disintegrate 1.0.1 latest, repo package.json says 1.0.2"
licence: MIT
copy_allowed: attribution
complexity: medium
evidence_level: working-source
gsap_compatible: "only loosely — it starts its own permanent rAF loop and reacts to the element's position, so any mover (CSS, GSAP) can drive it, but it is a second render loop that never stops"
tags: [particles, canvas, dom, html2canvas, destruction, transition]
---

# 04 · Particle Disintegration (Disintegrate)

Zach Saucier's 2018 library (CSS-Tricks article "Adding particle effects to DOM
elements with canvas"): rasterise a DOM element, then emit coloured canvas particles
from it as it leaves its container. 337 stars, effectively unmaintained since 2020
(the 2025 commit only edits the README).

## How it works

All in `disintegrate.js`:

1. `init()` finds `[data-dis-type]` elements; `getScreenshot()` calls
   `html2canvas(el, {scale: 1, useCORS: true})` to get a bitmap of each element, and
   creates **one `<canvas>` per element sized to the whole document**
   (`documentElement.scrollWidth × scrollHeight`), absolutely positioned at z 1001,
   `pointer-events: none`.
2. `disUpdate()` is a `requestAnimationFrame` loop started once and **never
   cancelled**. Each frame, for every element: `checkOutOfBounds()` compares the
   element's rect with its container's; the strip that has just moved outside is read
   with `getImageData` and every Nth pixel (`data-dis-reduction-factor`, default 35)
   becomes a particle with that pixel's colour. So the element "dissolves" exactly at
   the container edge while some other animation (CSS keyframes in the demos) moves it.
3. `animateParticles()` `clearRect`s the full-document canvas and calls each particle's
   `draw(ctx, percent)`. Built-ins: `Particle` (rising sine drift, shrinking square,
   fading; time-based, 1000 ms) and `ExplodingParticle` (circles, decremented per
   *frame*, so its speed depends on the display's refresh rate).
4. Modes: `contained` / `self-contained` (edge-driven, above) and `simultaneous`
   (all pixels at once via `createSimultaneousParticles`). Custom particle types via
   `addParticleType`. Events: `disesLoaded`, `particlesReady`, `disComplete`, …
5. `createParticle` calls `getComputedStyle(el).borderRadius` once **per particle**
   to cull corners (only `npx` radii supported).

## Use when

- A small, one-off destructive action whose meaning *is* destruction: delete,
  dismiss, "sold" stamp leaving a card, an item removed from a comparison. The effect
  explains what happened.
- Elements of solid, simple appearance (buttons, chips, small cards) — html2canvas
  renders those reliably.

## Do not use when

- As an entrance, a page transition or a scroll effect: it is a destruction verb.
- On photography or large hero areas: particle count scales with area, and the
  pixel-sampled squares read as low-resolution (visible in the demo still).
- On elements with transforms, `clip-path`, filters, web fonts not yet loaded, or
  cross-origin images without CORS — html2canvas limitations the README itself lists.
- On long pages: each element costs a canvas of the full document size
  (1448×2960 ×6 on the demo ≈ 100 MB of backing store at 1×; worse at DPR 2 if
  someone "fixes" sharpness).

## Performance

- **Permanent rAF loop** after init, even when nothing animates: `disUpdate()`
  re-queues itself unconditionally (read from the code). Each tick does a rect
  comparison per element and a full-document `clearRect` per canvas.
- `getImageData` on every frame an element is leaving; `getComputedStyle` per particle.
- Rasterisation by html2canvas is slow (tens–hundreds of ms per element) and happens
  at init, so the bitmap is stale if the element's content changes later.
- Canvases are not resized on content growth, only on window `resize` (debounced).

## Mobile

- No input of its own; whatever triggers the move (tap) works. Full-document canvases
  on a long mobile page risk exceeding the browser's max canvas area, at which point
  they fail silently (not tested on a device).

## Accessibility

- The library only paints; the element itself still has to be removed or hidden
  correctly (focus moved, `aria-live` confirmation for a deletion). The demos leave
  that to the page and do not do it.
- Particles are decorative and `pointer-events: none`, which is right. Flicker-free,
  but a burst of many small moving shapes is a vestibular trigger in large areas.

## Reduced-motion fallback

Not handled: no `prefers-reduced-motion` anywhere. Designed fallback: no rasterise, no
canvas — the element fades/collapses out in ≤150 ms (opacity, then height if the list
reflows), focus goes to the next logical target, and a polite live region confirms
the action. The meaning (it is gone) survives; the spectacle does not.

## Licence and attribution

MIT, © 2018 Zach Saucier (`license`). Copying is allowed with the notice retained.
html2canvas is MIT (Niklas von Hertzen).

## Implementation notes for our stack

- Do not ship the library as is (permanent loop, full-document canvases, pre-1.0
  html2canvas). Reimplement the idea, which is small:
  1. Rasterise only what you need. For an element we control, draw it ourselves (it is
     usually a rect + text) or use a pre-rendered image; reach for html2canvas only if
     unavoidable, pinned exactly (e.g. `html2canvas@1.4.1` — check what is current
     and pin it), never a range.
  2. One canvas **the size of the element's rect plus a margin**, `position: fixed`
     over it for the duration, DPR-aware.
  3. Sample every Nth pixel once with `getImageData`, then animate particles with
     time-based (`dt`) motion.
  4. Stop the loop and remove the canvas on completion.
- With GSAP: let a GSAP timeline own the whole verb — tween the element's
  `clipPath: inset(0 0 0 X%)` (the "edge" the particles leave from) and drive particle
  emission from the same timeline's `onUpdate`, so one time source orders the element,
  the particles and the DOM removal. That removes the second loop.
