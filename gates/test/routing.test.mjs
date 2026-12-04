#!/usr/bin/env node
/* Resource discovery has to survive a fresh session, a new project and a delegated
 * agent — none of which see the chat that introduced it. So it is checked where
 * those actually read: the entry skill, the agents, the motion routing table, the
 * SessionStart hook, the CLAUDE.md that setup writes, and the registry CLI itself
 * run against a brief that names no library.
 *
 *   npm run test:routing
 */
import { readFileSync, mkdtempSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
let failures = 0;
const check = (c, m) => { console.log(`${c ? '\x1b[32m✓' : '\x1b[31m✗'}\x1b[0m ${m}`); if (!c) failures++; };
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

/* every surface an agent loads must lead to the registry and the creative mix */
const surfaces = {
  'skills/design-dna/SKILL.md': ['npm run resources', 'dna/creative-mix.json', 'Step 2c', 'INSPIRATION'],
  'agents/designer.md': ['creative-mix.json', 'Step 2c', 'IMPLEMENTED'],
  'agents/art-director.md': ['npm run resources', 'creative-mix.json', 'two'],
  'agents/motion-designer.md': ['npm run resources', 'creative-mix.json', 'motion-technique'],
  'skills/motion-judgment/SKILL.md': ['npm run resources', 'motion-techniques'],
  'TECHNIQUES.md': ['registry/README.md', 'npm run resources'],
  'CLAUDE.md': ['npm run resources', 'Step 2c'],
  'AGENTS.md': ['npm run resources', 'Step 2c'],
  'WORKFLOW.md': ['creative-mix.json'],
  'hooks/design-dna-gate.mjs': ['npm run resources', 'creative-mix.json'],
  'setup.mjs': ['npm run resources', 'creative-mix.json'],
};
for (const [file, needles] of Object.entries(surfaces)) {
  const text = existsSync(join(ROOT, file)) ? read(file) : '';
  const missing = needles.filter((n) => !text.includes(n));
  check(!missing.length, `${file} routes to discovery${missing.length ? ' — missing: ' + missing.join(', ') : ''}`);
}
check(existsSync(join(ROOT, 'registry', 'README.md')) && existsSync(join(ROOT, 'registry', 'resources.json')), 'the registry and its README exist');
check(read('package.json').includes('"resources"'), 'package.json exposes npm run resources');

/* no surface makes a library or a share mandatory */
for (const f of ['skills/design-dna/SKILL.md', 'agents/designer.md', 'agents/art-director.md', 'hooks/design-dna-gate.mjs']) {
  check(/may be 0|0%|any share|never .*quota|not .*quota|Selection, never quota|never from randomness or quota|never included to fill/i.test(read(f)), `${f} says a share may be 0 / no quota`);
}

/* a fresh project, set up the standard way, carries everything a new session needs */
const tmp = mkdtempSync(join(tmpdir(), 'dna-fresh-'));
const proj = join(tmp, 'fresh');
const s = spawnSync(process.execPath, ['setup.mjs', proj, 'Fresh Test'], { cwd: ROOT, encoding: 'utf8' });
check(s.status === 0, `setup.mjs runs on a new folder (exit ${s.status})`);
const claude = existsSync(join(proj, 'CLAUDE.md')) ? readFileSync(join(proj, 'CLAUDE.md'), 'utf8') : '';
check(claude.includes('npm run resources') && claude.includes('creative-mix.json'), "the project's CLAUDE.md names the registry search and the creative mix");
check(existsSync(join(proj, 'dna', 'creative-mix.json')), 'setup copies the creative-mix template into dna/');

/* the SessionStart hook, run for that project, injects the discovery step */
const ev = JSON.stringify({ hook_event_name: 'SessionStart', cwd: proj, source: 'startup' });
const h = spawnSync(process.execPath, ['hooks/design-dna-gate.mjs'], { cwd: ROOT, input: ev, encoding: 'utf8' });
let ctx = '';
try { ctx = JSON.parse(h.stdout).hookSpecificOutput.additionalContext; } catch {}
check(/RESOURCES \+ CREATIVE MIX/.test(ctx) && ctx.includes('npm run resources'), 'a fresh session in the project is told to search the registry');

/* a brief that names no library still surfaces relevant categories */
writeFileSync(join(proj, 'BRIEF.md'), '# Brief\nA boutique hotel on the coast wants an editorial booking site: large photography, calm typography, a gallery of rooms, a map of the area and a booking form. Mobile first.\n');
const r = spawnSync(process.execPath, ['resources.mjs', '--brief', join(proj, 'BRIEF.md'), '--json'], { cwd: ROOT, encoding: 'utf8' });
let res = null; try { res = JSON.parse(r.stdout); } catch {}
const flat = res ? JSON.stringify(res) : '';
check(r.status === 0 && !!res, `npm run resources -- --brief works on a brief that names no library (exit ${r.status})`);
check(/inspiration|style-reference/.test(flat), 'the brief surfaces design inspiration');
check(/map/i.test(flat), 'the brief surfaces the map resource for "a map of the area"');

rmSync(tmp, { recursive: true, force: true });
console.log(failures ? `\n\x1b[31m${failures} failed\x1b[0m` : '\nall passed');
process.exit(failures ? 1 : 0);
