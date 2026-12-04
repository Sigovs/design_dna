---
id: 02-gsap-scroll-clip-path
name: GSAP Scroll & Clip-path Effects
repo: https://github.com/sam-u-p/gsap-effects
commit: 302a2fccc100cc4a008c6d5bc168a122c75f3779   # 2026-06-12
demo: https://sam-u-p.github.io/gsap-effects/
demo_verified: "2026-12-03 renders (index, squeegee-reveal, showcase: HTTP 200, 0 console errors, 0 failed requests). Showcase overflows horizontally: a .grain layer reaches 1577px at 1440 (clipped by body overflow-x:hidden) and the layout viewport widens to 421px on a 390px phone"
stack: "plain HTML/CSS/JS, gsap@3 + ScrollTrigger from jsDelivr (floating major range, not pinned); no build"
licence: "MIT — declared in README only; no LICENSE file, GitHub detects none"
copy_allowed: attribution
complexity: low
evidence_level: working-source
gsap_compatible: "yes — it is GSAP + ScrollTrigger; it would add nothing new to a GSAP project"
tags: [scroll, clip-path, gsap, scrolltrigger, reveal, parallax, type, cursor]
---

# 02 · GSAP Scroll & Clip-path Effects

Seven single-file demos plus a `showcase.html` that composes six of them on one page,
by Samuele Pegoraro ("extracted from shipped client sites, anonymized"). Only one of
the seven actually uses clip-path; the collection is broader than the catalogue name.

## How it works

| demo file | mechanism (as read) |
|---|---|
| `demos/squeegee-reveal.html` | **The clip-path one.** `gsap.set(img, {clipPath:'inset(0 100% 0 0)'})`, then a one-shot timeline (`scrollTrigger: {start:'top 78%', once:true}`, 1.05 s `power2.inOut`) tweens `clipPath` to `inset(0 0% 0 0)` while a 6px accent bar (`.squeegee-bar`, `aria-hidden`) translates across in sync, then fades. Not scrubbed. |
| `demos/bigtype-fill.html` | Outline type (`-webkit-text-stroke`) with a solid `linear-gradient` clipped to text (`background-clip:text`); `background-size` scrubbed `0%→100%` (`scrub: 0.4`). |
| `demos/layered-parallax.html` | Images pre-scaled `1.18` once, then only `y` scrubbed (`scrub: 0.5`) by a different distance per column (10/18/28/40px). |
| `demos/tracking-scrub.html` | Tweens a plain object `{ls}` and writes `letter-spacing` in `onUpdate` (em units). |
| `demos/cmyk-composition.html` | Sticky 100vh stage inside a 320vh section; four `mix-blend-mode:multiply` copies of one image with CSS filters fly in on a scrubbed timeline, then the real image fades in. |
| `demos/cursor-dot.html`, `magnetic-button.html` | `gsap.quickTo` follower; elastic snap-back. Gated on `(hover: hover) and (pointer: fine)`. |

Every demo reads `matchMedia('(prefers-reduced-motion: reduce)')` once at load and
returns early to a static state. `docs/performance.md` is a short, sound write-up
(CSS initial state = animation frame 0; hide only after GSAP is confirmed; scrub
0.4–0.5; pre-scale before translate).

## Use when

- Squeegee: a gallery of still photographs entering for the first time — a printed,
  "pulled" reveal with a hairline in the brand colour. Works best with a few large
  images, not a grid of thumbnails.
- Bigtype fill: one display word per page used as scenery (chapter title), where the
  fill tracks reading progress through that chapter.
- Layered parallax: an image strip with real depth differences between columns.

## Do not use when

- Every image on the page: the squeegee is a signature, and repeated eight times it
  becomes the default reveal (fade/slide noise with a bar on it).
- Bigtype fill on text that must be read: the unfilled state is a 1px stroke at 45%
  alpha — fails contrast until scrolled.
- Tracking scrub on body copy or on anything that must not reflow; letter-spacing is
  a layout property and re-lays the line every frame.

## Performance

- GSAP writes `clip-path` inline on every tick; it is not a transform/opacity
  property, so each frame repaints the clipped element. Fine for a handful of
  images, not for dozens at once. The squeegee runs once per element (`once: true`), so its cost ends.
- `background-size` on clipped text and `letter-spacing` repaint/re-layout every
  scrubbed frame; keep them to one element in view.
- No render loop of its own; ScrollTrigger's ticker idles when nothing scrubs.
- No `gsap.context()` or teardown anywhere (single static pages, so harmless there;
  a defect in any routed build).
- Showcase overflow measured (see front matter); the single demos do not overflow.

## Mobile

- Scroll demos work with touch scroll; cursor and magnetic effects are correctly
  disabled without a fine pointer.
- `showcase.html` widens the mobile layout viewport (421px at a 390px device) — real
  horizontal overflow on phones.

## Accessibility

- Squeegee images keep `alt`; the bar is `aria-hidden`. Content is never hidden if
  GSAP fails, because the clip is applied by `gsap.set` only after GSAP loads.
- CMYK plates are `alt=""`/`aria-hidden`, the final image carries the alt — correct.
- The caption steps in the CMYK demo are set by `.add(() => stepOn(i))` callbacks
  that run on reverse too with the same index, so on scroll-back the captions do not
  step down cleanly (read from the code, not tested in the browser).

## Reduced-motion fallback

Handled at source: each `init*` returns early (images fully visible, bigtype filled
`100% 100%`, CMYK shows the final image). It is read once at load, not on change.
Our version: same end states, plus a `matchMedia` listener or `gsap.matchMedia()` so
toggling the OS setting takes effect without reload.

## Licence and attribution

README: "MIT. Use them, ship them, no attribution needed." There is no LICENSE file,
so the grant exists only as that sentence. We may reuse the snippets; keep a one-line
source comment (repo + commit) as our provenance record even though the author waives
attribution. The demo images are picsum.photos placeholders.

## Implementation notes for our stack

- Pin GSAP exactly. Upstream's `gsap@3` resolves to whatever 3.x is latest on the day;
  use a full version (e.g. `gsap@3.14.2/dist/gsap.min.js` and the same version of
  `ScrollTrigger.min.js`, or the project's own pin), never a range or `@latest`.
- Wrap each effect in `gsap.context(() => …, scopeEl)` with scoped selectors and
  `gsap.matchMedia()` for the reduced-motion and pointer branches; drop the
  module-level `PRM` constant.
- Before reaching for the squeegee, check the lower rungs: a one-shot clip reveal can
  also be a CSS `@keyframes` on `clip-path` started by an `IntersectionObserver`
  class, or `animation-timeline: view()` in Chromium. Use GSAP when the bar and the
  clip must stay locked in one timeline.
- Keep the visible-by-default CSS: the image is unclipped in the stylesheet, the
  clip is set in JS, so a failed script leaves a normal page.
