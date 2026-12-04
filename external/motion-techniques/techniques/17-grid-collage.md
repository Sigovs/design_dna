---
id: 17-grid-collage
name: Grid Collage (scroll-scrubbed layout switches between grid, collage, stack and pattern)
repo: https://github.com/codrops/ScrollBasedLayoutAnimations
commit: 729029a0f2c31e7c39e15d5c6433a0f4f2bac498   # 2026-10-31
demo: https://tympanus.net/Development/ScrollBasedLayoutAnimations/
demo_verified: "2026-12-03 live demo not reachable by the automated browser: HTTP 403, Cloudflare bot check, not bypassed. Verified instead from the cloned commit served as static files (no build, libraries vendored in js/): index.html and index2.html both HTTP 200, 0 console errors, 0 failed requests at 1440x900 and 390x844 (touch); 9 and 10 pinned galleries; scrollWidth never exceeded the viewport while scrolling the whole page (no horizontal overflow); screenshots mid-scroll show items travelling between layouts (e.g. a wide contact band folding into the golden-angle 'sunflower'). With reducedMotion emulated: no pins, every gallery shows its end layout (9/9, 10/10), native scroll. Page length is extreme: 46 205 px at 1440 for nine galleries (16 505 px with reduced motion)"
stack: "vanilla HTML/CSS/ES modules, no build; vendored gsap 3.15.0 + Flip 3.15.0 + ScrollTrigger 3.15.0, lenis 1.3.27 (UMD)"
licence: "MIT — LICENSE © 2009-2022 Codrops"
copy_allowed: attribution
complexity: medium
evidence_level: working-source
gsap_compatible: "native — GSAP Flip + ScrollTrigger, one Flip.to per gallery scrubbed by a pinned trigger; Lenis on gsap.ticker; built inside gsap.context and gsap.matchMedia"
tags: [grid, collage, layout, flip, gsap, scrolltrigger, pin, scrub, gallery, stack, bento, mosaic]
runners_up:
  - https://github.com/codrops/GridToSlider
  - https://github.com/codrops/ImageStackGrid
---

# 17 · Grid Collage (On-Scroll Image Layout Animations)

Codrops (repo created 2023-07, later extended with a second page of ten layouts, `index2.html`; the page credits "Codrops" as author): every gallery
is **two CSS layouts of the same images** — a grid, a scattered collage, a stack, a bento,
a contact sheet, a pile, a salon wall, a sunflower — and scroll scrubs GSAP Flip between
them while the gallery is pinned. Picked because the collage → order (and order →
collage) move *is* the content here, it is MIT, it needs no build, its `AGENTS.md` maps
every layout, and it is the only candidate that handles resize, reduced motion and
teardown properly. Inspired, per its README, by a Framer University demo based on VRTL
WORLD.

Runners-up: `codrops/GridToSlider` (MIT, 2023: a click turns the grid into a slideshow with
`Flip.getState` / `Flip.from`; not scroll-driven) and `codrops/ImageStackGrid` (MIT, 2020:
a one-shot intro where a pile of images deals out into a grid; Parcel build).

## How it works

Files: `js/index.js` (305 lines), `css/base.css` (both layouts of every gallery),
`AGENTS.md` (the author's map — read it first).

1. **Design both layouts in CSS.** Start: `.gallery--<name>`. End: the same gallery with
   `.gallery--switch`. Layouts can be grid areas, absolute positions, or computed per
   item from inline custom properties (`--i`, `--n`, `--x`, `--r`, `--light`); the
   sunflower places card *i* at `i·137.508°` and radius `√i` with CSS `cos()`/`sin()`/`sqrt()`.
2. **Record the end, play from the start.** `triggerFlipOnScroll` adds `.gallery--switch`,
   `Flip.getState([items, caption], { props: 'filter, opacity' })`, removes the class, then
   `Flip.to(state, { scrollTrigger: { trigger: gallery, start: 'center center',
   end: '+=300%', pin: gallery.parentNode, scrub: true }, ease: 'none', stagger })`.
   Per-gallery overrides: `absolute`, `scale: false` (animate width/height instead of
   scale), longer ranges (`+=400%` … `+=900%`), stagger 0.006–0.08, `props` extended with
   `borderRadius` or `backgroundSize, backgroundPosition` (the slit-scan "slices").
3. **3D exceptions.** Flip records 2D only, so the carousel gets its own function
   (`triggerUnrollOnScroll`) that places cards on a ring whose bend goes from closed to
   flat, then hands over to a Flip switch in the same timeline.
4. **Resize.** Flip measures in pixels, so on a real width change (height ignored on
   touch, where the toolbar moves) the whole `gsap.context` is reverted, inline styles
   restored, and rebuilt; `ScrollTrigger.refresh()`.
5. **Start-up.** Waits for every background image to decode and for `document.fonts.ready`
   before measuring; Lenis is driven from `gsap.ticker` with `lagSmoothing(0)`.

## Use when

- A collection is the argument and its *arrangement* carries meaning: a contact sheet
  that resolves into one hero frame, scattered press clippings that order themselves into
  a timeline, a model range that regroups by type. The motion shows the relation between
  the two states.
- One gallery per page, at a chapter break, with a caption that becomes readable in the
  end layout.

## Do not use when

- More than one or two per page. The demo pins nine galleries for 300–900 % of a viewport
  each — 46 205 px of page at 1440. That is a showcase, not a reading page; a visitor
  looking for a fact scrolls through screens of travel.
- The images must be inspected individually while moving (inventory, products with
  prices): the in-between frames are a blur of crossing tiles.
- The two layouts don't mean different things — then it is decoration on the scroll bar.
- The content is a live, filterable grid: use a click-driven Flip (GridToSlider-style)
  so the user decides when the layout changes.

## Performance

- Flip with `scale: true` animates transforms only (cheap). Galleries with `scale: false`
  animate `width`/`height` (layout every scrubbed frame), and some layouts also tween
  `filter`, `borderRadius` or `backgroundSize/Position` (paint). Fine for 6–16 items,
  watch it for the 80- and 90-item galleries on low-end phones.
- Images are CSS backgrounds decoded before init; full-res webp. No render loop besides
  Lenis/ScrollTrigger on the GSAP ticker.
- Proper teardown: everything lives in `gsap.context`, reverted on resize and on a
  reduced-motion change.

## Mobile

- Verified at 390 (touch emulation): galleries pin and switch, no horizontal overflow.
  Many layouts have phone variants in CSS (e.g. the carousel unrolls into a column, the
  grid10 drops to 2 columns, captions move below).
- Pinning plus Lenis smooth wheel; touch scroll stays native (Lenis default). Very long
  pinned stretches are tiring on a phone — shorten `end` there via `gsap.matchMedia()`.

## Accessibility

- Images are `background-image` on divs: no text alternative. Use `<img alt>` (or
  `role="img"` + label) in our version when the pictures are content.
- Visible by default: the HTML/CSS start layout renders without JS; the end layout is
  only a class. Captions are real text and readable in the end layout.
- Large crossing motion over several screens is a vestibular load; the reduced-motion
  branch removes it entirely.
- The question-mark layout keeps its "?" for screen readers only (`.caption__mark`) —
  a good pattern for shapes that spell something.

## Reduced-motion fallback

Handled at source, live: `gsap.matchMedia()` sets up Lenis and every Flip only under
`(prefers-reduced-motion: no-preference)`; under `reduce` every gallery gets
`.gallery--switch` and stays still, no pins, native scroll (verified, and the page
shrinks from 46 205 to 16 505 px). Toggling the OS setting reverts and rebuilds without a
reload. The designed still is the end layout, which is where captions read.

## Licence and attribution

MIT, `LICENSE` © 2009-2022 Codrops: code may be copied and adapted with the copyright and
permission notice kept (file header or a `THIRD_PARTY` note). The images are Midjourney /
Nano Banana generations and one Unsplash photo, recoloured; the font is Adobe Fonts'
Tenon — none of it is reusable. GSAP files inside are under GSAP's own Standard licence
(entry 07), Lenis under its own MIT.

## Implementation notes for our stack

- Copy the mechanism, not the vendored libraries: use the project's pinned `gsap` +
  `Flip` + `ScrollTrigger`; Lenis only if the project already runs it.
- Keep the author's discipline: both states as CSS classes on one container,
  `Flip.getState` with the switch class on, then off, then `Flip.to` scrubbed; restore
  inline styles before every rebuild; rebuild on width change only on touch.
- Budget the scroll: `end: '+=150%'`–`'+=250%'` for one gallery is usually enough; on
  phones shorter. Add `snap` only if the end layout is a resting state worth landing on.
- One gallery per page by default; the end layout must be the composition the page needs
  if the motion never ran (that is also the reduced-motion still).
- Swap background divs for `<img>` with `object-fit` and explicit `object-position`, so
  focal points survive both layouts; keep `props: 'filter, opacity'` only when the change
  in tone carries meaning (e.g. dimming the unchosen items).
