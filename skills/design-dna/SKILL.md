---
name: design-dna
description: Alex's design taste system — the entry point. Load this FIRST, before any visual, design, UI, layout, CSS, typography, colour, spacing, imagery or motion work, in any project and any stack, including redesigns, landing pages, dealership and automotive sites, components, slide decks, diagrams and Figma output. It routes to TASTE.md (the manifest with the two-tier model, the Design Read, the delivery modes and the dialect index) and to whichever taste skill the task needs, and it carries one mandatory rule of its own: a section is never designed or critiqued as an isolated composition when it belongs to an existing page. If a project's own CLAUDE.md states a design direction, this still applies — a project direction outranks the build standard and the dialect, never the truth-and-access floors or the quality invariants (one precedence model: .claude/rules/design-dna.md §0).
---

# Design DNA — the entry point

**This skill carries exactly one rule of its own, and everything else lives in
`TASTE.md` and in the taste skills beside it.** This file exists for one reason:
the rules are in a file, and a file only binds if something opens it.

The exception is deliberate and is the section at the bottom, **PAGE-AS-OBJECT**.
It is here rather than only in the skills because it governs *when the other rules
get read at all* — a request to build one section is the case where an agent
reaches for none of them, and the one surface guaranteed to load in every session
is this one.

`CLAUDE.md` is loaded into a session automatically. `TASTE.md` is not — it has to
be read on purpose, and an agent that skips it produces work that looks finished
and obeys nothing, with no error to notice. A skill is the one mechanism that
announces itself in every session, in every folder, without being installed per
project. So the entry point is a skill and the rules stay files.

---

## Step 1 — find the manifest

In this order. **The first readable path wins.**

1. **The Windows working copy — resolve it by glob, never by transcription.**

   ```
   c:/____WORK/*GDBURO*/design_dna/TASTE.md
   ```

   The directory name is a run of underscores followed by `GDBURO` and, on this
   machine, a suffix — it was `_____GDBURO SIGOFF` when this line was last
   verified, on 2026-09-02. **Do not hard-code that.** A near-miss path resolves
   to nothing, and an entry point that resolves to nothing fails *silently* — the
   agent simply proceeds on its own taste, and the output looks finished.

   > **This line was itself wrong for an unknown period, and that is the argument
   > for the glob.** It named `C:\____WORK\_____________GDBURO\design_dna`
   > (thirteen underscores) and globbed `c:/____WORK/*GDBURO/design_dna` — a
   > pattern with no trailing wildcard, which cannot match a suffixed directory.
   > Neither resolved. Every session that reached Step 1 on this machine fell
   > through to the network, or to nothing, without saying so. Corrected
   > 2026-09-02.

   The reliable route is not to resolve it by hand at all:
   `hooks/design-dna-gate.mjs` enumerates `C:\____WORK` for a directory matching
   `/GDBURO/i`, checks each for a readable `TASTE.md`, and reports the winner —
   or reports plainly that nothing resolved. Wire it as a `SessionStart` hook and
   the path stops being something anyone types.
2. `/Users/alex/Desktop/WORK/design_dna/TASTE.md` — the canonical copy on the Mac.
3. `./design_dna/TASTE.md` in the project root — **only if it is a live git clone
   or a symlink.** A plain copied folder is a snapshot; it silently ages and there
   is no way to update it in place. Check for `design_dna/.git` or use `ls -l` to
   see a symlink. If it is neither, **skip it and use the canonical path**, and say
   so in the report.
4. `https://github.com/Sigovs/design_dna` — for a machine that has neither. Fetch
   `TASTE.md` and the skills the task needs.

If none of the four is reachable, say that plainly and stop rather than
improvising a house style. Inventing taste is the failure this repo exists to
prevent.

**Say which path won, in one line, at the top of the report.** A resolution that
quietly fell through to the network is a different situation from one that read
the working copy, and the difference is invisible in the output.

## Step 2 — read TASTE.md and follow it

It carries the operating rules, the two tiers, the Design Read, the Composition
Read, the Critique Panel, the delivery modes, the dialect index and the vault
hook. It also points at whichever of these to load for the task at hand:

`academic-composition` · `anti-patterns` · `spacing-taste` · `typography-taste` ·
`color-taste` · `generated-imagery` · `dimensionality` · `motion-judgment` ·
`motion-taste` · `threejs-art-direction` (whenever the work has Three.js / WebGL / a 3D object)

Load them from the same location the manifest came from. Do not paraphrase them
from memory — they hold hard numbers and hard bans, and a remembered rule is a
vague one.

## Step 2b — if something is being BUILT, also read the build standard

`.claude/rules/design-dna.md`, beside the manifest — `DNA1`–`DNA102`. It is the
execution layer: the concept gate, the compositing plan that precedes any paid
generation (`DNA101`), the shot vocabulary, camera language, lighting
and materials, scroll storytelling, annotation craft, the performance and
accessibility floors, and the definition of done. `TASTE.md` decides what is good;
the build standard decides how it is built.

Read it for any page, component, scene, canvas or motion system. Skip it only for
work that produces no build — a critique, a palette, a single image, a diagram.

**For a scroll-driven or cinematic build, load the `scroll-site` skill instead of
starting here on your own** — it is the same route with the setup and the concept
gate attached.

## Step 2c — discover resources and plan the creative mix (every new design project)

This runs without being asked, in a fresh session or a delegated agent, before any
composition is drawn. Nothing about it depends on the chat history.

1. **Search the central registry against this project's brief**, from the design_dna
   working copy: `npm run resources -- --brief <project>/BRIEF.md` (or `--query "…"`,
   `--category …`). It holds the curated component, motion, illustration, inspiration
   and visual-tool resources and the motion-techniques catalog, each with its licence,
   framework needs and verification status ([`registry/README.md`](../../registry/README.md)).
   Read only the categories the task makes relevant — a dashboard does not need WebGL,
   a small fix does not need the registry at all.
2. **Look for what must not be inherited.** Read the records of earlier projects in the
   same sector (`projects/`, `npm run projects:check`) and name the patterns this one
   must not repeat by default — the hero structure, the dark ground, the fade-up, the
   library everyone reached for last time. Automotive does not mean dark.
3. **Explore at least two genuinely different directions** for a site (composition,
   image treatment, typography, navigation, content rhythm, interaction model, motion
   language — not one layout in two colours), choose one for this brief, and write the
   project's **creative mix** — rough planning percentages, any of them 0 — into
   `dna/creative-mix.json` (WORKFLOW.md, stage 4). Variety comes from the brief, the
   brand, the photographs and the references, never from randomness or quota.
4. **Track every resource honestly**: DISCOVERED → EVALUATED → SELECTED / REJECTED →
   IMPLEMENTED → VERIFIED. A reference that shaped an idea is INSPIRATION, not
   IMPLEMENTATION; a custom-built interaction is valid and needs no third-party source.
   `npm run workflow -- <project> --gate done` fails a claimed implementation whose code
   does not exist.
5. **One design, whatever the sources.** Every borrowed component is restyled to the
   project's type, tokens, spacing and motion hierarchy, with its demo skin removed and no
   second animation system added to host it.

## Step 3 — reconcile with the project's own instructions

A project's `CLAUDE.md` is loaded automatically and often carries a design
direction of its own — a theme, a mood, a named look. **That is a brief, not a
replacement.**

The one precedence model is `.claude/rules/design-dna.md` §0. In short:
- **Floors never yield to it** — platform and safety rules, then truth and access:
  contrast, provenance, reduced-motion paths, keyboard, the 14px floor. A project
  direction that seems to require breaking one has specified a defect. Deliver its
  intent without the defect and name that in the report.
- **The INVARIANT tier does not yield to it either** — hierarchy, token
  discipline, the composition invariants describe defects (`TASTE.md` §1). Only an
  explicit instruction from Alex can set one aside, and the report names it.
- **The build standard's positions and the dialect rank below it** (§0: project art
  direction is rank 3, the central DNA's positions rank 6). The project wins, and the
  yield is recorded in one line with the rule id.

This step exists because the competing instruction always arrives first: the
project file is injected, this system is opened. Loud and automatic beats quiet
and optional unless the order is written down.

---

## PAGE-AS-OBJECT — MANDATORY CONTEXT RULE

> **Kept, and simplified by Alex on 2026-10-25 (step 3).** What still binds: a section
> is judged inside its page — look at the whole page and its neighbours before deciding,
> and before calling anything done, run the whole-page read top to bottom (`TASTE.md`
> §0 rule 7: one idea · finished · the buyer's UX). That read is the one process step
> that survived step 3, because the cohesion of the whole page is what Alex scores
> first. Writing the rhythm read down (step 4 below) is advice, not paperwork owed.

**Never design or critique a section as an isolated composition when it belongs to
an existing page. The PAGE is the primary composition; a SECTION is a local event
inside it.**

This section is the **procedure only**. The invariant it enforces is
[C21](../academic-composition/SKILL.md#invariant), the failure it prevents is
[U15](../anti-patterns/SKILL.md#invariant), and the reasoning for both lives there,
not here.

### Before any major visual decision on a section of an existing page

1. **Inspect the whole rendered page** — a full-page render, or a scaled full-page
   screenshot for a long page.
2. **Inspect the section immediately before it, and the one immediately after it**
   where it exists.
3. **Identify the closest approved sibling section** already on the page.
4. **Read the page-level rhythm and write down what you found:** tonal rhythm ·
   light/dark sequence · density · image scale · subject distance · typographic
   hierarchy · component language · edge and radius language · motion amplitude ·
   pacing · **which gestures the page has already spent**.
5. **Decide what the section must continue** before deciding what it may introduce.

### Before calling the section complete

6. **Inspect it in three-chapter context** — PREVIOUS → CURRENT → NEXT, judged as
   one sequence.
7. **Take the reduced full-page read** — the whole page as one object, at a scale
   where rhythm and repetition are visible and craft is not.
8. **Reject a locally strong section that weakens the whole page.** That outcome is
   a failed section, not a trade-off, and no isolated screenshot approves it.

### Inside an established design

The same model as §0 of the build standard, read for an existing page:

1. explicit user direction (§0 rank 1)
2. the current approved whole-page composition (rank 3)
3. the closest approved sibling sections — continue their tokens, type and component
   language; their **layout** is not a template, and a new section may compose
   differently (`npm run gates` reports adjacent sections with similar signatures
   as review evidence) (rank 3)
4. the existing design system and components (rank 5)
5. Design DNA principles (rank 6)
6. new local invention (rank 8)

---

## Why this file is otherwise not a rule file

Repo convention is that every rule under `skills/` sits in an `## INVARIANT` or
`## DIALECT` section. Apart from the mandatory context rule above — which is a
procedure, not a taste position — nothing here is a rule: this is a loader, and
giving it taste would put taste in two places at once. Anything else that reads
like guidance is a restatement of `TASTE.md`, and `TASTE.md` is the version that
governs.
