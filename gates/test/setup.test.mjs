#!/usr/bin/env node
/* Regression tests for setup.mjs — the project scaffold.
 *
 *   node gates/test/setup.test.mjs
 *
 * What setup must never do: overwrite a file, quote a rule range that is not the
 * build standard's real one, call a plugin missing that the registry says is
 * installed (or installed when the registry says it is not), or skip the
 * workflow templates. Runs against temp folders and fake plugin registries
 * (CLAUDE_CONFIG_DIR); one check reads this machine's real registry when present.
 */
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { readBrief } from '../../lib/build-plan.mjs';
import { QA_WIDTHS } from '../../lib/viewports.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
let failures = 0, count = 0;
const check = (name, cond, detail = '') => {
  count++;
  if (cond) console.log(`\x1b[32m✓\x1b[0m ${name}`);
  else { failures++; console.log(`\x1b[31m✗\x1b[0m ${name}${detail ? `\n    ${detail}` : ''}`); }
};
const dirs = [];
const tmp = (p) => { const d = mkdtempSync(join(tmpdir(), p)); dirs.push(d); return d; };
const write = (p, body) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, typeof body === 'string' ? body : JSON.stringify(body, null, 2)); };
const setup = (target, env = {}) => spawnSync(process.execPath, [join(ROOT, 'setup.mjs'), target, 'Test Project'], { encoding: 'utf8', env: { ...process.env, ...env } });
const line = (out, skill) => out.split(/\r?\n/).find((l) => new RegExp(`^\\s+\\S+\\s+${skill}\\s`).test(l)) || '';

/* a fake Claude config: registry + plugin folders + settings */
function fakeConfig({ plugins = {}, enabled = {} } = {}) {
  const cfg = tmp('setup-cfg-');
  const registry = { version: 2, plugins: {} };
  for (const [id, { scope = 'user', skills = [], pluginJson = { skills: './skills/' } }] of Object.entries(plugins)) {
    const installPath = join(cfg, 'plugins', 'cache', id.replace(/[@/]/g, '_'), '1.0.0');
    if (pluginJson) write(join(installPath, '.claude-plugin', 'plugin.json'), pluginJson);
    for (const s of skills) write(join(installPath, 'skills', s, 'SKILL.md'), `# ${s}`);
    registry.plugins[id] = [{ scope, installPath, version: '1.0.0' }];
  }
  write(join(cfg, 'plugins', 'installed_plugins.json'), registry);
  write(join(cfg, 'settings.json'), { enabledPlugins: enabled });
  return cfg;
}

const CANONICAL = `## Order of authority

Floors, outside the ranking: platform and safety rules; truth and access (contrast, provenance, reduced motion, keyboard and discoverability). An instruction that would break a floor is delivered without the defect, and the conflict is reported. The quality invariants of the central DNA describe defects: no brief, direction or reference outranks them; only an explicit user instruction can set one aside, named in the report.

1. Explicit user instructions
2. Approved client and business requirements
3. Project-specific art direction (this file, BRIEF.md, the approved storyboard)
4. Approved visual references — principles, not pixels, unless reproduction mode was explicitly requested
5. The project's brand / design system
6. Central Design DNA positions — the build standard, then the selected dialect
7. Optional external inspiration, plugins and component libraries — they bind nothing
8. Generic defaults

Full model: \`.claude/rules/design-dna.md\` §0, in the design_dna working copy.`;

const TEMPLATES = readdirSync(join(ROOT, 'workflow', 'templates')).filter((f) => f.endsWith('.json'));

/* ── files, templates, no overwrite ──────────────────────────────────────── */
{
  const cfg = fakeConfig();
  const target = join(tmp('setup-proj-'), 'site');
  const r1 = setup(target, { CLAUDE_CONFIG_DIR: cfg });
  check('setup exits 0', r1.status === 0, r1.stderr);
  for (const f of ['CLAUDE.md', 'BRIEF.md', '.gitignore']) check(`writes ${f}`, existsSync(join(target, f)));
  check('there are workflow templates to copy', TEMPLATES.length >= 4, TEMPLATES.join(', '));
  for (const f of TEMPLATES) check(`copies workflow/templates/${f} into dna/`, existsSync(join(target, 'dna', f))
    && readFileSync(join(target, 'dna', f), 'utf8') === readFileSync(join(ROOT, 'workflow', 'templates', f), 'utf8'));

  const claude = readFileSync(join(target, 'CLAUDE.md'), 'utf8');
  const brief = readBrief(target);
  check('the BRIEF.md it writes is recognised as an unfilled template', brief.exists && brief.total > 0 && brief.empty.length === brief.total, JSON.stringify(brief.empty));

  /* the rule range: computed independently from the build standard */
  const rules = readFileSync(join(ROOT, '.claude', 'rules', 'design-dna.md'), 'utf8');
  const defined = [...rules.matchAll(/^\*\*`DNA(\d+)`/gm)].map((m) => Number(m[1]));
  const max = Math.max(...defined);
  check('the build standard defines rules to parse', defined.length > 50, `${defined.length} definitions`);
  check(`CLAUDE.md quotes the real range DNA1–DNA${max}`, claude.includes(`\`DNA1\`–\`DNA${max}\``));
  check('no stale hard-coded range is left', ![...claude.matchAll(/`DNA1`–`DNA(\d+)`/g)].some((m) => Number(m[1]) !== max));

  check('CLAUDE.md carries the canonical Order of authority, verbatim', claude.includes(CANONICAL));
  check('…and only one Order of authority block', claude.split('## Order of authority').length === 2);
  check('CLAUDE.md names WORKFLOW.md and the implementation gate command', claude.includes('WORKFLOW.md') && claude.includes('npm run workflow -- <project> --gate implementation'));
  check(`CLAUDE.md names the QA widths ${QA_WIDTHS.join('/')}`, claude.includes('1920, 1440, 1024, 768 and 390px'));

  /* second run: nothing changes */
  writeFileSync(join(target, 'CLAUDE.md'), 'edited by hand');
  writeFileSync(join(target, 'dna', 'review.json'), '{"reviewedAt":"kept"}');
  const r2 = setup(target, { CLAUDE_CONFIG_DIR: cfg });
  check('a second run exits 0', r2.status === 0, r2.stderr);
  check('a second run does not overwrite CLAUDE.md', readFileSync(join(target, 'CLAUDE.md'), 'utf8') === 'edited by hand');
  check('a second run does not overwrite a dna/ artifact', readFileSync(join(target, 'dna', 'review.json'), 'utf8') === '{"reviewedAt":"kept"}');
  check('a second run reports everything as kept', /written : \(nothing/.test(r2.stdout) && TEMPLATES.every((f) => r2.stdout.includes(`dna/${f}`)));
}

/* ── the plugin check reads the registry ─────────────────────────────────── */
{
  const cfg = fakeConfig({
    plugins: {
      'gsap-skills@gsap-skills': { skills: ['gsap-core', 'gsap-scrolltrigger'] },
      'frontend-design@claude-plugins-official': { skills: ['frontend-design'], pluginJson: null },
      'threejs-webgl@claude-design-skillstack': { scope: 'project', skills: ['threejs-webgl'] },
      'nateherk-design@nateherk': { skills: ['scrollcraft'] },
    },
    enabled: { 'nateherk-design@nateherk': false },
  });
  const r = setup(join(tmp('setup-proj-'), 'a'), { CLAUDE_CONFIG_DIR: cfg });
  check('plugins · GSAP is ok when gsap-skills ships the gsap-scrolltrigger skill', /^\s+ok\s/.test(line(r.stdout, 'gsap-scrolltrigger')) && line(r.stdout, 'gsap-scrolltrigger').includes('gsap-skills@gsap-skills'), line(r.stdout, 'gsap-scrolltrigger'));
  check('plugins · the retired id gsap-scrolltrigger@claude-design-skillstack is never asked for', !r.stdout.includes('gsap-scrolltrigger@claude-design-skillstack'));
  check('plugins · a plugin without plugin.json is read from skills/', /^\s+ok\s/.test(line(r.stdout, 'frontend-design')), line(r.stdout, 'frontend-design'));
  check('plugins · a project-scope-only install does not count at user scope', /MISSING/.test(line(r.stdout, 'threejs-webgl')) && r.stdout.includes('/plugin install threejs-webgl@claude-design-skillstack'));
  check('plugins · a plugin disabled in settings.json is reported DISABLED, not ok', /DISABLED/.test(line(r.stdout, 'scrollcraft')), line(r.stdout, 'scrollcraft'));
  check('plugins · the report names the registry it read', r.stdout.includes(join(cfg, 'plugins', 'installed_plugins.json')));

  const bare = fakeConfig({ plugins: { 'frontend-design@claude-plugins-official': { skills: ['frontend-design'] } } });
  const r2 = setup(join(tmp('setup-proj-'), 'b'), { CLAUDE_CONFIG_DIR: bare });
  check('plugins · without a GSAP provider, GSAP is MISSING and gsap-skills is suggested', /MISSING/.test(line(r2.stdout, 'gsap-scrolltrigger')) && r2.stdout.includes('/plugin install gsap-skills@gsap-skills') && r2.stdout.includes('/plugin marketplace add greensock/gsap-skills'));

  const empty = tmp('setup-cfg-');
  const r3 = setup(join(tmp('setup-proj-'), 'c'), { CLAUDE_CONFIG_DIR: empty });
  check('plugins · no registry is said plainly, not guessed', r3.status === 0 && /could not read the plugin registry/.test(r3.stdout));

  /* this machine's real registry, when there is one */
  const realCfg = process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
  let real = null;
  try { real = JSON.parse(readFileSync(join(realCfg, 'plugins', 'installed_plugins.json'), 'utf8')); } catch { /* none */ }
  const gsapEntry = real?.plugins?.['gsap-skills@gsap-skills']?.find((e) => e.scope === 'user' && existsSync(join(e.installPath, 'skills', 'gsap-scrolltrigger', 'SKILL.md')));
  if (gsapEntry) {
    const settings = (() => { try { return JSON.parse(readFileSync(join(realCfg, 'settings.json'), 'utf8')); } catch { return {}; } })();
    const want = settings.enabledPlugins?.['gsap-skills@gsap-skills'] === false ? 'DISABLED' : 'ok';
    const rr = setup(join(tmp('setup-proj-'), 'real'), { CLAUDE_CONFIG_DIR: realCfg });
    check(`plugins · the real registry: gsap-skills is installed, so GSAP reports ${want}`, new RegExp(`^\\s+${want}\\s`).test(line(rr.stdout, 'gsap-scrolltrigger')), line(rr.stdout, 'gsap-scrolltrigger'));
  } else console.log('  (skipped: this machine has no user-scope gsap-skills install to check against)');
}

for (const d of dirs) rmSync(d, { recursive: true, force: true });
console.log(failures ? `\n${failures} of ${count} failed` : `\nall ${count} passed`);
process.exit(failures ? 1 : 0);
