# workflow/

Artifacts of the creative workflow. The stages, the command and what blocks are in
[`../WORKFLOW.md`](../WORKFLOW.md).

- `templates/` — copied into `<project>/dna/` by `npm run setup` (never overwriting).
  Every value is empty, so an unfilled template fails `npm run workflow` on purpose.
  Any `*.json` placed here is copied, so a template for `images.json` (stage 3, owned
  by `lib/images.mjs`) can be added without touching setup.
- `templates/creative-mix.json` — stage 4's second artifact (composition = storyboard +
  creative mix). Fill it from discovery: `npm run resources -- --brief <file>` searches
  the registry (`../registry/README.md`); every resource considered goes on the ladder
  discovered → evaluated → selected / rejected → implemented → verified. A reference
  used for ideas is `use: "inspiration"` and is never implemented; custom-built work goes
  in `custom[]`; the mix percentages are estimates and 0% of anything is fine. Delete
  the template's empty resource and custom rows if there are none — `[]` is valid.
- `schemas/` — JSON Schema for each artifact's shape. Documentation only: the
  validators in `lib/workflow.mjs` are authoritative, and they also check what a
  schema cannot express (ids that must resolve, files that must exist).
