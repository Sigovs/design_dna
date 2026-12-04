# zanwei-design-dna — colour measurement (vendored)

Three scripts from https://github.com/zanwei/design-dna (MIT), kept unmodified.
Reference tooling: **it binds nothing.** Read `PROVENANCE.md` before relying on it.

```sh
cd external/zanwei-design-dna && npm install      # sharp, local to this folder
npm test                                          # upstream suite (9 tests)

# from the repo root
node external/zanwei-design-dna/scripts/measure-colors.mjs <crop.png> [--k 8] > measured.json
node external/zanwei-design-dna/scripts/verify.mjs <other-crop.png> measured.json
node gates/test/colors.test.mjs                   # determinism, known colours, verify behaviour
```

- `measure-colors.mjs` — deterministic k-means palette of one image: hex, coverage,
  guessed role. Same input → byte-identical JSON.
- `verify.mjs` — compares a second crop of the same region with a stored
  measurement. **Informational here:** exit 2 is a reading, not a build failure,
  unless a project explicitly opts in. Its thresholds let a ΔE ~12 accent shift on
  20% of the frame pass; read the per-entry `deltaE`.

Limits: CIE76 (not ΔE2000) · transparency flattened onto white · roles are
heuristic · photographs dominate clusters, so crop to the UI.
