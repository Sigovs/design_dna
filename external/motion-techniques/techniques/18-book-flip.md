---
id: 18-book-flip
name: Book Flip (page turn with a curled, shadowed page)
repo: https://github.com/Nodlik/StPageFlip
commit: ab30ecc1d9f6d98de1a99b8e296469382f41c120   # 2021-04-18, default branch, package.json 2.0.7
demo: https://nodlik.github.io/StPageFlip/
demo_verified: "2026-12-03 works: HTTP 200, 0 console errors, 0 failed requests at 1440x900 and 390x844 (touch). Desktop: dragging the bottom-right corner turned the hard cover in 3D, releasing it opened the spread (pages 1-2, soft pages with gradient shadows). Phone: the book switches to single-page portrait mode (360x480 box), a tap on the corner advanced it to '2 of 10'. No horizontal overflow. With reducedMotion emulated the flip animates exactly as before (no handling at source). No keyboard control in the library (no key handlers in src/); the demo page's Previous/Next buttons are its own"
stack: "TypeScript library, no runtime dependencies; HTML mode (pages are real DOM: CSS clip-path polygons + 2D/3D transforms + gradient shadows) or Canvas mode (images on a 2D canvas); published on npm as 'page-flip' (2.0.7 in the repo's package.json); repo needs a Rollup build"
licence: "MIT — LICENSE © 2020 Nodlik"
copy_allowed: attribution
complexity: medium
evidence_level: live-demo
gsap_compatible: "no — it owns its own requestAnimationFrame loop and pointer handling; coexists with GSAP on the page (e.g. a ScrollTrigger calling flipNext()) but GSAP cannot drive its frames"
tags: [book, page-flip, page-turn, flipbook, magazine, clip-path, curl, drag, swipe, catalogue]
runners_up:
  - https://github.com/oguzhanT/turngl
  - https://github.com/bramus/hic-pageflip
---

# 18 · Book Flip (StPageFlip)

A spread of two pages; grab a corner (or click, or swipe) and the page folds over along a
line that follows the pointer, with a shadow on both sides of the fold, and lands on the
next spread. Soft pages fold, hard pages (covers) rotate rigidly in 3D. Picked because it
is MIT, dependency-free, has an HTML mode where every page is real, selectable DOM, a
working hosted demo, portrait/landscape switching for phones, and 900+ stars of use. Its
weak points (perpetual render loop, no keyboard, no reduced motion) are fixable around it
and listed below.

Runners-up: `oguzhanT/turngl` (MIT, 2026: Three.js + PDF.js, a real curled mesh page with
drag and mouse-look camera tilt; live demo HTTP 200, renders 15 canvases, 0 errors — heavy
and PDF-centred) and `bramus/hic-pageflip` (MIT, 2026: a custom element that deforms live
DOM pages through HTML-in-Canvas in 2D canvas or WebGL; **experimental API behind
`chrome://flags/#canvas-draw-element`** — its demo answered 200 with 0 errors but drew a
black page in our headless Chromium, which lacks the flag). Not taken: Codrops BookBlock /
PageFlipLayout (jQuery-era, no LICENSE in the repos), turn.js (not opened this session).

## How it works

Files: `src/Flip/FlipCalculation.ts`, `src/Flip/Flip.ts`, `src/Render/HTMLRender.ts`,
`src/Page/HTMLPage.ts`, `src/UI/UI.ts`, `src/Settings.ts`.

1. **Geometry from the pointer.** `FlipCalculation.calc(localPos)` turns the drag point
   into the flipping page's rotation angle and corner position, then intersects the page
   with the book's top, side and bottom borders. `getFlippingClipArea()` returns the
   polygon of the part of the page that has turned; the page underneath gets the
   complementary polygon.
2. **Draw in HTML.** Soft pages: `clip-path: polygon(...)` + `transform:
   translate3d(...) rotate(...)` per frame, plus outer/inner shadow divs with
   `linear-gradient`s clipped to the same polygon. Hard pages: `transform-origin` at the
   spine and `rotateY(angle)`. Canvas mode draws the same geometry with images.
3. **Animate.** A release, click or `flipNext()` builds a straight line of points from
   the current corner to the destination (`Helper.GetCordsFromTwoPoint`); each point is a
   frame; duration = `flippingTime` (1000 ms default) scaled by path length — linear, no
   easing.
4. **Loop.** `Render.start()` runs `requestAnimationFrame` forever; every frame
   `drawFrame()` rewrites the left/right pages' `style.cssText` even when nothing moves.
5. **Input.** Mouse and touch on the book; swipe detection (30 px within 250 ms);
   `mobileScrollSupport` lets vertical touch scroll the page; `showPageCorners` folds a
   corner on hover; `usePortrait` switches to one page when the container is narrow.

## Use when

- The content *is* a printed object: a brochure, a lookbook, a restoration logbook, a
  service history, a menu, an annual report — where turning pages tells the visitor
  "this is a document with a sequence" and each spread is designed.
- A short, deliberate sequence (6–20 pages) the visitor chooses to step through.

## Do not use when

- As a metaphor for ordinary web content (a blog, a product list): reading web text in a
  fake book with drag-to-turn is slower and less accessible than scrolling.
- Scroll-driven: the library is pointer/click driven; scrubbing page turns from scroll
  takes over the visitor's scroll with no reading benefit.
- The pages must be indexed, searched or deep-linked individually without extra work.
- Dense small text on phones — the single-page portrait mode at 360 px makes spreads
  unreadable unless they were designed for it.

## Performance

- The perpetual rAF loop rewrites inline styles on every frame even while idle — style
  recalculation forever. In our wrapper, stop the loop when the state is `read` and
  restart on input (or fork at the render layer, with the MIT notice kept).
- During a flip: `clip-path` polygons and gradients repaint every frame (not
  compositor-only); fine for one book of modest page size.
- Images inside pages should be sized for the page, decoded before init.

## Mobile

- Verified at 390: portrait mode, one page at a time, tap/swipe turns; no overflow.
- Design spreads separately for portrait: a two-page spread becomes two sequential pages,
  so a layout that spans the gutter breaks.
- `mobileScrollSupport: true` keeps vertical page scroll working over the book; test it
  inside a pinned or smooth-scrolled section before shipping.

## Accessibility

- HTML mode keeps real text and links in each page (good); Canvas mode does not (images
  only — use it only with a text alternative).
- No keyboard support at source and no focus management: add our own Previous/Next
  `<button>`s calling `flipPrev()` / `flipNext()`, arrow keys when the book has focus,
  an `aria-live="polite"` "Page 3 of 10" status, and `inert`/`aria-hidden` on pages not
  currently visible.
- Pages hidden under the stack are still in the DOM; without `inert` a screen reader or
  Tab will reach links on pages the user cannot see.

## Reduced-motion fallback

Not handled at source (verified: identical animation with reduce emulated). Designed
fallback: no book at all — the pages as a normal vertical sequence of spreads (or a
horizontal scroll-snap rail of spreads) with the same Previous/Next and page count;
alternatively keep the book but set `flippingTime` to ~0 and turn with a 150 ms
crossfade.

## Licence and attribution

MIT, `LICENSE` © 2020 Nodlik: copy and adapt with the copyright and permission notice
kept. The demo's photographs and wood texture are not ours to reuse. turngl and
hic-pageflip are MIT as well (each with its own LICENSE); turngl bundles PDF.js usage
(Apache-2.0, loaded separately).

## Implementation notes for our stack

- Use the published `page-flip` package at an exact version (2.0.7 is the version in the repo's package.json; check the registry) rather than the repo
  (which needs a build); pin it in the project, never a floating tag or a CDN latest.
- HTML mode only, pages as semantic sections with real headings; images with `alt` and
  explicit `object-position`.
- Wrap it in a small controller: create on intersection, destroy on leave
  (`pageFlip.destroy()`), our own buttons + keyboard + live region, and `inert` on
  hidden pages updated on the `flip` event.
- GSAP's role, if any, is around the book (the intro of the closed book, the camera-like
  framing on scroll), never inside the page turn; do not tween the elements the library
  writes inline styles to.
- Check the gutter: give the spine a designed shadow in CSS so the static spread already
  reads as a book (that is also the reduced-motion still if the book is kept).
- If the brief needs a physically curled page with lighting (a hero object, one page
  turn), that is a WebGL job (turngl's approach) with a static spread as its fallback.
