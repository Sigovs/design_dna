# WORKFLOW — seven stages, each with an artifact a tool can check

The creative workflow for a project built on this system. Each stage leaves a JSON
artifact in `<project>/dna/`, and `workflow.mjs` validates it. The validators check
**structure and traceability, not taste**: a field is filled, an id resolves, a cited
file exists, a width was tested. Creative observations are warnings for a human read
and never fail a command.

`npm run setup -- <project>` copies the templates from `workflow/templates/` into
`<project>/dna/` (never overwriting). An unfilled template fails validation on purpose.

```
npm run workflow -- <project> [--stage N[,M]] [--gate implementation|done] [--dir <dna-dir>] [--json]
```

(`node workflow.mjs …` is the same command.) Exit 1 on any error, 2 on a usage error,
0 otherwise; warnings never change the exit code. Without `--stage` or `--gate`,
every stage is checked. `--gate` overrides `--stage`. `--dir` points at another
artifact folder (resolved from the current directory). Paths cited inside artifacts
(captures, screenshots, evidence) resolve against the project root.

## The stages

| # | Stage | Artifact | Errors (block) | Warnings (diagnostic) |
|---|---|---|---|---|
| 1 | Requirements | `dna/requirements-matrix.json` | missing `sources[]` field (`id`, `kind` brief·ticket·client·meeting·site·other, `path` or `url`); a missing section (objectives, content, functionality, sitemap, journeys, conversion, brand, limitations); an empty item field; an item with no `source`, or a `source` that is not a `sources[].id`; duplicate ids or slugs | each `status: "placeholder"` item — allowed, listed so it renders as a visible placeholder and never as an invented fact |
| 2 | Reference analysis | `dna/reference-analysis.json` | a reference without `id`, `kind` (live·video·screenshot·image), `url`/`path`, `capturedAt`; a `path` capture that does not exist; `inferred.basedOn` citing anything but observed/measured ids; `proposed.derivedFrom` citing unknown ids; a proposal without `notCopied`; any item with `category: "motion"` on a screenshot or image reference, or a motion inference that rests only on such references | no proposal anywhere in the file |
| 3 | Images | `dna/images.json` | whatever `lib/images.mjs` `validateImagesManifest()` reports; that module missing is one error, "image validator unavailable" | as reported by `lib/images.mjs` |
| 4 | Composition: storyboard + creative mix | `dna/section-storyboard.json` | a page or section with an empty required field (`id`, `purpose`, `layout`, `typography`, `background`, `interaction`, `transitionToNext` except on the last section); `density` not low·medium·high; `imageStrategy` that is neither `images: [ids]` nor `none: "<reason>"`; an image id not in `images.json`; `motion` absent (a still section says `motion: null`) or without `objective` and `method` | a sitemap page from stage 1 with no storyboard; adjacent sections with the same `layout` or `background`; every section on a page at one density |
| | | `dna/creative-mix.json` | the file missing or unfilled; an empty `project` field or a `scope` not site·page·component; a resource id not in the registry; a `status` or `use` outside its list; selected/rejected without `reason`; `use: "inspiration"` marked implemented/verified; implemented/verified without `evidence.files`, with a file missing on disk, or with an `evidence.marker` found in none of them; a shipped resource whose registry licence is unknown·restricted·paid with no `licenseNote`; verified without existing `evidence.qa` files or without `mobile`/`reducedMotion`; a site with fewer than 2 directions, or two directions identical on all seven fields; `selectedDirection` not a direction; a custom entry whose files do not exist; under `--gate done`, a resource still `selected` with `use: "implementation"` or a custom entry still `planned` | the mix not summing to 100 ±2 (a planning estimate); a mix key outside the eight; an empty `inheritanceCheck`; a dependency found in neither `package.json` nor any html/js file |
| 5 | Implementation | — | opens when `--gate implementation` exits 0 | — |
| 6 | Visual QA | `.gates/visual-qa.json` (written by `npm run gates`) | the file is missing; a QA width (1920, 1440, 1024, 768, 390 — `lib/viewports.mjs`) not captured or listed in `missingWidths`; a screenshot file that does not exist; the storyboard declares motion but `motion.observed` is not true, or its report is missing | motion coverage unchecked because the storyboard cannot be read |
| 7 | Review | `dna/review.json` | no `reviewedAt`; a defect without `observation`, `location` or `fix`; `evidence` that is not an existing file; `status` not open·fixed·wontfix; `wontfix` without `reason`; under `--gate done`, any `open` defect | an `open` defect outside the done gate |

Wording is not policed: a defect is concrete when it cites a screenshot that exists,
a location and a fix.

## Stage 4 · the creative mix

The storyboard says what each section is; `dna/creative-mix.json` says what the page is
made from, and keeps that honest. It is written before markup, next to the storyboard.

1. **Discovery feeds it.** `npm run resources -- --brief BRIEF.md` (or `--query "…"`)
   searches the registry — `registry/resources.json` plus the motion techniques — and
   prints the matches per category with licence, commercial use, frameworks and
   verification status (`registry/README.md`). `--id <id>` prints the full record.
2. **Project and inheritance.** `project` (name, industry, audience, objectives,
   emotion, stack, constraints, scope) and `inheritanceCheck`: the recent projects whose
   devices could leak in, and the patterns not to inherit.
3. **Directions.** Each direction names composition, image treatment, typography,
   navigation, content rhythm, interaction model and motion language. A `site` needs at
   least two that differ; `selectedDirection` + `selectionReason` record the choice.
4. **The mix.** Planned shares of `original-art-direction`, `editorial-typography-photography`,
   `real-design-inspiration`, `advanced-motion-3d`, `motion-component-libraries`,
   `ui-component-inspiration`, `functional-components`, `experimental-effects`, with a
   `mixRationale`. **Percentages are estimates** (a sum off 100 is only a warning), and
   **0% of any dimension is a valid choice** — a still page is not a failure.
5. **Resources, on a ladder.** Every resource considered is listed with its registry id
   and a status: **discovered → evaluated → selected / rejected → implemented → verified**.
   Selected and rejected say why. From `selected` on, `use` says what it is:
   - **INSPIRATION** — ideas only; nothing of it ships. It can never be `implemented`.
   - **IMPLEMENTATION** — its code or package ships. `implemented` names `evidence.files`
     that exist (and a `marker` found in them); `verified` adds QA output that exists
     (`.gates/screens/*.png`, `.gates/motion.json`) and what was seen on mobile and under
     reduced motion. A licence the registry marks unknown, restricted or paid needs a
     `licenseNote`. At the done gate nothing may still be `selected` for implementation.
6. **Custom-built is valid.** Work made for this project goes in `custom[]` (id,
   description, files, marker, mobile, reducedMotion; `status` planned · implemented ·
   verified). A project that uses no external resource at all — `resources: []` — passes.

Reusing a library another project used is never an error; the inheritance check is
about visible patterns, and an empty one is only a warning.

## The gates

- **`--gate implementation`** — stages 1–4 (storyboard and creative mix included) have zero errors. Markup starts after this.
- **`--gate done`** — stages 1–4, 6 and 7 have zero errors, no defect is open, and no creative-mix resource is still `selected` for implementation.

`npm run plan -- <project> --gate implementation` (the build plan, `DNA99`) runs the
same stage 1–4 check through `lib/build-plan.mjs` `workflowCheck()`:

- the project has `dna/`, or `build-plan.json` says `"workflow": "required"` → every
  workflow error is a gate reason, and the gate stays closed until they are fixed;
- the project has no `dna/` and the plan does not require it (a project from before
  the workflow) → the gate behaves as it did, and `gate().notes` says the workflow
  was not checked. Nothing is failed retroactively and nothing is skipped silently.

No hook blocks editing. The gates are commands that are run, not locks on files.

## Files

- `workflow.mjs` — the CLI · `lib/workflow.mjs` — the validators
- `resources.mjs` — the registry search CLI · `lib/registry.mjs` — load, validate, search · `registry/` — `resources.json`, `schema.json`, README (`DNA_REGISTRY_PATH` points the workflow at another registry file)
- `workflow/templates/` — the artifacts' shape, with empty values
- `workflow/schemas/` — JSON Schemas of each shape (documentation; the validators are authoritative and also check what a schema cannot: cross-references and files on disk)
- `gates/test/workflow.test.mjs` — pass and fail cases for every stage and both gates · `gates/test/registry.test.mjs` — the registry and its CLI
