# Motion techniques catalog

**Optional reference material, not a system — never mandatory.** Nothing here binds, authorizes or is applied by
default. Whether a page moves at all, and what a beat may do, is decided by
`skills/motion-judgment` (`MJ1`–`MJ12`) and `skills/motion-taste`; the build standard's
reduced-motion and performance floors still bind every technique below. Most pages need
none of them.

## How an agent uses it

1. Only after motion-judgment has decided a beat earns movement, and why.
2. Read the entry — above all **Do not use when**, **Mobile**, **Accessibility** and
   **Licence** — before offering anything.
3. **Offer at most two techniques per task** unless Alex asks for more. Each offer names
   the content or UX clause it serves (never "it looks cool"), its mobile behaviour, its
   reduced-motion still and its performance cost (`TECHNIQUES.md`, rules for the read).
4. Implement it in the project's own pinned stack — GSAP / Three.js at the versions the
   project already uses. Never load a source repo, a CDN `@latest`, or a second animation
   system to host one effect.
5. Prove it in the browser: `npm run gates -- <project>` records motion at 1440 and 390
   (`.gates/motion.json`) and checks that nothing is left hidden; look at it moving, not at
   a still.

Licence is read per entry: **`copy_allowed: no`** means study only — reimplement the
mechanism from the description, copy no code, shaders or assets.

## Index

Read at the commits listed, 2026-12-03. "Demo" says what was actually seen in a browser.

| # | Technique | Source | Licence → copy | Demo | Cost |
|---|---|---|---|---|---|
| 01 | [Liquid cursor reveal](techniques/01-liquid-cursor-reveal.md) | dghez/mouse-effects-webgl-water (fork of cortiz2894/mouse-effects) | none → study only | renders (vercel), incl. 390 touch | medium |
| 02 | [GSAP scroll & clip-path reveals](techniques/02-gsap-scroll-clip-path.md) | sam-u-p/gsap-effects | MIT (README only) → with attribution | renders (GitHub Pages); showcase overflows horizontally | low |
| 03 | [Cylinder carousel](techniques/03-cylinder-carousel.md) | fabiomrosa/curvesel | MIT → with attribution | no hosted demo; repo demo rendered locally from source | medium |
| 04 | [Particle disintegration](techniques/04-particle-disintegration.md) | ZachSaucier/Disintegrate | MIT → with attribution | renders (GitHub Pages); heavy full-page canvases | medium |
| 05 | [3D product storytelling](techniques/05-3d-product-storytelling.md) | adrianhajdin/gsap_macbook_landing | none (code) → study only; bundled assets not reusable | none published; judged from source only | high |
| 06 | [3D page flythrough](techniques/06-3d-page-flythrough.md) | gaspoorf/curve-gallery | none → study only | not verified (Codrops 403 to automated browsers); judged from source | medium |
| 07 | [Object click momentum](techniques/07-object-click-momentum.md) | greensock/GSAP — Draggable + InertiaPlugin | GSAP Standard "no charge" licence → use the package, notices intact | works (gsap.com docs demo) | low |
| 08 | [Genie transition](techniques/08-genie-scroll-transition.md) | LorisSigrist/genie-demo — **no scroll-driven implementation exists**; closest is click-driven | none → study only | works on click; not in Safari per its README | medium |
| 09 | [Hyperspace tunnel](techniques/09-hyperspace-tunnel.md) | frequin/space-travel | Unlicense → yes | works | medium |
| 10 | [3D product flip](techniques/10-3d-product-flip.md) | codrops/RotatingOnScrollAnimations | MIT → with attribution | live page 403; repo rendered locally, reduced motion honoured | low |

Every entry carries: how it works (from the code), use when, do not use when,
performance, mobile, accessibility, reduced-motion fallback, licence and attribution,
implementation notes for our stack.

## Adding an entry

One file per technique in `techniques/`, the same front matter and sections. A source
URL is written only after it was opened; a demo status says what was seen. If no real
implementation exists, say so and list the closest. `npm run test:motion-catalog` checks
the shape and the links.
