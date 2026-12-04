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

## Evidence levels

Every entry declares how much was actually proven. **A listing is not a production-readiness claim**:
even `working-source` means "the source was read and runs", not "ready for a client
site" — it still has to be implemented in the project's stack and verified in the browser.

| `evidence_level` | What it means |
|---|---|
| `working-source` | the repository was cloned at the listed commit, read, and runs (its demo works) |
| `live-demo` | a public demo was opened and works; the source is limited or was not fully read |
| `local-poc` | no working public demo; the repository's own demo was rendered locally from source |
| `research-only` | no reliable implementation was found; the entry describes the technique and the closest approximations |
| `unlicensed-reference` | the source exists but carries no licence: study the mechanism, copy nothing |

## Index

Read at the commits listed in each entry, 2026-12-03. Approximations and missing demos
are said in the entry itself ("Do not use when", `demo_verified`).

| # | Technique | Source | Licence → copy | Evidence | Cost |
|---|---|---|---|---|---|
| 01 | [Liquid Cursor Reveal](techniques/01-liquid-cursor-reveal.md) | dghez/mouse-effects-webgl-water | none → no | `unlicensed-reference` | medium |
| 02 | [GSAP Scroll & Clip-path Effects](techniques/02-gsap-scroll-clip-path.md) | sam-u-p/gsap-effects | MIT → attribution | `working-source` | low |
| 03 | [Cylinder Carousel](techniques/03-cylinder-carousel.md) | fabiomrosa/curvesel | MIT → attribution | `local-poc` | medium |
| 04 | [Particle Disintegration](techniques/04-particle-disintegration.md) | ZachSaucier/Disintegrate | MIT → attribution | `working-source` | medium |
| 05 | [3D Product Storytelling](techniques/05-3d-product-storytelling.md) | adrianhajdin/gsap_macbook_landing | none → no | `unlicensed-reference` | high |
| 06 | [3D Page Flythrough](techniques/06-3d-page-flythrough.md) | gaspoorf/curve-gallery | none → no | `unlicensed-reference` | medium |
| 07 | [Object Click Momentum (drag, throw, spin with inertia)](techniques/07-object-click-momentum.md) | greensock/GSAP | GSAP Standard 'no charge' licence → attribution | `working-source` | low |
| 08 | [Genie Scroll Transition](techniques/08-genie-scroll-transition.md) | LorisSigrist/genie-demo | none → no | `unlicensed-reference` | medium |
| 09 | [Hyperspace Tunnel (warp-speed starfield)](techniques/09-hyperspace-tunnel.md) | frequin/space-travel | Unlicense → yes | `working-source` | medium |
| 10 | [3D Product Flip (scroll-driven)](techniques/10-3d-product-flip.md) | codrops/RotatingOnScrollAnimations | MIT → attribution | `local-poc` | low |
| 11 | [Dot Matrix Reveal](techniques/11-dot-matrix-reveal.md) | gl-transitions/gl-transitions | MIT → attribution | `working-source` | low |
| 12 | [Liquid Distortion (image hover displacement)](techniques/12-liquid-distortion.md) | robin-dela/hover-effect | MIT → attribution | `working-source` | low |
| 13 | [Particle Morph (point cloud between shapes)](techniques/13-particle-morph.md) | iamtechartist/human-cell-visualizer | MIT → attribution | `working-source` | high |
| 14 | [Record Wall (shelf of sleeves, pull one out)](techniques/14-record-wall.md) | ryanpolasky/rycord | MIT → attribution | `working-source` | high |
| 15 | [Rift Transition (tear / rift between two images)](techniques/15-rift-transition.md) | gl-transitions/gl-transitions | MIT → attribution | `working-source` | medium |
| 16 | [Floral Scramble (approximation: text scramble through a floral glyph set)](techniques/16-floral-scramble.md) | greensock/GSAP | GSAP Standard 'no charge' licence → attribution | `local-poc` | low |
| 17 | [Grid Collage (scroll-scrubbed layout switches between grid, collage, stack and pattern)](techniques/17-grid-collage.md) | codrops/ScrollBasedLayoutAnimations | MIT → attribution | `working-source` | medium |
| 18 | [Book Flip (page turn with a curled, shadowed page)](techniques/18-book-flip.md) | Nodlik/StPageFlip | MIT → attribution | `live-demo` | medium |
| 19 | [Warped Grid (image sampled through a cursor-displaced cell grid)](techniques/19-warped-grid.md) | akella/DistortedPixels | MIT → attribution | `local-poc` | medium |
| 20 | [Walkthrough Zoom (scroll carries the camera through layered images)](techniques/20-walkthrough-zoom.md) | joffreysp/telescope-zoom | none → no | `unlicensed-reference` | medium |

Every entry carries: how it works (from the code), use when, do not use when,
performance, mobile, accessibility, reduced-motion fallback, licence and attribution,
implementation notes for our stack.

## Adding an entry

One file per technique in `techniques/`, the same front matter and sections. A source
URL is written only after it was opened; a demo status says what was seen. If no real
implementation exists, say so and list the closest. `npm run test:motion-catalog` checks
the shape and the links.
