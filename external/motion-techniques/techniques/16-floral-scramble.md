---
id: 16-floral-scramble
name: Floral Scramble (approximation: text scramble through a floral glyph set)
repo: https://github.com/greensock/GSAP
commit: 5e6c35ff8eedea12d4f229129def635277d8b0f2   # 2026-11-04, src/ScrambleTextPlugin.js 3.15.1
demo: https://gsap.com/docs/v3/Plugins/ScrambleTextPlugin/
demo_verified: "2026-12-03 the docs page answers HTTP 200 with 0 console errors, but it shows ScrambleText with letter sets only: no published floral scramble exists anywhere we searched. The floral version was proven as a local POC (our own 20-line page in the scratchpad, gsap + ScrambleTextPlugin 3.15.0 pinned from jsDelivr, chars '✿❀❁✾✽❃❋'): at 1440 and 390 the heading read all flowers at +150 ms, 'Sp' + flowers at +450 ms, 'Spring collec' + flowers at +900 ms and the final text by +2.5 s; 0 console errors, no horizontal overflow; with reducedMotion emulated it never scrambled. Measured: the floral line is 1249px wide while scrambling against 643px final at 1440 (375 vs 209 at 390) — the glyphs are much wider than the letters. Runner-up codrops/TypeShuffleAnimation was rendered from its committed dist/ (its tympanus.net demo answered 403, Cloudflare bot check)"
stack: "gsap 3.15.x core + ScrambleTextPlugin (shipped in the public gsap npm package — dist/ScrambleTextPlugin.min.js resolved at 3.15.0); no other dependency. Runners-up: vanilla + Splitting.js (TypeShuffle, Parcel build, dist committed); three r181 WebGPU/TSL + MSDF text + GLB petal (Gommage, Vite build)"
licence: "GSAP Standard 'no charge' licence (not an OSI/SPDX licence) — https://gsap.com/standard-license"
copy_allowed: "attribution — use the published gsap package unmodified with its notices intact (free, incl. commercial); the grant names no right to modify. The runners-up are MIT (Codrops)"
complexity: low
evidence_level: local-poc
gsap_compatible: "native — ScrambleText is a GSAP plugin; the tween sits in a timeline/ScrollTrigger like any other"
tags: [text, scramble, glyphs, floral, dingbats, type, intro, hover, gsap, scrambletext, approximation]
runners_up:
  - https://github.com/codrops/TypeShuffleAnimation
  - https://github.com/WallabyMonochrome/WebGPU-clair-obscur-gommage-codrops
---

# 16 · Floral Scramble (approximation)

**No implementation called "floral scramble" exists that we could find** (web, GitHub,
Codrops, Awwwards, Framer marketplace searched 2026-12-03). The two readings of the name
both have real, licensed building blocks, and this entry documents the closer one:

1. **Glyph scramble with a floral character pool (documented here).** A heading resolves
   from a field of flower dingbats (✿ ❀ ❁ ✾ ✽ ❃ ❋) into its real words, left to right.
   This is GSAP's ScrambleTextPlugin with a custom `chars` string — one tween, no build.
   The floral part is our configuration, proven only in a local POC.
2. **Text that disperses into petals (runner-up).** Codrops' "Gommage" (Thibault
   Introvigne, January 2026, MIT): an MSDF word dissolves under a noise-driven threshold
   while instanced 3D petals and dust are emitted from its surface. It is genuinely floral
   but it is a dissolve, not a scramble, and costs a WebGPU/TSL scene.

The classic character-shuffle reference is Codrops' TypeShuffle (2023, MIT, "based on" the LCD 1
site its README links): six shuffle styles driven by `setTimeout`.

## How it works

**ScrambleTextPlugin (read at the commit, `src/ScrambleTextPlugin.js`):**

- `new CharSet(chars)` splits the pool with `emojiSafeSplit` (so multi-code-unit glyphs
  such as dingbats or emoji are not cut in half) and pre-builds 20 random strings of 80
  characters; each frame looks a scrambled run up from that table instead of calling
  `Math.random()` per character.
- Per update, `ratio` (after an optional `revealDelay`, through the tween's ease) decides
  how many characters of the final `text` are revealed from the left (`rightToLeft`
  flips it); the rest is the scrambled run. The scrambled part refreshes every `speed`
  interval (`0.05 / speed` s), not every frame.
- `tweenLength` (default true) grows/shrinks the string from the old length to the new;
  `newClass`/`oldClass` wrap the revealed and unrevealed parts in spans (we used one class
  to tint the flowers).

**Our POC** (not a published source): `gsap.matchMedia()` →
`(prefers-reduced-motion: no-preference)` → `gsap.to(el, { duration: 1.6, scrambleText: {
text: final, chars: '✿❀❁✾✽❃❋', revealDelay: 0.4, speed: 0.35 } })`.

**TypeShuffle (runner-up, `src/js/typeShuffle.js`):** Splitting.js cuts the block into
lines/chars; each `Cell` is re-set every 10–80 ms by recursive `setTimeout`; fx1/fx4/fx5
pass each cell's previous value to its right neighbour, so characters appear to slide in
from the left edge of each line; the pool is a plain array (`lettersAndSymbols`) — swapping
it for dingbats is a one-line change.

**Gommage (runner-up, `src/gommageOrchestrator.js`, `petalParticles.js`):** one `uProgress`
uniform tweened 0→1 over 6 s by GSAP drives the MSDF text's noise-threshold dissolve;
two `gsap.to({}, {repeat: -1, onRepeat})` emitters spawn dust (every 0.125 s) and petals
(every 0.05 s) at random points sampled inside the text mesh; petals are one
`InstancedMesh` of a GLB petal, animated in TSL.

## Use when

- A florist, perfumer, garden, botanical or spring-collection page where flowers are the
  brand's own vocabulary, and one display word (a collection name, a chapter title) may
  take 1–2 s to resolve once.
- An intro or a single hover/focus reveal on a short label, where the scramble *is* the
  reveal and the final word is the content.

## Do not use when

- The brand has no floral language — on an automotive or financial page it reads as a
  novelty font gimmick.
- On body copy, links in running text, prices, figures or anything read while it moves.
- On more than one element per viewport, or on every heading: it becomes the page's
  default entrance.
- When the line cannot afford to change width (centred hero words, tight one-line
  layouts): see Mobile.

## Performance

- ScrambleText: text-node writes only, refreshed at `speed` intervals; cheap for a heading.
  It does re-lay the line each refresh (text changes width), so keep it to one line.
- TypeShuffle: hundreds of independent `setTimeout` chains (one per character, 10–80 ms),
  `innerHTML` writes per cell; acceptable for one block, not for a page of them.
- Gommage: a WebGPURenderer scene, MSDF atlas, GLB and textures loaded before start,
  instanced petals — a hero-scale budget, not a text effect.

## Mobile

- Measured in the POC: the floral pool is ~1.9× wider than the final serif text (1249 vs
  643 px at 1440; 375 vs 209 px at 390). On a phone a longer word will wrap or overflow
  mid-scramble. Fix it in our version: reserve the final box (`min-width` from a
  measured clone, or `white-space: nowrap` + a fixed width), or use a monospaced
  display face and pick glyphs close to its advance width.
- Dingbats come from system fallback fonts (Segoe UI Symbol on Windows, Apple Symbols /
  Zapf Dingbats on Apple); shapes and weights differ by platform. For a consistent look,
  ship a subset font with the chosen flowers, or use inline SVG glyphs (then it is no
  longer a text scramble — use a per-letter SVG swap instead).
- Touch has no hover: trigger on load, on focus or on scroll entry, never on hover only.

## Accessibility

- Screen readers would read the dingbats. Put the final text in `aria-label` on the
  element (the POC does) or keep a visually hidden copy and mark the animated node
  `aria-hidden="true"`.
- Content is visible without JS: the element holds the real text in HTML; the tween only
  replaces it while running. TypeShuffle clears cells to `&nbsp;` first (fx1/3/4/5), so
  its text is briefly absent — not acceptable for content.
- Keep it short (≤ 2 s) and one-shot; a looping scramble (the POC loops for inspection
  only) is a distraction under WCAG 2.2.2 if it runs longer than 5 s.

## Reduced-motion fallback

- POC: wrapped in `gsap.matchMedia('(prefers-reduced-motion: no-preference)')` — under
  `reduce` the heading is static final text (verified). The designed still: the final
  word with one small static flower ornament beside it, if the brand wants the flower.
- TypeShuffle and Gommage: no reduced-motion handling at source (TypeShuffle verified:
  it scrambles with reduce emulated).

## Licence and attribution

- GSAP: Standard "no charge" licence — free for commercial sites including former Club
  plugins (ScrambleText is one); use the published package unmodified, notices intact;
  not allowed inside no-code visual animation builders that compete with Webflow. See
  entry 07 for the full reading.
- TypeShuffle: MIT © Codrops (LICENSE in repo); the README credits the LCD 1 site as the original effect.
  The ASCII portrait and Typekit font in the demo are not ours to reuse.
- Gommage: MIT © Codrops (LICENSE); credits three-msdf-text-utils (Léo Mouraire),
  msdf-bmfont-xml and a Screaming Brain Studios noise texture. The petal GLB, the Cinzel
  atlas and textures carry no separate licence statement in the repo — do not reuse.
- Floral dingbats are Unicode characters; the glyph drawings belong to whichever font
  renders them — check the font's licence if a subset is shipped.

## Implementation notes for our stack

- Load `gsap` + `ScrambleTextPlugin` at the project's pinned version (the POC used
  3.15.0 from jsDelivr with a full version in the URL; never a range or a floating tag).
- One tween inside the section's `gsap.context()`; `gsap.matchMedia()` for reduced motion;
  trigger with ScrollTrigger `once: true` or on load after `document.fonts.ready`.
- Set the final text in HTML; read it into the tween (`text: el.textContent`), and set
  `aria-label` to it. Reserve the final width before starting (measure, then set
  `min-inline-size`), and test the longest word at 390.
- Pick 4–7 flowers that share a visual weight; mixing outline (❀) and solid (✿) glyphs
  flickers more than it blooms. Tint them with `newClass`/`oldClass` from the project's
  palette, not a new colour.
- If the brief really wants petals leaving the word, that is Gommage territory: budget a
  WebGL scene, keep it to one hero moment, and give it a static final frame.
