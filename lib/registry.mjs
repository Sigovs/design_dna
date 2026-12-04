/* The resource registry — the one list an agent searches before it reaches for a
 * library, a component source, an inspiration gallery, a tool or a motion technique.
 * registry/README.md says how to search it and how to extend it.
 *
 * Two sources, never duplicated:
 *   registry/resources.json                   libraries, component sources, galleries,
 *                                             tools — { version: 1, updated, resources: [] }
 *                                             (overridden by resourcesPath or DNA_REGISTRY_PATH)
 *   external/motion-techniques/techniques/    the motion technique entries, read live from
 *                                             their front matter; category "motion-technique"
 *                                             (overridden by techniquesDir or DNA_TECHNIQUES_DIR)
 *
 *   loadRegistry({ root, resourcesPath, techniquesDir }) → { resources, byId, problems, … }
 *   validateRegistry(reg)                                → findings (lib/findings.mjs)
 *   search(reg, { query, brief, category, tags, kind, limit }) → ranked, grouped by category
 *
 * Errors are objective (a duplicate id, a missing field, a value outside its enum, a
 * non-https url, no verification date). An unverified resource or an MCP claim without
 * evidence is a warning: evidence for a human read, never a failure. */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { error, warning } from './findings.mjs';

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_RESOURCES = 'registry/resources.json';
export const DEFAULT_TECHNIQUES = 'external/motion-techniques/techniques';
export const TECHNIQUE_CATEGORY = 'motion-technique';
export const TECHNIQUE_GROUP = 'motion-techniques';

export const KINDS = ['implementation', 'inspiration', 'both'];
export const COMMERCIAL_USE = ['allowed', 'allowed-with-conditions', 'paid', 'restricted', 'unknown'];
export const ATTRIBUTION = ['required', 'not-required', 'unknown'];
export const MCP_AVAILABLE = [true, false, 'unverified'];
export const VERIFICATION = ['verified', 'partial', 'unverified', 'inaccessible'];

const REQUIRED_TEXT = ['id', 'name', 'category', 'group', 'url', 'kind', 'delivery', 'performance', 'accessibility', 'mobile'];
const REQUIRED_LIST = ['frameworks', 'projectTypes', 'useFor', 'avoidWhen', 'tags'];
const VERIFY_RANK = { verified: 0, partial: 1, unverified: 2, inaccessible: 3 };

const str = (v) => typeof v === 'string' && v.trim() !== '';
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const show = (v) => (v === undefined ? 'undefined' : String(JSON.stringify(v)).slice(0, 160));
const posix = (p) => p.split('\\').join('/');
const rel = (root, p) => { const r = posix(relative(root, p)); return r && !r.startsWith('..') ? r : posix(p); };

/* ── front matter of a technique entry ───────────────────────────────────── */
/* The catalog's front matter is a small YAML subset: `key: value`, quoted strings,
   inline lists `[a, b]`, indented `- item` lists, and `# comments` after unquoted
   values. Nothing else is needed, so no YAML dependency. */
function scalar(raw) {
  const v = raw.trim();
  const q = v.match(/^"((?:[^"\\]|\\.)*)"/) || v.match(/^'((?:[^']|'')*)'/);
  if (q) return v[0] === '"' ? q[1].replace(/\\(["\\])/g, '$1') : q[1].replace(/''/g, "'");
  const bare = v.replace(/\s+#.*$/, '').trim();
  if (bare.startsWith('[') && bare.endsWith(']'))
    return bare.slice(1, -1).split(',').map((x) => scalar(x)).filter((x) => x !== '');
  return bare;
}
export function parseFrontMatter(text) {
  const m = String(text).match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const out = {};
  let key = null;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_][\w-]*):(?:\s+(.*))?$/);
    if (kv) { key = kv[1]; out[key] = kv[2] === undefined || kv[2].trim() === '' ? '' : scalar(kv[2]); continue; }
    const li = line.match(/^\s+-\s+(.*)$/);
    if (key && li) {
      if (!Array.isArray(out[key])) out[key] = out[key] === '' ? [] : [out[key]];
      out[key].push(scalar(li[1]));
    }
  }
  return out;
}

/* the bullets (or the first paragraph) under a `## heading`, as plain text */
const plain = (s) => s.replace(/\*\*|__|`/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim();
function sectionItems(body, heading) {
  const lines = String(body).split(/\r?\n/);
  const start = lines.findIndex((l) => new RegExp(`^##\\s+${heading}`, 'i').test(l));
  if (start < 0) return [];
  const items = [];
  let cur = null;
  for (const l of lines.slice(start + 1)) {
    if (/^##\s/.test(l)) break;
    if (/^\s*[-*]\s+/.test(l) && !/^\s{2,}[-*]/.test(l)) { if (cur) items.push(cur); cur = l.replace(/^\s*[-*]\s+/, ''); }
    else if (cur !== null && l.trim() && !/^\s*\|/.test(l)) cur += ` ${l.trim()}`;
    else if (cur !== null && !l.trim()) { items.push(cur); cur = null; }
    else if (cur === null && l.trim() && !items.length && !/^\s*\|/.test(l)) cur = l.trim();
  }
  if (cur) items.push(cur);
  return items.map(plain).filter(Boolean);
}
const clip = (s, n = 240) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

const FRAMEWORKS = [['gsap', /\bgsap\b/i], ['three', /\bthree\b/i], ['react', /\breact\b/i], ['next', /\bnext(\.js)?\s+\d/i],
  ['react-three-fiber', /@react-three\/fiber/i], ['ogl', /\bogl\b/i], ['lenis', /\blenis\b/i], ['vanilla', /\bvanilla\b|plain html/i],
  ['typescript', /\btypescript\b/i], ['vite', /\bvite\b/i], ['tailwind', /\btailwind\b/i], ['html2canvas', /\bhtml2canvas\b/i]];
const SPDX = /^(MIT|Unlicense|ISC|Apache-2\.0|BSD-[23]-Clause|MPL-2\.0|CC0-1\.0|CC-BY-4\.0|0BSD)\b/;

function verificationOf(text) {
  const s = String(text ?? '');
  const date = (s.match(/\b(\d{4}-\d{2}-\d{2})\b/) || [])[1] || '';
  const lead = s.replace(/^\s*\d{4}-\d{2}-\d{2}\s*/, '').toLowerCase();
  let status = 'unverified';
  if (/^(renders|works)\b/.test(lead)) status = 'verified';
  else if (/^not verified\b/.test(lead)) status = 'unverified';
  else if (/\b(renders|works|rendered|verified instead)\b/.test(lead)) status = 'partial';
  return { status, checkedAt: date, method: 'external/motion-techniques catalog review (front matter demo_verified)', notes: s };
}

/* one technique entry → one registry resource, same shape as resources.json */
export function techniqueResource(fm, file, root = REPO_ROOT, body = '') {
  const copyRaw = String(fm.copy_allowed ?? '').trim().toLowerCase();
  const copy = /^yes\b/.test(copyRaw) ? 'yes' : /^attribution\b/.test(copyRaw) ? 'attribution' : /^no\b/.test(copyRaw) ? 'no' : 'unknown';
  const licence = Array.isArray(fm.licence) ? fm.licence.join(' ') : String(fm.licence ?? '');
  const repo = str(fm.repo) && /^https:\/\//i.test(fm.repo) ? fm.repo : null;
  const demo = str(fm.demo) && /^https:\/\//i.test(fm.demo) ? fm.demo : null;
  const stack = String(fm.stack ?? '');
  const entry = rel(root, file);
  const first = (h) => clip(sectionItems(body, h)[0] || `see ${entry} § ${h}`);
  const r = {
    id: str(fm.id) ? fm.id : '',
    name: str(fm.name) ? fm.name : '',
    category: TECHNIQUE_CATEGORY,
    group: TECHNIQUE_GROUP,
    url: repo || demo || (str(fm.repo) ? fm.repo : ''),
    repo,
    version: str(fm.commit) ? fm.commit : null,
    kind: copy === 'yes' || copy === 'attribution' ? 'implementation' : 'inspiration',
    license: {
      spdx: (licence.match(SPDX) || [])[1] || null,
      summary: licence,
      commercialUse: copy === 'yes' ? 'allowed' : copy === 'attribution' ? 'allowed-with-conditions' : copy === 'no' ? 'restricted' : 'unknown',
      attribution: copy === 'attribution' ? 'required' : copy === 'yes' ? 'not-required' : 'unknown',
      paidTier: null,
      source: `${entry} (front matter licence, copy_allowed)`,
    },
    delivery: 'catalog entry — reimplement the mechanism in the project\'s own pinned stack (external/motion-techniques/README.md)',
    frameworks: FRAMEWORKS.filter(([, re]) => re.test(stack)).map(([n]) => n),
    requires: stack,
    projectTypes: [],
    useFor: sectionItems(body, 'Use when').map((s) => clip(s)),
    avoidWhen: sectionItems(body, 'Do not use when').map((s) => clip(s)),
    performance: `complexity ${fm.complexity || 'unknown'} — ${first('Performance')}`,
    accessibility: first('Accessibility'),
    mobile: first('Mobile'),
    mcp: { available: false, evidence: null },
    verification: verificationOf(fm.demo_verified),
    tags: Array.isArray(fm.tags) ? fm.tags.map(String) : str(fm.tags) ? [fm.tags] : [],
    entry,
    demo: str(fm.demo) ? fm.demo : null,
    copyAllowed: copy,
    complexity: str(fm.complexity) ? fm.complexity : null,
  };
  if (fm.evidence_level !== undefined) r.evidenceLevel = fm.evidence_level;
  return r;
}

/* ── loading ─────────────────────────────────────────────────────────────── */
const origin = (r, o) => Object.defineProperty(r, '_origin', { value: o, enumerable: false });
export const originOf = (r) => r?._origin || { source: 'unknown', location: '' };

export function loadRegistry({ root = REPO_ROOT, resourcesPath, techniquesDir } = {}) {
  const problems = [];
  const explicitRes = resourcesPath ?? process.env.DNA_REGISTRY_PATH ?? null;
  const rp = explicitRes ? resolve(explicitRes) : join(root, DEFAULT_RESOURCES);
  const explicitTech = techniquesDir ?? process.env.DNA_TECHNIQUES_DIR ?? null;
  const td = explicitTech ? resolve(explicitTech) : join(root, DEFAULT_TECHNIQUES);
  const resLoc = rel(root, rp);
  const resources = [];
  let version = null, updated = null;

  if (!existsSync(rp)) {
    const make = explicitRes ? error : warning;
    problems.push(make('registry.missing-file', `the resource registry ${resLoc} does not exist`, { evidence: `no file at ${rp}`, location: resLoc, fix: explicitRes ? 'point resourcesPath / DNA_REGISTRY_PATH at an existing registry file' : 'write registry/resources.json in the shape of registry/schema.json; until then only the motion techniques are searchable' }));
  } else {
    let doc = null;
    try { doc = JSON.parse(readFileSync(rp, 'utf8')); } catch (e) {
      problems.push(error('registry.invalid-json', 'the resource registry is not valid JSON', { evidence: e.message, location: resLoc, fix: 'repair the JSON syntax at the position the evidence names' }));
    }
    if (doc !== null) {
      if (!isObj(doc) || !Array.isArray(doc.resources)) {
        problems.push(error('registry.shape', 'the registry is not { version, updated, resources: [] }', { evidence: show(isObj(doc) ? Object.keys(doc) : doc), location: resLoc, fix: 'follow registry/schema.json' }));
      } else {
        version = doc.version; updated = doc.updated;
        if (doc.version !== 1) problems.push(error('registry.version', `registry version ${show(doc.version)} is not 1`, { evidence: `version = ${show(doc.version)}`, location: `${resLoc}#version`, fix: 'set version to 1 (the shape in registry/schema.json)' }));
        if (!str(doc.updated)) problems.push(error('registry.field', 'updated is empty', { evidence: `updated = ${show(doc.updated)}`, location: `${resLoc}#updated`, fix: 'write the date the registry was last changed (YYYY-MM-DD)' }));
        doc.resources.forEach((r, i) => {
          if (!isObj(r)) { problems.push(error('registry.resource-shape', 'a resource is not an object', { evidence: show(r), location: `${resLoc}#resources[${i}]`, fix: 'write the resource as an object in the shape of registry/schema.json' })); return; }
          resources.push(origin({ ...r }, { source: 'resources', location: `${resLoc}#resources[${i}]` }));
        });
      }
    }
  }

  if (!existsSync(td) || !statSync(td).isDirectory()) {
    problems.push((explicitTech ? error : warning)('registry.missing-techniques', 'the motion techniques folder does not exist', { evidence: `no folder at ${td}`, location: rel(root, td), fix: explicitTech ? 'point techniquesDir / DNA_TECHNIQUES_DIR at the techniques folder' : 'restore external/motion-techniques/techniques/' }));
  } else {
    for (const f of readdirSync(td).filter((x) => x.endsWith('.md')).sort()) {
      const path = join(td, f);
      const text = readFileSync(path, 'utf8');
      const fm = parseFrontMatter(text);
      const loc = rel(root, path);
      if (!fm) { problems.push(error('registry.technique-front-matter', `technique ${f} has no front matter`, { evidence: 'the file does not start with a --- block', location: loc, fix: 'add the front matter external/motion-techniques/README.md describes' })); continue; }
      resources.push(origin(techniqueResource(fm, path, root, text.slice(text.indexOf('---', 3) + 3)), { source: 'techniques', location: loc }));
    }
  }

  const byId = new Map();
  for (const r of resources) if (str(r.id) && !byId.has(r.id)) byId.set(r.id, r);
  return { root, resourcesPath: rp, techniquesDir: td, version, updated, resources, byId, problems };
}

/* ── validation ──────────────────────────────────────────────────────────── */
export function validateRegistry(reg) {
  const out = [...(reg?.problems || [])];
  const seen = new Map();
  for (const r of reg?.resources || []) {
    const at = originOf(r).location;
    const tech = originOf(r).source === 'techniques';
    const fixField = (k) => (tech ? `write ${k} in the technique's front matter` : `write ${k} (registry/schema.json)`);
    for (const k of REQUIRED_TEXT) if (!str(r[k])) out.push(error('registry.missing-field', `${k} is empty`, { evidence: `${k} = ${show(r[k])}`, location: `${at}.${k}`, fix: fixField(k) }));
    for (const k of REQUIRED_LIST) if (!Array.isArray(r[k])) out.push(error('registry.missing-field', `${k} is missing or not a list`, { evidence: `${k} = ${show(r[k])}`, location: `${at}.${k}`, fix: `${fixField(k)} as a list (it may be empty)` }));
    if (!('requires' in r)) out.push(error('registry.missing-field', 'requires is missing', { evidence: 'no requires key', location: `${at}.requires`, fix: 'say what the resource needs (runtime, peer dependencies, account, API key) — "none" when nothing' }));
    for (const k of ['repo', 'version']) if (k in r && r[k] !== null && !str(r[k])) out.push(error('registry.missing-field', `${k} is neither text nor null`, { evidence: `${k} = ${show(r[k])}`, location: `${at}.${k}`, fix: `write ${k} or set it to null` }));

    if (str(r.id)) {
      if (seen.has(r.id)) out.push(error('registry.duplicate-id', `resource id "${r.id}" is used twice`, { evidence: `${seen.get(r.id)} and ${at}`, location: at, fix: 'ids are unique across registry/resources.json and the motion techniques; rename one, or delete the duplicate (a technique belongs in external/motion-techniques only)' }));
      else seen.set(r.id, at);
    }
    if (str(r.kind) && !KINDS.includes(r.kind)) out.push(error('registry.bad-enum', `kind ${show(r.kind)} is not one of ${KINDS.join(' | ')}`, { evidence: `kind = ${show(r.kind)}`, location: `${at}.kind`, fix: `set kind to ${KINDS.join(', ')}` }));
    if (str(r.url) && !/^https:\/\//i.test(r.url)) out.push(error('registry.url-not-https', `url is not https`, { evidence: `url = ${show(r.url)}`, location: `${at}.url`, fix: 'cite the https address that was opened' }));
    if (str(r.repo) && !/^https:\/\//i.test(r.repo)) out.push(error('registry.url-not-https', `repo is not https`, { evidence: `repo = ${show(r.repo)}`, location: `${at}.repo`, fix: 'cite the https address of the repository, or set repo to null' }));

    const l = r.license;
    if (!isObj(l)) out.push(error('registry.missing-field', 'license is missing', { evidence: `license = ${show(l)}`, location: `${at}.license`, fix: 'write license: { spdx, summary, commercialUse, attribution, paidTier, source }' }));
    else {
      for (const k of ['summary', 'source']) if (!str(l[k])) out.push(error('registry.missing-field', `license.${k} is empty`, { evidence: `license.${k} = ${show(l[k])}`, location: `${at}.license.${k}`, fix: k === 'source' ? 'cite where the licence was read (LICENSE file URL, pricing page)' : 'summarise the licence terms in one line' }));
      if (!COMMERCIAL_USE.includes(l.commercialUse)) out.push(error('registry.bad-enum', `license.commercialUse ${show(l.commercialUse)} is not one of ${COMMERCIAL_USE.join(' | ')}`, { evidence: `commercialUse = ${show(l.commercialUse)}`, location: `${at}.license.commercialUse`, fix: `set it to ${COMMERCIAL_USE.join(', ')} — "unknown" when the terms were not found` }));
      if (!ATTRIBUTION.includes(l.attribution)) out.push(error('registry.bad-enum', `license.attribution ${show(l.attribution)} is not one of ${ATTRIBUTION.join(' | ')}`, { evidence: `attribution = ${show(l.attribution)}`, location: `${at}.license.attribution`, fix: `set it to ${ATTRIBUTION.join(', ')}` }));
      for (const k of ['spdx', 'paidTier']) if (l[k] !== undefined && l[k] !== null && !str(l[k])) out.push(error('registry.missing-field', `license.${k} is neither text nor null`, { evidence: `license.${k} = ${show(l[k])}`, location: `${at}.license.${k}`, fix: `write license.${k} or set it to null` }));
    }

    const m = r.mcp;
    if (!isObj(m)) out.push(error('registry.missing-field', 'mcp is missing', { evidence: `mcp = ${show(m)}`, location: `${at}.mcp`, fix: 'write mcp: { available: true | false | "unverified", evidence }' }));
    else {
      if (!MCP_AVAILABLE.includes(m.available)) out.push(error('registry.bad-enum', `mcp.available ${show(m.available)} is not true, false or "unverified"`, { evidence: `mcp.available = ${show(m.available)}`, location: `${at}.mcp.available`, fix: 'set mcp.available to true, false or "unverified"' }));
      if (m.available === true && !str(m.evidence)) out.push(warning('registry.mcp-no-evidence', 'an MCP server is claimed without evidence', { evidence: `mcp = ${show(m)}`, location: `${at}.mcp.evidence`, fix: 'cite where the MCP server was seen working (docs URL, install command that ran), or set available to "unverified"' }));
    }

    const v = r.verification;
    if (!isObj(v)) out.push(error('registry.missing-field', 'verification is missing', { evidence: `verification = ${show(v)}`, location: `${at}.verification`, fix: 'write verification: { status, checkedAt, method, notes }' }));
    else {
      if (!VERIFICATION.includes(v.status)) out.push(error('registry.bad-enum', `verification.status ${show(v.status)} is not one of ${VERIFICATION.join(' | ')}`, { evidence: `status = ${show(v.status)}`, location: `${at}.verification.status`, fix: `set it to ${VERIFICATION.join(', ')}` }));
      if (!str(v.checkedAt)) out.push(error('registry.missing-checked-at', 'verification.checkedAt is missing', { evidence: `checkedAt = ${show(v.checkedAt)}`, location: `${at}.verification.checkedAt`, fix: tech ? 'start demo_verified with the date it was checked (YYYY-MM-DD)' : 'write the date the resource was last checked (YYYY-MM-DD)' }));
      if (!str(v.method)) out.push(error('registry.missing-field', 'verification.method is empty', { evidence: `method = ${show(v.method)}`, location: `${at}.verification.method`, fix: 'say how it was checked (opened the docs, ran the demo, installed the package)' }));
      if (v.status === 'unverified' || v.status === 'inaccessible') out.push(warning('registry.unverified', `${r.id || 'a resource'} is ${v.status}`, { evidence: str(v.notes) ? clip(v.notes, 160) : `verification.status = ${v.status}`, location: `${at}.verification`, fix: 'open it in a browser (docs, demo, licence) and record what was seen before relying on it' }));
    }
  }
  return out;
}

/* ── search ──────────────────────────────────────────────────────────────── */
const STOP = new Set(('a an and are as at be by but can do for from has have how i if in into is it its me my no not of on or our so than that the their them then there these they this to up us use used uses using was we what when where which who will with without you your should would could must need needs want like make more most very also just only each every any all one two new page site website').split(' '));
const stem = (w) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
export function tokenize(text) {
  const out = new Set();
  for (const raw of String(text ?? '').toLowerCase().match(/[a-z0-9][a-z0-9.+#/-]*/g) || []) {
    const w = raw.replace(/[.\-/]+$/, '');
    if (w.length < 2 || STOP.has(w)) continue;
    out.add(stem(w));
    if (/[-./]/.test(w)) for (const p of w.split(/[-./]+/)) if (p.length >= 2 && !STOP.has(p)) out.add(stem(p));
  }
  return [...out];
}
const FIELD_WEIGHTS = [['tags', 3], ['category', 3], ['name', 2], ['projectTypes', 2], ['useFor', 1]];
const fieldTokens = (r) => Object.fromEntries(FIELD_WEIGHTS.map(([k]) => [k, new Set(tokenize(Array.isArray(r[k]) ? r[k].join(' ') : r[k]))]));

/* search(reg, { query, brief, category, tags, kind, limit }) →
     { tokens, total, categories: [{ category, total, results: [{ resource, score, matched }] }], results }
   Deterministic keyword/tag scoring: tags 3, category 3, name 2, projectTypes 2, useFor 1
   per query token. Results are grouped by category so every relevant category is seen;
   `limit` caps each category (default 5). With no query and no brief every resource
   that passes the filters is listed. */
export function search(reg, { query = '', brief = '', category = null, tags = [], kind = null, limit = 5 } = {}) {
  const tokens = tokenize(`${query ?? ''} ${brief ?? ''}`);
  const wantTags = (Array.isArray(tags) ? tags : [tags]).filter(str).map((t) => t.toLowerCase());
  const scored = [];
  for (const r of reg?.resources || []) {
    if (!str(r.id)) continue;
    if (category && String(r.category).toLowerCase() !== String(category).toLowerCase()) continue;
    if (kind && r.kind !== kind && !(r.kind === 'both' && kind !== 'both')) continue;
    if (wantTags.length && !(Array.isArray(r.tags) && r.tags.some((t) => wantTags.includes(String(t).toLowerCase())))) continue;
    let score = 0;
    const matched = new Set();
    if (tokens.length) {
      const ft = fieldTokens(r);
      for (const t of tokens) for (const [k, w] of FIELD_WEIGHTS) if (ft[k].has(t)) { score += w; matched.add(t); }
      if (!score) continue;
    }
    scored.push({ resource: r, score, matched: [...matched] });
  }
  scored.sort((a, b) => b.score - a.score
    || (VERIFY_RANK[a.resource.verification?.status] ?? 9) - (VERIFY_RANK[b.resource.verification?.status] ?? 9)
    || String(a.resource.name).localeCompare(String(b.resource.name))
    || String(a.resource.id).localeCompare(String(b.resource.id)));
  const groups = new Map();
  for (const s of scored) {
    const c = str(s.resource.category) ? s.resource.category : 'uncategorised';
    if (!groups.has(c)) groups.set(c, []);
    groups.get(c).push(s);
  }
  const cap = Number.isFinite(+limit) && +limit > 0 ? Math.floor(+limit) : 5;
  const categories = [...groups.entries()]
    .map(([c, list]) => ({ category: c, total: list.length, top: list[0].score, results: list.slice(0, cap) }))
    .sort((a, b) => b.top - a.top || a.category.localeCompare(b.category))
    .map(({ top, ...g }) => g);
  return { tokens, total: scored.length, categories, results: categories.flatMap((g) => g.results) };
}

export const REMINDER = 'Record what you consider in dna/creative-mix.json (DISCOVERED → EVALUATED → SELECTED/REJECTED → IMPLEMENTED → VERIFIED); a reference used for ideas is INSPIRATION, not IMPLEMENTATION.';
