# external/

Other people's work, kept whole so it does not get lost, and kept **out of
`skills/`** so it cannot get in by accident.

`skills/` is executable: an agent reads it and obeys it. Everything in here is
the opposite — material to be read, argued with, and mined. The repository's
layering rule is one-way and it applies to outside material at least as hard as
it applies to our own vault:

> promotion into `skills/` only ever happens through the distillation ritual …
> Nothing lands in `skills/` without a person reading the diff.

So the rule for this directory is one line: **nothing here binds anything.** An
agent that reads `TASTE.md` and `skills/` is fully instructed; nothing in
`external/` changes what it must do. A rule only starts binding when it has been
argued into `skills/` in our own words, as a diff Alex approved.

Each entry carries a `PROVENANCE.md` with, at minimum:

- upstream URL, commit and date
- the licence, and whether vendoring is permitted under it
- what it actually is, judged from the source rather than its README
- where it agrees with us and where it disagrees, both specifically
- what is worth taking first, and what is not a candidate at all

The last two are the point. A vendored library with no argument attached is a
dependency nobody decided to take.

## Entries

| | what it is | licence | vendored |
|---|---|---|---|
| [scrollcraft](scrollcraft/) | a Claude Code skill that builds scroll-driven pages against a stated design floor — ten device families, a variety rule, a fingerprint gate, and a verification harness that screenshots its own scroll | MIT | 2026-08-26 |
| [posthuman-explorer-chat](posthuman-explorer-chat/) | a ChatGPT conversation from 2026-09-06 surveying the nexu-io toolchain and drafting `GDBURO_PRODUCTION_PIPELINE.md`; kept as text, the page export was not committed | Alex’s own | 2026-09-21 |
| [no-ai-slop](no-ai-slop/) | a copy skill: strips machine-default writing tics (banned words, "not X, it's Y", colon reveals, puffery, recap endings) while keeping the writer's voice; has a detect-only mode and a pass/fail eval | MIT | 2026-10-05 |
| [kill-ai-slop](kill-ai-slop/) | a visual + copy de-slop pass: 35-tell taxonomy, detection notes, and a dependency-free scanner (`scan.mjs`) that prints file:line hits for triage | Apache-2.0 | 2026-10-05 |
| [anti-ui-slop](anti-ui-slop/) | UIZZE's router to six short playbooks (new work, operate, polish, distill, audit, iOS); the audit returns ≤3 findings with evidence and the smallest fix | Apache-2.0 | 2026-10-05 |
| [mg-styles-15](mg-styles-15/) | 15 motion-design styles as prompts + source for a coding agent (web page → video); kept: all 15 prompts, the critique rubric, template, harness and posters, plus `hud-inspection/` — a brand-agnostic Remotion kit that recasts the HUD style as an inspection readout (component, silhouette tracer, synthesised sound, render script) | MIT | 2026-10-07 |
| [open-design-craft](open-design-craft/) | Open Design's brand-agnostic `craft/` rulebooks — typography, colour, motion, a11y, forms, laws of UX, anti-slop, and **state-coverage** (five required states with hard numbers), the gap we have no invariant for | Apache-2.0 | 2026-10-11 |
| [deslop](deslop/) | Misha Naer's agent kit: **sasha** (Russian UI/marketing/docs copy + Russian typography + lint scripts), **serega** (per-character text reveals), primitives, Telegram mini-app components. **No licence upstream — PROVENANCE only, nothing copied** | none | — (read 2026-10-11) |
| [text-to-cad](text-to-cad/) | a plugin that gives the agent local parametric CAD (build123d/OCCT) → STEP/GLB/STL, with an SDF skill, DFM checks and drawings; a tool to install, not text to mine. **PROVENANCE only** | MIT | — (read 2026-10-11) |
| [ux-ui-agent-skills](ux-ui-agent-skills/) | a product-UI plugin with ~50 Playwright gates; kept: the keyboard / target-size / focus-trap / reduced-motion scripts (adapted into `gates/a11y.mjs`), `grill-me` (brief interrogation), ARIA patterns, and the seeded-defect critic exam with its answer key | MIT | 2026-10-25 |
| [zanwei-design-dna](zanwei-design-dna/) | the colour tools only from zanwei/design-dna: deterministic k-means palette measurement of a raster crop (`measure-colors.mjs`) and a same-region comparison (`verify.mjs`, informational here, never a gate); CIE76, transparency flattened onto white, roles are guesses. Its generation skill, schema and guide were not taken | MIT | 2026-12-03 |
| [motion-techniques](motion-techniques/) | a curated catalog of advanced web interactions, one entry per technique read at a pinned commit, with the demo status as actually seen: mechanism, use / do-not-use, performance, mobile, accessibility, reduced-motion fallback, licence. **No code vendored**; unlicensed sources are study-only. Offered from `TECHNIQUES.md` §6, never mandatory | per entry (see each file) | 2026-12-03 |
