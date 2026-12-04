#!/usr/bin/env node
/* The creative workflow validator (WORKFLOW.md).
 *
 *   npm run workflow -- <project> [--stage N[,M]] [--gate implementation|done] [--dir <dna-dir>] [--json]
 *
 *   --stage N        check one stage (1 requirements · 2 references · 3 images ·
 *                    4 composition: storyboard + creative mix · 6 visual QA · 7 review);
 *                    repeatable or comma-separated
 *   --gate implementation   stages 1–4 must have zero errors
 *   --gate done             stages 1–4, 6 and 7, no open defect, and no creative-mix
 *                           resource still "selected" for implementation
 *   --dir <path>     the artifact folder, if not <project>/dna (resolved from the cwd)
 *   --json           machine-readable result on stdout
 *
 * Without --stage or --gate every stage is checked. Exit 1 on any error; warnings
 * never fail. Checks structure and traceability, not taste. Creative-mix resource ids
 * resolve against the registry (lib/registry.mjs; DNA_REGISTRY_PATH overrides the file).
 * The validators live in lib/workflow.mjs. */
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { checkWorkflow, STAGES, GATES, ALL_STAGES } from './lib/workflow.mjs';
import { printFindings, exitCodeOf, errorsOf, warningsOf } from './lib/findings.mjs';

const argv = process.argv.slice(2);
const valued = new Set(['--stage', '--gate', '--dir']);
const all = (n) => argv.flatMap((a, i) => (a === n ? [String(argv[i + 1])] : []));
const usage = (msg) => {
  console.error(`${msg}\nusage: node workflow.mjs <project> [--stage N] [--gate implementation|done] [--dir <dna-dir>] [--json]`);
  process.exit(2);
};

const target = argv.find((a, i) => !a.startsWith('--') && !valued.has(argv[i - 1]));
if (!target) usage('no project given');
const root = resolve(target);
if (!existsSync(root) || !statSync(root).isDirectory()) usage(`not a directory: ${root}`);

const gate = all('--gate')[0] ?? null;
if (gate && !GATES[gate]) usage(`no gate named "${gate}" — implementation or done`);
const stages = all('--stage').flatMap((s) => s.split(',')).map((s) => Number(s.trim()));
for (const n of stages) if (!STAGES[n]) usage(`no stage ${n} — stages are 1–7`);
const onlyFive = stages.length > 0 && stages.every((n) => n === 5) && !gate;
const dnaDir = all('--dir')[0] ? resolve(all('--dir')[0]) : undefined;
const json = argv.includes('--json');

const result = onlyFive
  ? { root, dnaDir: dnaDir ?? resolve(root, 'dna'), gate, stages: {}, findings: [] }
  : await checkWorkflow(root, { dnaDir, stages, gate });
const code = exitCodeOf(result.findings);

if (json) {
  console.log(JSON.stringify({
    project: result.root, dna: result.dnaDir, gate,
    stages: Object.fromEntries(Object.entries(result.stages).map(([n, f]) => [n, { name: STAGES[n].name, artifact: STAGES[n].file, artifacts: STAGES[n].files ?? [STAGES[n].file], findings: f }])),
    errors: errorsOf(result.findings).length, warnings: warningsOf(result.findings).length,
    open: code === 0,
  }, null, 2));
} else {
  console.log(`workflow: ${result.root}`);
  console.log(`artifacts: ${result.dnaDir}`);
  if (onlyFive) console.log('\nstage 5 (implementation) has no artifact of its own; it opens when --gate implementation passes.');
  for (const n of ALL_STAGES) {
    if (!result.stages[n]) continue;
    printFindings(result.stages[n], { title: `stage ${n} · ${STAGES[n].name} — ${(STAGES[n].files ?? [STAGES[n].file]).join(' + ')}` });
  }
  if (gate) console.log(`\n${gate} gate: ${code ? 'CLOSED' : 'OPEN'} (stages ${GATES[gate].join(', ')})`);
  else if (!onlyFive) console.log(`\n${errorsOf(result.findings).length} error(s), ${warningsOf(result.findings).length} warning(s) across ${Object.keys(result.stages).length} stage(s)`);
}
process.exit(code);
