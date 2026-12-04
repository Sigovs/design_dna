#!/usr/bin/env node
/* Regression tests for the resource registry (lib/registry.mjs, resources.mjs,
 * registry/README.md).
 *
 *   node gates/test/registry.test.mjs
 *
 * The registry is two sources — registry/resources.json and the motion techniques
 * read live from external/motion-techniques — so these tests run on fixtures of both
 * and never depend on the real content (written elsewhere). What must never happen:
 * an id used in both sources passing, a value outside its enum passing, a non-https
 * url or a missing verification date passing, an unverified resource failing the
 * check (it is a warning), or search hiding a whole category behind another one.
 * When registry/resources.json exists, the real registry must have zero errors. */
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { loadRegistry, validateRegistry, search, parseFrontMatter, tokenize, REMINDER } from '../../lib/registry.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
delete process.env.DNA_REGISTRY_PATH;
delete process.env.DNA_TECHNIQUES_DIR;
let failures = 0, count = 0;
const check = (name, cond, detail = '') => {
  count++;
  if (cond) console.log(`\x1b[32m✓\x1b[0m ${name}`);
  else { failures++; console.log(`\x1b[31m✗\x1b[0m ${name}${detail ? `\n    ${detail}` : ''}`); }
};
const errs = (f) => f.filter((x) => x.severity === 'error');
const hasRule = (f, rule, sev) => f.some((x) => x.rule === rule && (!sev || x.severity === sev));
const brief = (f) => f.map((x) => `${x.severity}:${x.rule}`).join(', ') || 'none';
const wellFormed = (f) => errs(f).every((x) => x.evidence && x.location && x.fix);
const clone = (o) => JSON.parse(JSON.stringify(o));

const dirs = [];
function fixture(files = {}) {
  const d = mkdtempSync(join(tmpdir(), 'registry-'));
  dirs.push(d);
  for (const [rel, body] of Object.entries(files)) {
    if (body === undefined) continue;
    const p = join(d, rel);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, typeof body === 'string' ? body : JSON.stringify(body, null, 2));
  }
  return d;
}

/* ── fixtures ────────────────────────────────────────────────────────────── */
const resource = (id, o = {}) => ({
  id, name: `Resource ${id}`, category: 'component-library', group: 'react components', url: `https://example.com/${id}`, repo: `https://github.com/example/${id}`, version: '2.1.0', kind: 'implementation',
  license: { spdx: 'MIT', summary: 'MIT', commercialUse: 'allowed', attribution: 'not-required', paidTier: null, source: `https://github.com/example/${id}/blob/main/LICENSE` },
  delivery: 'npm package', frameworks: ['react'], requires: 'react 18+', projectTypes: ['marketing site', 'dashboard'], useFor: ['accessible dialogs and menus'], avoidWhen: ['static html pages'],
  performance: 'tree-shakable', accessibility: 'WAI-ARIA patterns, keyboard tested', mobile: 'touch targets 44px',
  mcp: { available: false, evidence: null }, verification: { status: 'verified', checkedAt: '2026-12-03', method: 'installed and ran the docs examples', notes: '' }, tags: ['ui', 'dialog', 'menu'], ...o,
});
const RESOURCES = {
  version: 1, updated: '2026-12-03', resources: [
    resource('headless-kit'),
    resource('gallery-one', { category: 'inspiration-gallery', group: 'award galleries', kind: 'inspiration', frameworks: [], useFor: ['scroll storytelling references', 'automotive landing pages'], tags: ['inspiration', 'scroll', 'automotive'],
      license: { spdx: null, summary: 'browse only; screenshots for internal moodboards', commercialUse: 'unknown', attribution: 'unknown', paidTier: null, source: 'https://example.com/terms' } }),
    resource('tween-engine', { category: 'motion-library', group: 'tween engines', frameworks: ['vanilla'], useFor: ['scroll-linked timelines', 'reveal choreography'], tags: ['motion', 'scroll', 'timeline'],
      mcp: { available: 'unverified', evidence: null } }),
  ],
};
const TECH = (id, o = {}) => {
  const fm = { id, name: `Technique ${id}`, repo: `https://github.com/example/${id}`, commit: 'abc1234   # 2026-12-01', demo: `https://example.com/${id}`,
    demo_verified: '"2026-12-03 renders (HTTP 200, 0 console errors)"', stack: '"vanilla HTML/CSS/JS, gsap 3.15.0"', licence: 'MIT', copy_allowed: 'attribution', complexity: 'low',
    tags: '[scroll, clip-path, reveal]', ...o };
  return `---\n${Object.entries(fm).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}: ${v}`).join('\n')}\n---\n\n# ${id}\n\n## Use when\n\n- a gallery of still photographs entering for the first time,\n  one at a time\n- a chapter title used as scenery\n\n## Do not use when\n\n- every image on the page\n\n## Mobile\n\n- shorter travel at 390\n\n## Accessibility\n\n- nothing hidden from assistive tech\n`;
};
const valid = () => fixture({
  'resources.json': RESOURCES,
  'techniques/01-squeegee.md': TECH('01-squeegee'),
  'techniques/02-study-only.md': TECH('02-study-only', { licence: '"none — study only"', copy_allowed: 'no', tags: '[webgl, cursor, mask]', demo_verified: '"2026-12-03 not verified: HTTP 403"' }),
});
const load = (d, o = {}) => loadRegistry({ root: d, resourcesPath: join(d, 'resources.json'), techniquesDir: join(d, 'techniques'), ...o });

/* ── front matter ────────────────────────────────────────────────────────── */
{
  const fm = parseFrontMatter('---\nid: 07-x\ncommit: 5e6c35f   # 2026-11-03\nlicence: "MIT — README only"   # trailing\ncopy_allowed: "attribution — keep notices"\ntags: [drag, "inertia", gsap]\nrunners_up:\n  - https://github.com/a/b\n  - https://github.com/c/d\nempty:\n---\nbody');
  check('front matter · a comment after an unquoted value is stripped', fm.commit === '5e6c35f');
  check('front matter · a quoted value keeps its text and drops the trailing comment', fm.licence === 'MIT — README only' && fm.copy_allowed.startsWith('attribution'));
  check('front matter · inline and indented lists become arrays', JSON.stringify(fm.tags) === '["drag","inertia","gsap"]' && fm.runners_up.length === 2);
  check('front matter · a file without front matter is null', parseFrontMatter('# no front matter') === null);
}

/* ── loading and validation ──────────────────────────────────────────────── */
{
  const d = valid();
  const reg = load(d);
  const f = validateRegistry(reg);
  check('valid fixture · both sources load (3 resources + 2 techniques)', reg.resources.length === 5 && reg.byId.has('headless-kit') && reg.byId.has('01-squeegee'), reg.resources.map((r) => r.id).join(', '));
  check('valid fixture · zero errors', errs(f).length === 0, brief(f));
  check('valid fixture · an unverified technique is a warning, not an error', hasRule(f, 'registry.unverified', 'warning'));
  const t = reg.byId.get('01-squeegee');
  check('technique · category motion-technique, kind implementation when copy is allowed with attribution', t.category === 'motion-technique' && t.kind === 'implementation' && t.license.commercialUse === 'allowed-with-conditions' && t.license.attribution === 'required' && t.license.spdx === 'MIT');
  check('technique · entry is the file path; useFor and avoidWhen come from its sections', t.entry.endsWith('techniques/01-squeegee.md') && t.useFor.length === 2 && /one at a time/.test(t.useFor[0]) && t.avoidWhen.length === 1, JSON.stringify([t.entry, t.useFor, t.avoidWhen]));
  check('technique · verification read from demo_verified (date + status)', t.verification.status === 'verified' && t.verification.checkedAt === '2026-12-03');
  const s = reg.byId.get('02-study-only');
  check('technique · copy_allowed no → inspiration with restricted commercial use', s.kind === 'inspiration' && s.license.commercialUse === 'restricted' && s.verification.status === 'unverified');
}
{
  const dup = fixture({ 'resources.json': { ...RESOURCES, resources: [...RESOURCES.resources, resource('01-squeegee')] }, 'techniques/01-squeegee.md': TECH('01-squeegee') });
  const f = validateRegistry(load(dup));
  check('duplicate id across resources.json and the techniques is an error', hasRule(f, 'registry.duplicate-id', 'error') && wellFormed(f), brief(f));
  const dup2 = fixture({ 'resources.json': { ...RESOURCES, resources: [...RESOURCES.resources, resource('headless-kit')] }, 'techniques/.keep': '' });
  check('duplicate id inside resources.json is an error', hasRule(validateRegistry(load(dup2)), 'registry.duplicate-id', 'error'));
}
{
  const bad = (mut) => { const doc = clone(RESOURCES); mut(doc.resources[0]); const d = fixture({ 'resources.json': doc, 'techniques/.keep': '' }); return validateRegistry(load(d)); };
  check('bad enum · kind outside implementation|inspiration|both is an error', hasRule(bad((r) => { r.kind = 'library'; }), 'registry.bad-enum', 'error'));
  check('bad enum · license.commercialUse outside its list is an error', hasRule(bad((r) => { r.license.commercialUse = 'free'; }), 'registry.bad-enum', 'error'));
  check('bad enum · license.attribution outside its list is an error', hasRule(bad((r) => { r.license.attribution = 'nice to have'; }), 'registry.bad-enum', 'error'));
  check('bad enum · mcp.available "yes" is an error', hasRule(bad((r) => { r.mcp.available = 'yes'; }), 'registry.bad-enum', 'error'));
  check('bad enum · verification.status outside its list is an error', hasRule(bad((r) => { r.verification.status = 'done'; }), 'registry.bad-enum', 'error'));
  check('an http url is an error', hasRule(bad((r) => { r.url = 'http://example.com'; }), 'registry.url-not-https', 'error'));
  check('an http repo is an error', hasRule(bad((r) => { r.repo = 'http://github.com/x'; }), 'registry.url-not-https', 'error'));
  check('verification.checkedAt missing is an error', hasRule(bad((r) => { delete r.verification.checkedAt; }), 'registry.missing-checked-at', 'error'));
  const missing = bad((r) => { delete r.useFor; r.name = ''; delete r.license.source; });
  check('missing required fields are errors (one per field)', errs(missing).filter((e) => e.rule === 'registry.missing-field').length === 3 && wellFormed(missing), brief(missing));
  check('repo and version may be null', errs(bad((r) => { r.repo = null; r.version = null; })).length === 0);
  check('mcp.available true without evidence is a warning', hasRule(bad((r) => { r.mcp = { available: true, evidence: null }; }), 'registry.mcp-no-evidence', 'warning') && errs(bad((r) => { r.mcp = { available: true, evidence: null }; })).length === 0);
  check('an inaccessible resource is a warning', hasRule(bad((r) => { r.verification.status = 'inaccessible'; }), 'registry.unverified', 'warning'));
}
{
  const d = fixture({ 'techniques/01-squeegee.md': TECH('01-squeegee') });
  const quiet = loadRegistry({ root: d, techniquesDir: join(d, 'techniques') });
  check('no registry/resources.json at the default path is a warning (the techniques still load)', hasRule(quiet.problems, 'registry.missing-file', 'warning') && quiet.resources.length === 1 && errs(validateRegistry(quiet)).length === 0);
  const named = loadRegistry({ root: d, resourcesPath: join(d, 'nope.json'), techniquesDir: join(d, 'techniques') });
  check('a resourcesPath that was named but does not exist is an error', hasRule(named.problems, 'registry.missing-file', 'error'));
  const broken = fixture({ 'resources.json': '{ "version": 1, ', 'techniques/.keep': '' });
  check('invalid JSON is an error', hasRule(validateRegistry(load(broken)), 'registry.invalid-json', 'error'));
  const v2 = fixture({ 'resources.json': { ...RESOURCES, version: 2 }, 'techniques/.keep': '' });
  check('a version other than 1 is an error', hasRule(validateRegistry(load(v2)), 'registry.version', 'error'));
  const nofm = fixture({ 'resources.json': RESOURCES, 'techniques/03-loose.md': '# no front matter' });
  check('a technique file without front matter is an error', hasRule(validateRegistry(load(nofm)), 'registry.technique-front-matter', 'error'));
  process.env.DNA_REGISTRY_PATH = join(valid(), 'resources.json');
  const viaEnv = loadRegistry({ root: d, techniquesDir: join(d, 'techniques') });
  delete process.env.DNA_REGISTRY_PATH;
  check('DNA_REGISTRY_PATH selects the resources file', viaEnv.byId.has('headless-kit'));
}

/* ── search ──────────────────────────────────────────────────────────────── */
{
  const reg = load(valid());
  const s = search(reg, { query: 'scroll reveal' });
  const cats = s.categories.map((g) => g.category);
  check('search · results are grouped by category, every matching category present', cats.includes('motion-technique') && cats.includes('motion-library') && cats.includes('inspiration-gallery'), cats.join(', '));
  check('search · a technique is found by tag', s.categories.find((g) => g.category === 'motion-technique')?.results[0]?.resource.id === '01-squeegee');
  check('search · the best match leads its category and categories are ordered by their best score', s.categories[0].results[0].score >= s.categories[s.categories.length - 1].results[0].score);
  check('search · deterministic (same input, same output)', JSON.stringify(search(reg, { query: 'scroll reveal' }).results.map((r) => r.resource.id)) === JSON.stringify(s.results.map((r) => r.resource.id)));
  check('search · a tag filter narrows to resources carrying it', search(reg, { tags: ['webgl'] }).results.map((r) => r.resource.id).join() === '02-study-only');
  check('search · category and kind filters', search(reg, { category: 'motion-technique', kind: 'inspiration' }).results.map((r) => r.resource.id).join() === '02-study-only');
  check('search · limit caps each category, total keeps the count', (() => { const x = search(reg, { category: 'motion-technique', limit: 1 }); return x.total === 2 && x.categories[0].results.length === 1 && x.categories[0].total === 2; })());
  check('search · no query lists everything that passes the filters', search(reg, {}).total === 5);
  check('search · brief text is tokenised and scored like a query', search(reg, { brief: 'An automotive landing page for a dealer.' }).results[0]?.resource.id === 'gallery-one');
  check('search · words that match nothing return nothing', search(reg, { query: 'zzzz qqqq' }).total === 0);
  check('tokenize · hyphenated words keep the whole and the parts; stop words drop', ['clip-path', 'clip', 'path'].every((t) => tokenize('the clip-path reveal').includes(t)) && !tokenize('the clip-path').includes('the'));
}

/* ── the CLI ─────────────────────────────────────────────────────────────── */
{
  const cli = (args, env = {}) => spawnSync(process.execPath, [join(ROOT, 'resources.mjs'), ...args], { encoding: 'utf8', env: { ...process.env, ...env } });
  const d = valid();
  const env = { DNA_REGISTRY_PATH: join(d, 'resources.json'), DNA_TECHNIQUES_DIR: join(d, 'techniques') };
  const ok = cli(['--check'], env);
  check('CLI · --check on a valid registry exits 0', ok.status === 0 && /0 errors/.test(ok.stdout), `exit ${ok.status}\n${ok.stdout.slice(-400)}${ok.stderr}`);
  const dupDir = fixture({ 'resources.json': { ...RESOURCES, resources: [...RESOURCES.resources, resource('01-squeegee')] }, 'techniques/01-squeegee.md': TECH('01-squeegee') });
  const bad = cli(['--check', '--json'], { DNA_REGISTRY_PATH: join(dupDir, 'resources.json'), DNA_TECHNIQUES_DIR: join(dupDir, 'techniques') });
  let pj = null; try { pj = JSON.parse(bad.stdout); } catch { /* checked below */ }
  check('CLI · --check with a duplicate id exits 1 (and --json names the rule)', bad.status === 1 && pj && pj.findings.some((x) => x.rule === 'registry.duplicate-id'), `exit ${bad.status}`);
  const flags = cli(['--check', '--registry', join(dupDir, 'resources.json'), '--techniques', join(dupDir, 'techniques')]);
  check('CLI · --registry / --techniques select the sources', flags.status === 1);
  const txt = cli(['--query', 'scroll reveal'], env);
  check('CLI · default output groups by category and ends with the creative-mix reminder', txt.status === 0 && /motion-technique — /.test(txt.stdout) && /inspiration-gallery — /.test(txt.stdout) && txt.stdout.includes(REMINDER), txt.stdout.slice(0, 400));
  check('CLI · each match shows kind, licence + commercial use, frameworks, verification and a use-for line', /implementation · MIT · commercial use allowed-with-conditions · attribution required · gsap, vanilla · verified/.test(txt.stdout) && /use for: /.test(txt.stdout), txt.stdout.slice(0, 600));
  const js = cli(['--query', 'dialog', '--json'], env);
  let pjs = null; try { pjs = JSON.parse(js.stdout); } catch { /* */ }
  check('CLI · --json search is machine-readable', js.status === 0 && pjs && pjs.categories[0].results[0].id === 'headless-kit' && pjs.reminder === REMINDER);
  const brief = fixture({ 'BRIEF.md': '# Brief\nA scroll-led automotive landing page.' });
  const b = cli(['--brief', join(brief, 'BRIEF.md'), '--json'], env);
  let pb = null; try { pb = JSON.parse(b.stdout); } catch { /* */ }
  check('CLI · --brief feeds the brief into the search', b.status === 0 && pb && pb.tokens.includes('automotive') && pb.total > 0);
  const id = cli(['--id', '01-squeegee'], env);
  let rec = null; try { rec = JSON.parse(id.stdout); } catch { /* */ }
  check('CLI · --id prints the full record', id.status === 0 && rec && rec.id === '01-squeegee' && rec.license && rec.entry && rec.origin);
  check('CLI · --id with an unknown id exits 1', cli(['--id', 'nope'], env).status === 1);
  check('CLI · an unknown flag is a usage error (exit 2)', cli(['--frobnicate'], env).status === 2);
  check('CLI · a bad --kind is a usage error (exit 2)', cli(['--kind', 'library'], env).status === 2);
  check('CLI · a --brief file that does not exist is a usage error (exit 2)', cli(['--brief', join(brief, 'nope.md')], env).status === 2);
}

/* ── the real sources ────────────────────────────────────────────────────── */
{
  const techDir = join(ROOT, 'external', 'motion-techniques', 'techniques');
  if (existsSync(techDir)) {
    const reg = loadRegistry({ resourcesPath: join(ROOT, 'registry', 'resources.json'), techniquesDir: techDir });
    const t = reg.resources.filter((r) => r.category === 'motion-technique');
    const tf = validateRegistry({ ...reg, problems: reg.problems.filter((p) => p.rule !== 'registry.missing-file'), resources: t });
    check(`real · the ${t.length} motion techniques load with zero errors`, t.length > 0 && errs(tf).length === 0, brief(errs(tf)));
  }
  const real = join(ROOT, 'registry', 'resources.json');
  if (existsSync(real)) {
    const f = validateRegistry(loadRegistry({ resourcesPath: real }));
    check('real · registry/resources.json + the techniques have zero errors', errs(f).length === 0, errs(f).slice(0, 8).map((e) => `${e.rule} ${e.location}: ${e.message}`).join('\n    '));
  } else console.log('  (registry/resources.json does not exist yet — the real-registry check is skipped)');
}

for (const d of dirs) rmSync(d, { recursive: true, force: true });
console.log(failures ? `\n${failures} of ${count} failed` : `\nall ${count} passed`);
process.exit(failures ? 1 : 0);
