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
| 4 | Section storyboard | `dna/section-storyboard.json` | a page or section with an empty required field (`id`, `purpose`, `layout`, `typography`, `background`, `interaction`, `transitionToNext` except on the last section); `density` not low·medium·high; `imageStrategy` that is neither `images: [ids]` nor `none: "<reason>"`; an image id not in `images.json`; `motion` absent (a still section says `motion: null`) or without `objective` and `method` | a sitemap page from stage 1 with no storyboard; adjacent sections with the same `layout` or `background`; every section on a page at one density |
| 5 | Implementation | — | opens when `--gate implementation` exits 0 | — |
| 6 | Visual QA | `.gates/visual-qa.json` (written by `npm run gates`) | the file is missing; a QA width (1920, 1440, 1024, 768, 390 — `lib/viewports.mjs`) not captured or listed in `missingWidths`; a screenshot file that does not exist; the storyboard declares motion but `motion.observed` is not true, or its report is missing | motion coverage unchecked because the storyboard cannot be read |
| 7 | Review | `dna/review.json` | no `reviewedAt`; a defect without `observation`, `location` or `fix`; `evidence` that is not an existing file; `status` not open·fixed·wontfix; `wontfix` without `reason`; under `--gate done`, any `open` defect | an `open` defect outside the done gate |

Wording is not policed: a defect is concrete when it cites a screenshot that exists,
a location and a fix.

## The gates

- **`--gate implementation`** — stages 1–4 have zero errors. Markup starts after this.
- **`--gate done`** — stages 1–4, 6 and 7 have zero errors, and no defect is open.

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
- `workflow/templates/` — the artifacts' shape, with empty values
- `workflow/schemas/` — JSON Schemas of each shape (documentation; the validators are authoritative and also check what a schema cannot: cross-references and files on disk)
- `gates/test/workflow.test.mjs` — pass and fail cases for every stage and both gates
