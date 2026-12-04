---
id: 20-walkthrough-zoom
name: Walkthrough Zoom (scroll carries the camera through layered images)
repo: https://github.com/joffreysp/telescope-zoom
commit: 8a0e22d16bae84271a646e45e1a5e29a5f9c1328   # 2025-10-29
demo: https://tympanus.net/Tutorials/TelescopeZoom/
demo_verified: "2026-12-03 live demo not reachable by the automated browser: HTTP 403, Cloudflare bot check, not bypassed. Rendered as a local POC instead: the cloned files served statically, with the Vite-only parts substituted at request time (bare imports → gsap 3.13.0 index/ScrollTrigger/ScrollSmoother and imagesloaded 5.0.0 from jsDelivr with full versions, the CSS import → a <link>, public/ assets served at /) — the effect code itself unchanged. At 1440x900 and 390x844 (touch): HTTP 200, 0 console errors, 0 failed requests, no horizontal overflow; the section's --progress read 0 / 0.125 / 0.5 / 0.875 / 1 at 0 / 25 / 50 / 75 / 100 % of the scroll; screenshots: ten thumbnails scattered around the line 'for the planet' → thumbnails gone past the camera, the line split open around a growing framed image → the image full-bleed. With reducedMotion emulated: identical (no handling). Zoomquilt (https://zoomquilt.org/, the classic infinite zoom artwork) opened for reference: HTTP 200, a continuously zooming canvas, 0 console errors"
stack: "Vite + gsap ^3.13 (ScrollTrigger, ScrollSmoother) + imagesloaded; CSS nesting, CSS mask-image, a CSS custom property --progress written from ScrollTrigger onUpdate"
licence: "none — study only (no LICENSE file; GitHub detects none)"
copy_allowed: no
complexity: medium
evidence_level: unlicensed-reference
gsap_compatible: "native — one pinned, scrubbed GSAP timeline; ScrollSmoother is optional and should be dropped unless the project already uses it"
tags: [zoom, walkthrough, scroll, depth, perspective, translatez, scrolltrigger, pin, scrub, layers, telescope, infinite-zoom]
runners_up:
  - https://github.com/codrops/LoopScrolling
  - https://github.com/olivierlarose/zoom-parallax
---

# 20 · Walkthrough Zoom (Telescope Zoom)

Scroll moves the viewer *into* the page: small photographs scattered around a headline
rush toward the camera and pass it, the headline splits apart, and a picture that starts
as a point grows through several soft-edged, blurred rings of itself until it fills the
screen — a telescope focusing. Joffrey Spitzer, Codrops tutorial 29 Oct 2025 ("Telescope Zoom"), from
an original idea the README credits to Louis Paquet, Adrien Vanderpotte, Kim Levan
and KOKI-KIKO. Picked because it is the closest published *walk-through* zoom (passing
layers, not just scaling one image), its whole mechanism is one timeline in an 86-line `main.js`, and it
is current GSAP. **It has no licence: study only, reimplement from the description.**

A true *infinite* zoom — every frame contains the next, forever (Zoomquilt) — has
no openly licensed web implementation we could find; Zoomquilt itself is an artwork, not a
library. Runners-up: `codrops/LoopScrolling` (MIT, 2023, after Bureau DAM: an infinitely
looping scroll — Lenis `infinite: true`, cloned first item — where the item
scales up from 0 as it enters and down to 0 as it leaves; a looping scale, not a
walk-through; live demo 403, not rendered) and `olivierlarose/zoom-parallax` (no licence,
Next.js + Framer Motion: seven images, each scaled from 1 to 4–9× by the section's scroll progress
(`useScroll` + `useTransform`); read only, not rendered).

## How it works

Files: `src/main.js` (the timeline), `src/style.css` (the layers), `index.html`.

1. **Stage.** One `.section` of 100vh, pinned by ScrollTrigger from `top top` to
   `bottom top` — the whole sequence takes one viewport of scroll — with `scrub: true`.
2. **Thumbnails pass the camera.** `.section__images` has `perspective: 100vh`; ten `<img>`
   (10vw wide, 20vw at ≤768 px) sit absolutely around the edges. The timeline tweens
   their `z` to `100vh` (staggered `amount: 0.2, from: 'center'`, `power1.inOut`), so
   they grow and fly past the viewer's eye plane.
3. **The image grows from a point.** `onUpdate` writes
   `--progress = parseEase('power1.inOut')(self.progress)` on the section;
   `.section__media { transform: scale(var(--progress)) }` grows the image box from 0 to
   full screen, and the headline halves translate apart by
   `calc(var(--progress) * (±66vw ∓ 100%))`.
4. **Telescope rings.** Inside the box, six copies of the same photo at scales 1, .85,
   .6, .45, .3, .15, each with a soft `mask-image` (mask.png) and `blur(2px)`; from 0.6 in
   the timeline they scale to 1 and un-blur (staggered `from: 'end'`) — the nested rings
   converge into one sharp picture.
5. **Scroll.** `ScrollSmoother` (`smooth: 1.5`, `effects: true`, `normalizeScroll: true`)
   wraps the page; images are awaited with imagesLoaded before `init()`.

## Use when

- A chapter transition that is literally "going in": from an overview to one subject
  (the building → the workshop; a range → one model; the world → the place), where
  the destination image is the next chapter's opening frame.
- Once per page, as the bridge into the most important section.

## Do not use when

- The scattered thumbnails are content the visitor needs (they are on screen for a
  fraction of the scroll and leave by flying at the camera).
- As a page intro that blocks the content behind a pinned sequence on every visit.
- The destination image has no subject that holds at full bleed on both a 16:9 and a
  9:19.5 screen — the effect ends on a full-screen crop.
- Several times on a page: depth-through is a one-time event.

## Performance

- Cost is in the destination layers: six full-viewport copies of one image, each with a
  CSS mask and `filter: blur()`, scaled every scrubbed frame — paint-heavy, not
  compositor-only. In our version: two or three rings, blur pre-baked into the image
  (or a cheap opacity crossfade), masks only where the soft edge is the point.
- `--progress` on the section forces a style recalc of its subtree per frame; acceptable
  for one section, better as direct `scale` tweens on the two elements that need it.
- Thumbnails tween `z` only (transform) — cheap. Use `loading="eager"` + `decode()` for
  them and the destination, all before the pin starts.
- `normalizeScroll: true` intercepts touch scrolling on the whole page — a site-wide side
  effect for one section; leave it out.

## Mobile

- Verified at 390: renders, no horizontal overflow; CSS has a ≤768 px branch (bigger
  thumbnails, repositioned, headline at 9vw with the halves pushed to the edges).
- One viewport of scroll for the whole sequence is fast on a phone flick; give phones a
  longer `end` (e.g. `+=150%`) via `gsap.matchMedia()` and test with a real thumb.
- Author the destination crop for portrait separately (`object-position` per
  breakpoint, or a portrait source with `<picture>`).

## Accessibility

- Every image is `alt="Image"` in the demo — meaningless. Decorative thumbnails `alt=""`;
  the destination image gets a real description once, the six ring copies `alt=""` and
  `aria-hidden="true"`.
- The headline is real text and readable at the start; at the end it has been pushed off
  the edges — make sure the words reappear (or are repeated) in the next section.
- Rapid approaching objects + a large zoom are a classic vestibular trigger; reduced
  motion must remove both.

## Reduced-motion fallback

Not handled at source (verified). Designed fallback: no pin, no zoom — the headline with
two or three of the photographs as a static composition, followed directly by the
destination image as the next section's full-bleed opening frame (the end state), with a
plain crossfade at most.

## Licence and attribution

No licence file and none detected by GitHub: all rights reserved by default. Read for the
mechanism; copy no code, CSS or mask asset. The photographs are from Pexels per the README
(free licence, but take our own). The concept is credited in the README to its original authors (above).
Runner-up `codrops/LoopScrolling` is MIT © Codrops; `olivierlarose/zoom-parallax` has no
licence.

## Implementation notes for our stack

- Rebuild from the description in the project's pinned `gsap` + `ScrollTrigger` inside
  `gsap.context()`; no ScrollSmoother, no `normalizeScroll`, no Lenis unless the project
  already has it.
- One timeline, `pin: true`, `scrub: 0.5`–`1`, `end: '+=150%'` desktop / longer on phones;
  thumbnails `z` (with `transformPerspective` or a parent `perspective`), destination
  `scale` 0 → 1 with its own ease; drop the CSS-variable bridge.
- Destination = the next chapter's first frame: when the pin releases, the full-bleed
  image is already the top of the following section, so there is no jump.
- Choose thumbnails that are details of the destination (paint, stitching, a badge) so
  passing them reads as arriving, not as a random gallery.
- `gsap.matchMedia()`: `(prefers-reduced-motion: reduce)` → static composition, no
  ScrollTrigger; `(max-width: 768px)` → fewer thumbnails, longer range, portrait crop.
