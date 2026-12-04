# registry/

One searchable list of everything an agent may reach for: libraries, component sources,
inspiration galleries, tools, and the motion techniques. Optional material — it binds
nothing. Whether a page moves, and how, is still decided by the skills; the registry only
answers *what exists, under what licence, and how well it was checked*.

## Two sources, no duplication

| Source | Holds | Category |
|---|---|---|
| `registry/resources.json` | libraries, component sources, galleries, tools — `{ version: 1, updated, resources: [] }`, shape in [`schema.json`](schema.json) | whatever the entry says |
| `external/motion-techniques/techniques/*.md` | the motion technique entries, **read live from their front matter** | `motion-technique` |

A technique is never copied into `resources.json`: the duplicate-id check fails the
registry if it is. `lib/registry.mjs` turns each technique into the same record shape
(kind `implementation` when `copy_allowed` is yes/attribution, otherwise `inspiration`;
`entry` is the file to read).

## Searching

```
npm run resources -- --brief BRIEF.md                 # words of the brief → ranked matches
npm run resources -- --query "scroll reveal gallery"  # keywords
npm run resources -- --category motion-technique --kind implementation
npm run resources -- --tag webgl --limit 10
npm run resources -- --id 02-gsap-scroll-clip-path    # the full record
npm run resources -- --check                          # validate; exit 1 on errors
```

(`node resources.mjs …` is the same command; add `--json` for machine output.) Results are
**grouped by category**, a few per category, so an agent sees every relevant kind of
resource instead of ten variants of one. Scoring is deterministic keyword/tag matching:
tags 3, category 3, name 2, projectTypes 2, useFor 1 per query word; ties break on
verification status, then name.

Each line shows id, name, kind, licence and commercial use, frameworks, verification
status and one `useFor` line. Then read the full record (`--id`) — above all `avoidWhen`,
`mobile`, `accessibility` and the licence — before proposing anything. For a technique,
read its entry file.

## What happens next — dna/creative-mix.json

Whatever is considered is recorded in the project's `dna/creative-mix.json` (WORKFLOW.md,
stage 4) with a status ladder: **discovered → evaluated → selected / rejected →
implemented → verified**. A reference used for ideas is `use: "inspiration"` and can
never be marked implemented. Custom-built work goes under `custom[]`; a project that uses
no external resource at all is valid.

## Extending

Add an object to `resources.json` in the shape of `schema.json`:

- `id` — stable, lowercase, unique across both sources. Projects cite it.
- `url` (and `repo` when there is one) — https, and only after it was opened.
- `license` — read from the actual LICENSE file or pricing page; `source` says where.
  `commercialUse: "unknown"` when the terms were not found — never guess "allowed".
- `verification` — `status` says what was actually seen (`verified` ran / rendered,
  `partial` some of it, `unverified` not opened, `inaccessible` blocked), `checkedAt` the
  date, `method` how.
- `mcp.available: true` only with `mcp.evidence` (where it was seen working).
- `useFor`, `avoidWhen`, `projectTypes`, `tags` — the words search matches on; write them
  as an agent would search for them.

New motion techniques go in `external/motion-techniques/techniques/` (its README), not here.
Run `npm run resources -- --check` after every change; `node gates/test/registry.test.mjs`
also checks the real registry when it exists.

| Check | Severity |
|---|---|
| duplicate id across both sources, a required field missing, a value outside its enum, a non-https url or repo, no `verification.checkedAt`, invalid JSON | error |
| `verification.status` unverified / inaccessible, `mcp.available: true` without evidence, `resources.json` absent | warning |
