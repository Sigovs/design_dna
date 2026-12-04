# zanwei-design-dna — provenance

- **Upstream:** https://github.com/zanwei/design-dna
- **Commit:** `593e39bc9e3652734653bd75544a333d7d43615e` (2026-08-28)
- **Vendored:** 2026-12-03, as part of the brand-extraction repair (raster colour
  measurement for `agents/brand-extractor.md`).
- **Licence:** MIT, `Copyright (c) 2026 the design-dna authors`. LICENSE kept
  verbatim. Vendoring and modification are permitted.
- **Files kept (5), byte-identical to upstream:**
  - `scripts/color-math.mjs` — sRGB → CIELAB, CIE76 ΔE, hex helpers, HSV;
  - `scripts/measure-colors.mjs` — k-means palette measurement of one image;
  - `scripts/verify.mjs` — re-measures an image and compares it with a stored measurement;
  - `scripts/test/color-measurement.test.mjs` — the upstream suite (9 tests);
  - `LICENSE`.
- **Patches to upstream code: none.** The only new file of ours in the folder is
  `package.json` (upstream's sat inside `scripts/`; ours sits one level up so
  `node_modules/` lives at the entry root, and its `test` script points at
  `scripts/test/…`). Node resolves `sharp` by walking up from `scripts/`, so no
  import path had to change.
- **Dependency:** `sharp ^0.33.5` (installed 0.33.5, libvips 8.15.3), local to this
  folder only. `node_modules/` is excluded by the root `.gitignore` (`node_modules/`
  is unanchored, so it matches nested folders — checked with `git check-ignore`).
  `package-lock.json` is kept.

## What it actually is

A deterministic replacement for *eyeballing* colours off a screenshot.
`measure-colors.mjs` samples at most 160 000 exact source pixels (stratified, fixed
hash, no interpolation), runs k-means with a farthest-point init seeded from the
darkest pixel, merges clusters closer than ΔE 2.5 (ΔE 5 for JPEG), and prints JSON:
hex, coverage share and a guessed role (`background`, `text`, `accent`,
`unassigned`). The same file always gives byte-identical JSON.

`verify.mjs` re-measures a second image with the same `k` and reports per-colour ΔE
and coverage drift against the first. Upstream treats it as a pass/fail loop
(exit 0 pass, exit 2 fail; mean ΔE ≤ 5, max ΔE ≤ 20, drift ≤ 0.35).

## How it is used here

- **Measuring a raster-only source** (a raster logo, a screenshot, photographed
  signage, a PDF with no vector fills): crop tightly to the region that carries
  the colour, then
  `node external/zanwei-design-dna/scripts/measure-colors.mjs <crop.png> --k <n>`.
  The ledger row records the method, the crop box and `k`, with confidence
  `measured (raster)`. See `agents/brand-extractor.md`.
- **A raster measurement never outranks a vector fill or a computed style.** It is
  the evidence of last resort, used only when nothing better exists.
- **`verify.mjs` is INFORMATIONAL in this repository.** It compares two crops of
  the *same region*. Exit 2 is a reading, not a build failure: no caller treats it
  as one unless a project explicitly opts in, in writing, in its own CLAUDE.md. A
  measured reference colour may differ on purpose from the final brand colour
  (a photographed sign under sodium light, a JPEG export of a logo); when the
  difference is documented in the ledger, the difference is the finding and the
  brand value stands.
- Repo-level regression: `gates/test/colors.test.mjs` (determinism, known
  colours, verify behaviour).

## Where it agrees with us

- **brand-extractor, "every value is measured or absent":** this turns the
  raster case from a guess into a measurement with a reproducible receipt.
- **content-provenance (the ledger):** the JSON is citable evidence. Byte-identical
  output means a ledger row can be re-run by anyone.
- **color-taste, "contrast measured on the composited render":** same instinct —
  measure the thing that ships, not the token.

## Where it disagrees, or needs our judgement

- **verify.mjs as a gate.** Its thresholds are coarse. Measured here: an accent
  shifted by CIE76 ΔE 12.6 (`#EB0014` → `#D0001A`) on 20% of the frame **passes**
  (mean ΔE 2.52, max 12.59). It only fails when the shifted area is large (50% of
  the frame → mean 6.29, exit 2) or the shift exceeds ΔE 20 (`#C8102E`, ΔE 24.5 →
  exit 2). A brand red off by 12 ΔE is a visible error; read the per-entry
  `deltaE`, never the verdict alone.
- **Roles are heuristics.** On a 50/50 `#1C1D1D` / `#EB0014` frame the red is
  labelled `text`, not `accent` — the role picker takes the strongest lightness
  contrast first. Roles in the output are guesses; the ledger names roles from the
  source, not from this field.

## Known limits

- **CIE76, not ΔE2000.** Distances are plain Euclidean in Lab. They overstate
  differences in saturated colours (reds and blues especially) and understate some
  near-neutral ones. Do not quote these numbers as ΔE2000.
- **Transparency is flattened onto white.** Measured: a PNG with a white mark
  (30%), a red mark (20%) and a transparent field (50%) returns `#ffffff` 80% +
  `#eb0014` 20% — the white mark disappears into the flattened ground. Flatten a
  logo onto its real ground first (or crop to the opaque mark), and say which in
  the ledger.
- **Crop to the UI.** Photographs dominate clusters: on an uncropped page
  screenshot, a hero photo eats most of `k` and the interface colours become
  sub-percent remnants or merge away. Measure tight crops.
- **sRGB assumed.** Images go through sharp's conversion to sRGB; how a file with
  an unusual embedded ICC profile (CMYK, wide-gamut) is handled was **not tested
  here**. A screenshot already carries the display's colour management. A
  raster value is "what this file contains", not "what the brand specifies".
- **JPEG** widens the merge radius to ΔE 5, so two genuinely different near
  colours can merge. Prefer PNG crops.

## Deliberately NOT taken

The rest of the upstream repository is a skill that *generates* designs from a
"Design DNA" JSON. None of it is a candidate:

- `SKILL.md` — the skill itself, including its rule that **every schema field
  be filled** (the opposite of our "measured or absent"; filling a field is how a
  guess gets shipped as a value);
- `references/schema.md` — the schema, including the **style-adjective** fields
  and the `visual_effects` block (not copied, not even as reference reading);
- `references/generation-guide.md` — generation from the schema, with **`@latest`
  CDN imports**, default fade-up reveals, custom cursors and gradient text, each of
  which our own rules ban or require to be earned;
- **`verify.mjs` as a blocking gate** — kept as a tool, demoted to information
  (above);
- the READMEs (six languages) and the `docs/` example images.

## Status

Nothing here binds. The scripts are tools; the rule about when to use them lives
in `agents/brand-extractor.md`, in our own words.
