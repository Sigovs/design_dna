#!/usr/bin/env node
/* Search the resource registry (registry/README.md) — libraries, component sources,
 * inspiration galleries, tools and the motion techniques, in one list.
 *
 *   npm run resources -- [--query "..."] [--brief <file>] [--category c] [--kind k]
 *                        [--tag t] [--limit n] [--id x] [--check] [--json]
 *                        [--registry <resources.json>] [--techniques <dir>]
 *
 *   --query "..."   keywords (scored against name, tags, useFor, projectTypes, category)
 *   --brief <file>  a brief, BRIEF.md or dna/*.json whose words are added to the query
 *   --category c    one category only          --kind k   implementation | inspiration | both
 *   --tag t         only resources with this tag (repeatable)
 *   --limit n       matches shown per category (default 5)
 *   --id x          print the full record of one resource
 *   --check         validate the registry; exit 1 on any error (warnings never fail)
 *   --json          machine-readable output
 *   --registry / --techniques   other sources (also DNA_REGISTRY_PATH / DNA_TECHNIQUES_DIR)
 *
 * Exit 0 on success, 1 on registry errors (--check) or an unknown --id, 2 on a usage error. */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadRegistry, validateRegistry, search, originOf, REMINDER, KINDS } from './lib/registry.mjs';
import { printFindings, exitCodeOf, errorsOf, warningsOf } from './lib/findings.mjs';

const argv = process.argv.slice(2);
const VALUED = new Set(['--query', '--brief', '--category', '--kind', '--id', '--tag', '--limit', '--registry', '--techniques']);
const FLAGS = new Set(['--check', '--json', '--help', '-h']);
const usage = (msg) => {
  if (msg) console.error(msg);
  console.error('usage: node resources.mjs [--query "..."] [--brief <file>] [--category c] [--kind implementation|inspiration|both] [--tag t] [--limit n] [--id x] [--check] [--json]');
  process.exit(msg ? 2 : 0);
};
const opts = { tag: [] };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (VALUED.has(a)) {
    if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) usage(`${a} needs a value`);
    const k = a.slice(2);
    if (k === 'tag') opts.tag.push(argv[++i]); else opts[k] = argv[++i];
  } else if (FLAGS.has(a)) opts[a.replace(/^-+/, '')] = true;
  else if (!a.startsWith('-') && opts.query === undefined) opts.query = a;   // bare words = the query
  else usage(`unknown argument ${a}`);
}
if (opts.help || opts.h) usage();
if (opts.kind && !KINDS.includes(opts.kind)) usage(`--kind must be ${KINDS.join(', ')}`);
if (opts.limit !== undefined && !(Number(opts.limit) > 0)) usage('--limit must be a positive number');

const reg = loadRegistry({ resourcesPath: opts.registry, techniquesDir: opts.techniques });
const json = !!opts.json;

/* --check */
if (opts.check) {
  const f = validateRegistry(reg);
  const bySource = (s) => reg.resources.filter((r) => originOf(r).source === s).length;
  if (json) console.log(JSON.stringify({ resources: reg.resourcesPath, techniques: reg.techniquesDir, counts: { resources: bySource('resources'), techniques: bySource('techniques') }, errors: errorsOf(f).length, warnings: warningsOf(f).length, findings: f }, null, 2));
  else {
    console.log(`registry: ${reg.resourcesPath}\ntechniques: ${reg.techniquesDir}\n${bySource('resources')} resource(s) + ${bySource('techniques')} motion technique(s)`);
    printFindings(f, { title: 'registry check' });
  }
  process.exit(exitCodeOf(f));
}

const broken = errorsOf(reg.problems);
if (broken.length && !json) console.error(`registry: ${broken.length} load error(s) — run node resources.mjs --check`);

/* --id */
if (opts.id) {
  const r = reg.byId.get(opts.id);
  if (!r) {
    const near = reg.resources.filter((x) => typeof x.id === 'string' && (x.id.includes(opts.id) || opts.id.includes(x.id) || String(x.name).toLowerCase().includes(opts.id.toLowerCase()))).map((x) => x.id);
    console.error(`no resource with id "${opts.id}"${near.length ? ` — did you mean ${near.slice(0, 5).join(', ')}?` : ''}`);
    process.exit(1);
  }
  const record = { ...r, origin: originOf(r).location };
  console.log(JSON.stringify(record, null, 2));
  process.exit(0);
}

/* search */
let brief = '';
if (opts.brief) {
  const p = resolve(opts.brief);
  if (!existsSync(p) || !statSync(p).isFile()) usage(`--brief: no file at ${p}`);
  brief = readFileSync(p, 'utf8');
}
const res = search(reg, { query: opts.query || '', brief, category: opts.category, tags: opts.tag, kind: opts.kind, limit: opts.limit ? Number(opts.limit) : 5 });
const licence = (r) => {
  const l = r.license || {};
  const head = l.summary ? String(l.summary).split(/\s+[—-]\s+/)[0] : 'unknown';
  const name = l.spdx || (head.length > 44 ? `${head.slice(0, 43).trimEnd()}…` : head);
  return `${name} · commercial use ${l.commercialUse || 'unknown'}${l.attribution === 'required' ? ' · attribution required' : ''}`;
};

if (json) {
  console.log(JSON.stringify({
    tokens: res.tokens, total: res.total,
    categories: res.categories.map((g) => ({ category: g.category, total: g.total, results: g.results.map(({ resource: r, score, matched }) => ({
      id: r.id, name: r.name, kind: r.kind, license: r.license, frameworks: r.frameworks, verification: r.verification?.status ?? null,
      useFor: Array.isArray(r.useFor) ? r.useFor[0] ?? null : null, url: r.url, entry: r.entry ?? null, score, matched })) })),
    reminder: REMINDER,
  }, null, 2));
  process.exit(0);
}

const asked = res.tokens.length ? `matching ${res.tokens.slice(0, 12).join(', ')}${res.tokens.length > 12 ? ', …' : ''}` : 'everything (no query)';
console.log(`registry: ${reg.resources.length} resource(s) · ${asked}${opts.category ? ` · category ${opts.category}` : ''}${opts.kind ? ` · kind ${opts.kind}` : ''}${opts.tag.length ? ` · tag ${opts.tag.join(', ')}` : ''}`);
if (!res.total) console.log('\n  nothing matched — try other words, drop a filter, or list a category with --category');
for (const g of res.categories) {
  console.log(`\n${g.category} — ${g.total} match(es)${g.total > g.results.length ? `, top ${g.results.length}` : ''}`);
  for (const { resource: r, score } of g.results) {
    console.log(`  ${r.id} · ${r.name}${score ? `  (score ${score})` : ''}`);
    console.log(`      ${r.kind} · ${licence(r)} · ${(r.frameworks || []).join(', ') || 'no framework'} · ${r.verification?.status ?? 'unverified'}`);
    const use = Array.isArray(r.useFor) && r.useFor[0] ? r.useFor[0] : null;
    if (use) console.log(`      use for: ${use.length > 150 ? `${use.slice(0, 149)}…` : use}`);
  }
}
console.log(`\n${REMINDER}`);
console.log('Full record: node resources.mjs --id <id>');
