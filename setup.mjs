#!/usr/bin/env node
// npm run setup -- <path-to-project> ["Project Name"]
//
// Scaffolds a project that builds against this design system. It writes
// CLAUDE.md, BRIEF.md and .gitignore, copies the workflow templates
// (workflow/templates/*.json) into <project>/dna/, and never overwrites a file
// that already exists.
//
// It deliberately copies NO rule file. TASTE.md, the skills and the build
// standard are resolved live from this working copy, because a copied rule file
// is a snapshot: it ages silently and there is no way to update it in place.
// That is the same reasoning as skills/design-dna Step 1. The rule range quoted
// in CLAUDE.md (DNA1–DNAn) is read from the build standard at setup time.
//
// The plugin check reads the installed-plugin registry
// (<config>/plugins/installed_plugins.json, <config> = $CLAUDE_CONFIG_DIR or
// ~/.claude) and the skills each installed plugin actually ships. A need is met
// by whichever installed plugin provides its skill, whatever that plugin is called.

import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, join, basename } from 'node:path';
import { homedir } from 'node:os';
import { QA_WIDTHS } from './lib/viewports.mjs';

const DNA_ROOT = dirname(fileURLToPath(import.meta.url));
const REPO_URL = 'https://github.com/Sigovs/design_dna';
const RULES = join(DNA_ROOT, '.claude', 'rules', 'design-dna.md');
const TEMPLATES = join(DNA_ROOT, 'workflow', 'templates');
const CONFIG = process.env.CLAUDE_CONFIG_DIR ? resolve(process.env.CLAUDE_CONFIG_DIR) : join(homedir(), '.claude');

/* The technique stack, by the SKILL each need is met by. `install` is only the
   suggestion printed when no installed plugin provides that skill. */
const STACK = [
  { skill: 'frontend-design', what: 'base visual taste', install: 'frontend-design@claude-plugins-official', market: 'anthropics/claude-plugins-official' },
  { skill: 'scrollcraft', what: 'scroll storytelling (Scrollcraft)', install: 'nateherk-design@nateherk', market: 'nateherkai/scroll-craft' },
  { skill: 'threejs-webgl', what: 'Three.js / WebGL technique', install: 'threejs-webgl@claude-design-skillstack', market: 'freshtechbro/claudedesignskills' },
  { skill: 'gsap-scrolltrigger', what: 'GSAP / ScrollTrigger technique', install: 'gsap-skills@gsap-skills', market: 'greensock/gsap-skills' },
];

const [, , targetArg, nameArg] = process.argv;

if (!targetArg) {
  console.error('usage: npm run setup -- <path-to-project> ["Project Name"]');
  process.exit(1);
}

const target = resolve(process.cwd(), targetArg);
const name = nameArg || basename(target);

// ── sanity: this working copy has to be the real thing ────────────────────
for (const required of ['TASTE.md', join('.claude', 'rules', 'design-dna.md')]) {
  if (!existsSync(join(DNA_ROOT, required))) {
    console.error(`this does not look like the design_dna working copy — ${required} is missing at ${DNA_ROOT}`);
    process.exit(1);
  }
}

// ── the build standard's rule range, read now rather than remembered ──────
// A rule is defined by a line that opens **`DNAn` — …**; the range is the lowest
// and highest of those. Mentions elsewhere are a fallback, never the source.
function dnaRange() {
  const src = readFileSync(RULES, 'utf8');
  let nums = [...src.matchAll(/^\*\*`DNA(\d+)`/gm)].map((m) => Number(m[1]));
  if (!nums.length) nums = [...src.matchAll(/\bDNA(\d+)\b/g)].map((m) => Number(m[1]));
  if (!nums.length) {
    console.error(`no DNA rules found in ${RULES} — the build standard is unreadable`);
    process.exit(1);
  }
  return `\`DNA${Math.min(...nums)}\`–\`DNA${Math.max(...nums)}\``;
}
const DNA_RANGE = dnaRange();
const QA_LIST = `${QA_WIDTHS.slice(0, -1).join(', ')} and ${QA_WIDTHS.at(-1)}px`;

if (!existsSync(target)) mkdirSync(target, { recursive: true });

// ── the files ─────────────────────────────────────────────────────────────
const CLAUDE_MD = `# ${name}

> Built to Alex's design system. The rules are **not vendored here** — they are
> resolved live, so this project never drifts from a stale copy.

# DESIGN DNA

**Read before producing anything visual** — a page, a component, a scene, CSS,
tokens, an image — and before any art direction, palette, type scale, spacing
ramp, motion or composition decision.

1. \`${join(DNA_ROOT, 'TASTE.md')}\`
   — the manifest: operating rules, the two tiers, the Design Read, the dialect index.
2. \`${join(DNA_ROOT, '.claude', 'rules', 'design-dna.md')}\`
   — the build standard, ${DNA_RANGE}.
3. \`${join(DNA_ROOT, 'skills')}\` — load the skills the task actually touches.
4. Fallback if this machine has no working copy: ${REPO_URL}

**Say which path resolved, in one line, at the top of the report.**

## For scroll-driven or cinematic work

Load the **\`scroll-site\`** skill first. It carries the stack, the scaffold, the
concept gate and the definition of done.

## Stack

**The stack is the build plan's (\`DNA99\`)**: \`npm run plan -- <this project>\` in the
design_dna working copy writes \`build-plan.json\`. Native scroll by default; Lenis
only when the plan chose it (\`DNA90\`), then off under reduced motion, on one loop
with GSAP when GSAP is present.

## The concept gate

**\`BRIEF.md\` is complete before the first line of markup (\`DNA1\`).** An empty
section in it is an unfinished gate, not a detail to fill in later.

## Workflow

Seven stages, one artifact each, in \`dna/\` (setup copied the templates; an
unfilled template fails on purpose): requirements matrix → reference analysis →
images → section storyboard → implementation → visual QA → review. The stages,
what blocks and what is only diagnostic: \`${join(DNA_ROOT, 'WORKFLOW.md')}\`.

Implementation starts when, in the design_dna working copy,

    npm run workflow -- <project> --gate implementation

exits 0 (stages 1–4), where \`<project>\` is this folder. The build plan's
implementation gate runs the same check. The work is done when
\`--gate done\` exits 0 (stages 1–4, 6 and 7, no open defect).

## Creative resources and the creative mix

Before the storyboard, without waiting to be asked: search the central registry against
this brief — \`npm run resources -- --brief "<this folder>/BRIEF.md"\` in the design_dna
working copy (\`${join(DNA_ROOT, 'registry', 'README.md')}\`): component and motion
libraries, inspiration galleries, visual tools and the motion-techniques catalog, each
with licence and verification status. Read only the categories this project needs.
Name what earlier projects did that this one must not inherit, explore at least two
genuinely different directions, and record the chosen one with its rough mix (any share
may be 0) and every resource considered in \`dna/creative-mix.json\`:
DISCOVERED → EVALUATED → SELECTED / REJECTED → IMPLEMENTED (file) → VERIFIED (browser
evidence). Inspiration is not implementation; custom-built work is valid. Full procedure:
\`skills/design-dna\` Step 2c.

## Browser QA

Every page is checked in a real browser at ${QA_LIST}
(\`npm run gates\` captures each width). A width that was not checked is reported
as not verified, never as passed.

## Order of authority

Floors, outside the ranking: platform and safety rules; truth and access (contrast, provenance, reduced motion, keyboard and discoverability). An instruction that would break a floor is delivered without the defect, and the conflict is reported. The quality invariants of the central DNA describe defects: no brief, direction or reference outranks them; only an explicit user instruction can set one aside, named in the report.

1. Explicit user instructions
2. Approved client and business requirements
3. Project-specific art direction (this file, BRIEF.md, the approved storyboard)
4. Approved visual references — principles, not pixels, unless reproduction mode was explicitly requested
5. The project's brand / design system
6. Central Design DNA positions — the build standard, then the selected dialect
7. Optional external inspiration, plugins and component libraries — they bind nothing
8. Generic defaults

Full model: \`.claude/rules/design-dna.md\` §0, in the design_dna working copy.

## Working style

Never ask yes/no or confirmation questions to resolve taste — make the senior
call and note it in the report. Questions about **facts** — scope, content,
constraints, contradictions, missing assets — are expected. Three at most.

## Project direction

_A project direction is a brief executed inside the invariants, never instead of
them. Write it here: the business goal, the audience, what must not change._

TODO
`;

const BRIEF_MD = `# BRIEF — ${name}

The concept gate. **No markup exists before this file does (\`DNA1\`).** An empty
section is an unfinished gate.

---

## 1. Design Read

- **Deliverable / audience / family** —
- **Mandate** — REBRAND / REDESIGN / REFRESH (unstated defaults to REDESIGN)
- **Dialect** —
- **Dimensionality role** — MAIN / SUPPORT / ABSENT

The family is nameable and specific (\`DNA2\`). A library name is not a family.

## 2. The concept

_One sentence: what this page **is**, not what it contains._

## 3. The feeling curve (\`DNA29\`)

Emotion first, the thing on screen that causes it second. Two adjacent acts with
the same feeling means one of them is filler.

| # | Feeling | Caused by |
|---|---|---|
| 1 | | |
| 2 | | |
| 3 | | |

## 4. The peak (\`DNA28\`)

_The sentence a visitor would say to a friend. One per page. It gets the asset
budget, the silence in front of it, and the most scroll room._

## 5. Page grammar (\`DNA36\`)

_Filmic one-shot · chaptered editorial · live surface · continuous world ·
typographic poster · gallery · split stage · rhythmic cutlist · or a named new one._

**How it differs from the last build:**

## 6. The signature move (\`DNA37\`)

_One bespoke interaction, in a phrase. A parameter change to a known device is
not one._

## 7. Shot list (\`DNA27\`, \`DNA50\`)

Each act names its shot before its device.

| Act | Shot | Device | Viewport-heights |
|---|---|---|---|
| 1 | | | |
| 2 | | | |

## 8. Mobile shot list (\`DNA67\`, \`MJ8\`)

_Authored separately. Fewer acts, different devices, or no 3D at all._

## 9. Budget (\`DNA38\`, \`DNA72\`, \`DM3\`)

- Total viewport-heights —
- Total payload —
- Largest single asset —
- Frame budget —
- LCP target —

## 10. Assets (\`GI3\`, \`GI6\`)

_Real, licensed, or generated. Generated assets are never passed off as the real
item, premises or person, are disclosed as artwork, and carry provenance._

## 11. Claims ledger (\`CP1\`)

Every claim-shaped string — price, count, date, duration, guarantee, coverage,
superlative — with its source.

| Claim | Source | Date |
|---|---|---|
| | | |

## 12. Reference (\`DNA3\`)

_If a storyboard or reference image exists, it lives here and it is the primary
visual authority for composition, scale, lighting, spacing and hierarchy. It never
overrides contrast, the type floor, or provenance._
`;

const GITIGNORE = `node_modules/
dist/
build/
.cache/
*.log
.env
.env.*
.DS_Store
Thumbs.db
`;

// ── write ─────────────────────────────────────────────────────────────────
const written = [], skipped = [];

for (const [file, body] of [['CLAUDE.md', CLAUDE_MD], ['BRIEF.md', BRIEF_MD], ['.gitignore', GITIGNORE]]) {
  const path = join(target, file);
  if (existsSync(path)) { skipped.push(file); continue; }
  writeFileSync(path, body, 'utf8');
  written.push(file);
}

// ── the workflow templates → <project>/dna/ ───────────────────────────────
// Every template in workflow/templates/, so a template added there later is
// copied too. An existing file is never touched.
const templates = existsSync(TEMPLATES) ? readdirSync(TEMPLATES).filter((f) => f.endsWith('.json')).sort() : [];
if (templates.length) mkdirSync(join(target, 'dna'), { recursive: true });
for (const file of templates) {
  const path = join(target, 'dna', file);
  if (existsSync(path)) { skipped.push(`dna/${file}`); continue; }
  writeFileSync(path, readFileSync(join(TEMPLATES, file)));
  written.push(`dna/${file}`);
}

// ── plugin check ──────────────────────────────────────────────────────────
// What is installed is what the registry says is installed, at user scope, and
// what it provides is the skills found in its install path. Disabled means
// enabledPlugins in <config>/settings.json sets it to false.
function readJson(path) {
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return null; }
}
function skillsIn(installPath) {
  const out = new Set();
  if (!installPath || !existsSync(installPath)) return out;
  const roots = [].concat(readJson(join(installPath, '.claude-plugin', 'plugin.json'))?.skills ?? 'skills');
  for (const root of roots) {
    const dir = resolve(installPath, String(root));
    if (!existsSync(dir) || !statSync(dir).isDirectory()) continue;
    if (existsSync(join(dir, 'SKILL.md'))) { out.add(basename(dir)); continue; }
    for (const e of readdirSync(dir, { withFileTypes: true }))
      if (e.isDirectory() && existsSync(join(dir, e.name, 'SKILL.md'))) out.add(e.name);
  }
  return out;
}
function pluginRegistry() {
  const manifest = join(CONFIG, 'plugins', 'installed_plugins.json');
  const json = readJson(manifest);
  if (!json) return { manifest, plugins: null };
  const enabled = readJson(join(CONFIG, 'settings.json'))?.enabledPlugins || {};
  const plugins = [];
  for (const [id, entries] of Object.entries(json.plugins || {})) {
    const user = (entries || []).filter((e) => e?.scope === 'user');
    if (!user.length) continue;
    const skills = new Set(user.flatMap((e) => [...skillsIn(e.installPath)]));
    plugins.push({ id, skills, enabled: enabled[id] !== false, onDisk: user.some((e) => e.installPath && existsSync(e.installPath)) });
  }
  return { manifest, plugins };
}

const registry = pluginRegistry();
const stack = STACK.map((need) => {
  if (!registry.plugins) return { ...need, status: 'UNKNOWN', by: [] };
  const by = registry.plugins.filter((p) => p.skills.has(need.skill));
  const on = by.filter((p) => p.enabled);
  return { ...need, status: on.length ? 'ok' : by.length ? 'DISABLED' : 'MISSING', by: (on.length ? on : by).map((p) => p.id) };
});
const missing = stack.filter((s) => s.status === 'MISSING');
const disabled = stack.filter((s) => s.status === 'DISABLED');

// ── report ────────────────────────────────────────────────────────────────
console.log(`\ndesign system : ${DNA_ROOT}`);
console.log(`project       : ${target}`);
console.log(`build standard: ${DNA_RANGE.replace(/`/g, '')} (read from .claude/rules/design-dna.md)\n`);
console.log(`written : ${written.join(', ') || '(nothing — every file already existed)'}`);
if (skipped.length) console.log(`kept    : ${skipped.join(', ')} — already present, left untouched`);

console.log(`\nplugin stack (user scope, from ${registry.manifest}):`);
if (!registry.plugins) {
  console.log('  could not read the plugin registry — check the four by hand');
} else {
  for (const s of stack) {
    const via = s.by.length ? `via ${s.by.join(', ')}` : `no installed plugin ships the ${s.skill} skill`;
    console.log(`  ${s.status.padEnd(8)} ${s.skill.padEnd(20)} ${s.what.padEnd(34)} ${via}`);
  }
}

if (missing.length) {
  console.log('\ninstall the missing ones:');
  for (const market of [...new Set(missing.map((s) => s.market))]) console.log(`  /plugin marketplace add ${market}`);
  for (const s of missing) console.log(`  /plugin install ${s.install}`);
}
if (disabled.length) {
  console.log('\ninstalled but disabled (enabledPlugins in settings.json) — enable them in /plugin:');
  for (const s of disabled) console.log(`  ${s.by.join(', ')}`);
}

console.log(`
next:
  1. fill in BRIEF.md — it is the concept gate, and no markup exists before it does
  2. fill in dna/ (WORKFLOW.md); implementation starts when
     npm run workflow -- "${target}" --gate implementation   exits 0
  3. write the project direction at the bottom of CLAUDE.md
  4. load the scroll-site skill and build the static page first
`);
