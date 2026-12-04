#!/usr/bin/env node
/* The motion-techniques catalog (external/motion-techniques) is reference
 * material: this test keeps every entry honest and the catalog discoverable.
 *
 *   npm run test:motion-catalog
 *
 * Each entry must carry its source, the commit it was read at, a demo status
 * that says what was actually seen, its licence and whether code may be copied,
 * and every section an agent needs before offering it — mobile, accessibility,
 * the reduced-motion fallback. The catalog must be reachable from TECHNIQUES.md,
 * the motion-judgment routing table and the motion-designer agent, and must
 * never read as a mandatory system. */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CAT = join(ROOT, 'external', 'motion-techniques');
let failures = 0;
const check = (c, m) => { console.log(`${c ? '\x1b[32m✓' : '\x1b[31m✗'}\x1b[0m ${m}`); if (!c) failures++; };

const KEYS = ['id', 'name', 'repo', 'commit', 'demo', 'demo_verified', 'stack', 'licence', 'copy_allowed', 'complexity', 'gsap_compatible', 'tags', 'evidence_level'];
const LEVELS = ['working-source', 'live-demo', 'local-poc', 'research-only', 'unlicensed-reference'];
const SECTIONS = ['How it works', 'Use when', 'Do not use when', 'Performance', 'Mobile', 'Accessibility', 'Reduced-motion fallback', 'Licence and attribution', 'Implementation notes'];

function frontMatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const out = {};
  let key = null;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-z_]+):\s*(.*)$/);
    if (kv) { key = kv[1]; out[key] = kv[2].replace(/\s+#.*$/, '').trim(); }
    else if (key && /^\s+-\s+/.test(line)) out[key] = (out[key] ? out[key] + ' ' : '') + line.trim();
  }
  return out;
}

const files = existsSync(join(CAT, 'techniques')) ? readdirSync(join(CAT, 'techniques')).filter((f) => f.endsWith('.md')).sort() : [];
check(files.length >= 9, `the catalog holds at least nine techniques (${files.length})`);

for (const f of files) {
  const text = readFileSync(join(CAT, 'techniques', f), 'utf8');
  const fm = frontMatter(text);
  if (!fm) { check(false, `${f}: front matter present`); continue; }
  const missing = KEYS.filter((k) => !(k in fm) || fm[k] === '' || fm[k] === '""');
  check(!missing.length, `${f}: front matter complete${missing.length ? ' — missing ' + missing.join(', ') : ''}`);
  check(fm.id && f.startsWith(fm.id.replace(/^"|"$/g, '')), `${f}: id matches the file name`);
  const repoOk = /^"?https:\/\/(github\.com|gitlab\.com|codeberg\.org)\//.test(fm.repo || '') || /^"?none/i.test(fm.repo || '');
  check(repoOk, `${f}: repo is a real source URL or an explicit "none"`);
  check(/^"?(yes|attribution|no)\b/.test(fm.copy_allowed || ''), `${f}: copy_allowed is yes / attribution / no`);
  check(/^"?(low|medium|high)\b/.test(fm.complexity || ''), `${f}: complexity is low / medium / high`);
  const level = (fm.evidence_level || '').replace(/^"|"$/g, '');
  check(LEVELS.includes(level), `${f}: evidence_level is one of ${LEVELS.join(' / ')} (${level || 'missing'})`);
  if (level === 'unlicensed-reference') check(/^"?no/.test(fm.copy_allowed || ''), `${f}: an unlicensed reference is copy_allowed: no`);
  if (/^"?(none|unlicensed|all rights reserved)|study only/i.test(fm.licence || '')) check(/^"?no\b/.test(fm.copy_allowed || ''), `${f}: an unlicensed source is marked copy_allowed: no`);
  const heads = [...text.matchAll(/^##\s+(.+)$/gm)].map((m) => m[1].trim());
  const absent = SECTIONS.filter((s) => !heads.some((h) => h.toLowerCase().startsWith(s.toLowerCase())));
  check(!absent.length, `${f}: every section an agent needs is present${absent.length ? ' — missing ' + absent.join(', ') : ''}`);
  const latest = text.split('\n').filter((l) => /@latest/.test(l) && !/(never|not|no |avoid|instead|floating|unpinned|don't|do not)/i.test(l));
  check(!latest.length, `${f}: no instruction to load anything @latest${latest.length ? ' — ' + latest[0].trim().slice(0, 80) : ''}`);
}

const readme = existsSync(join(CAT, 'README.md')) ? readFileSync(join(CAT, 'README.md'), 'utf8') : '';
check(!!readme, 'external/motion-techniques/README.md exists');
for (const f of files) check(readme.includes(`techniques/${f}`), `README indexes ${f}`);
check(/not a (mandatory|required)|never mandatory|optional/i.test(readme), 'README states the catalog is optional reference material');
check(/two|2\b/.test(readme) && /reduced.motion/i.test(readme) && /mobile/i.test(readme), 'README carries the offer rule: up to two, each with mobile and reduced-motion answers');
check(existsSync(join(CAT, 'PROVENANCE.md')), 'PROVENANCE.md exists');
check(LEVELS.every((l) => readme.includes(l)), 'README explains every evidence level');
check(/not a production-readiness claim/i.test(readme), 'README says a listing is not a production-readiness claim');

const link = 'external/motion-techniques';
check(readFileSync(join(ROOT, 'TECHNIQUES.md'), 'utf8').includes(link), 'TECHNIQUES.md links the catalog');
check(readFileSync(join(ROOT, 'skills', 'motion-judgment', 'SKILL.md'), 'utf8').includes('motion-techniques'), 'motion-judgment routing reaches the catalog');
check(readFileSync(join(ROOT, 'agents', 'motion-designer.md'), 'utf8').includes('motion-techniques'), 'the motion-designer agent knows the catalog');
check(readFileSync(join(ROOT, 'external', 'README.md'), 'utf8').includes('motion-techniques'), 'external/README.md lists the catalog');

console.log(failures ? `\n\x1b[31m${failures} failed\x1b[0m` : '\nall passed');
process.exit(failures ? 1 : 0);
