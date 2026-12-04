/* The creative workflow (WORKFLOW.md) — seven stages, one artifact each, and the
 * validators that make them checkable. They check STRUCTURE and TRACEABILITY, never
 * taste: a field is present, an id resolves, a cited file exists, a width was tested.
 * Creative observations (repeated layouts, flat density) are warnings, never errors.
 *
 *   1 requirements      <dna>/requirements-matrix.json
 *   2 references        <dna>/reference-analysis.json
 *   3 images            <dna>/images.json              (validated by lib/images.mjs)
 *   4 composition       <dna>/section-storyboard.json + <dna>/creative-mix.json
 *                       (the creative mix cites ids from the resource registry, lib/registry.mjs)
 *   5 implementation    — no artifact; opened by the implementation gate (1–4)
 *   6 visual QA         <project>/.gates/visual-qa.json (written by npm run gates)
 *   7 review            <dna>/review.json
 *
 * <dna> is <project>/dna unless overridden. Paths cited inside artifacts
 * (captures, screenshots, evidence) resolve against the project root.
 * Every finding has the shape of lib/findings.mjs. */
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, resolve, isAbsolute, relative, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { error, warning } from './findings.mjs';
import { QA_WIDTHS, missingWidths } from './viewports.mjs';
import { loadRegistry } from './registry.mjs';

export const TEMPLATES = join(dirname(fileURLToPath(import.meta.url)), '..', 'workflow', 'templates');

export const STAGES = Object.freeze({
  1: { name: 'requirements', file: 'requirements-matrix.json', where: 'dna' },
  2: { name: 'reference analysis', file: 'reference-analysis.json', where: 'dna' },
  3: { name: 'images', file: 'images.json', where: 'dna' },
  4: { name: 'composition (storyboard + creative mix)', file: 'section-storyboard.json', files: ['section-storyboard.json', 'creative-mix.json'], where: 'dna' },
  5: { name: 'implementation', file: null, where: null },
  6: { name: 'visual QA', file: '.gates/visual-qa.json', where: 'root' },
  7: { name: 'review', file: 'review.json', where: 'dna' },
});
export const GATES = Object.freeze({ implementation: [1, 2, 3, 4], done: [1, 2, 3, 4, 6, 7] });
export const ALL_STAGES = [1, 2, 3, 4, 6, 7];
export const CREATIVE_MIX_FILE = 'creative-mix.json';

export const SOURCE_KINDS = ['brief', 'ticket', 'client', 'meeting', 'site', 'other'];
export const REQUIREMENT_SECTIONS = ['objectives', 'content', 'functionality', 'sitemap', 'journeys', 'conversion', 'brand', 'limitations'];
export const ITEM_STATUSES = ['confirmed', 'placeholder'];
export const REFERENCE_KINDS = ['live', 'video', 'screenshot', 'image'];
export const STATIC_KINDS = ['screenshot', 'image'];
export const DENSITIES = ['low', 'medium', 'high'];
export const DEFECT_STATUSES = ['open', 'fixed', 'wontfix'];

const str = (v) => typeof v === 'string' && v.trim() !== '';
const show = (v) => (v === undefined ? 'undefined' : String(JSON.stringify(v)).slice(0, 160));
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const ids = (v) => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]);

/* a path cited inside an artifact, resolved against the project root */
function fileAt(root, p) {
  if (!str(p)) return { abs: null, exists: false, isFile: false };
  const abs = isAbsolute(p) ? p : resolve(root, p);
  if (!existsSync(abs)) return { abs, exists: false, isFile: false };
  return { abs, exists: true, isFile: statSync(abs).isFile() };
}

/* ── loading ─────────────────────────────────────────────────────────────── */
export function artifactPath(ctx, stage) {
  const s = STAGES[stage];
  if (!s?.file) return null;
  return s.where === 'root' ? join(ctx.root, s.file) : join(ctx.dnaDir, s.file);
}
const display = (ctx, abs) => relative(ctx.root, abs).split('\\').join('/') || abs;

function load(ctx, stage, file = STAGES[stage].file) {
  const key = file === STAGES[stage].file ? stage : `${stage}:${file}`;
  if (ctx.cache.has(key)) return ctx.cache.get(key);
  const path = file === STAGES[stage].file ? artifactPath(ctx, stage) : join(ctx.dnaDir, file);
  const loc = display(ctx, path);
  let out;
  if (!existsSync(path)) {
    const template = join(TEMPLATES, file);
    const fix = stage === 6
      ? `run the gate chain on the built page (npm run gates -- ${ctx.root}); it writes ${loc}`
      : existsSync(template)
        ? `copy workflow/templates/${file} into ${display(ctx, ctx.dnaDir)}/ (npm run setup -- <project> does it) and fill it from the sources${file === CREATIVE_MIX_FILE ? '; discovery feeds it: npm run resources -- --brief <brief file>' : ''}`
        : `write ${loc} in the shape lib/images.mjs validates`;
    out = { path, loc, doc: null, missing: true, findings: [error('workflow.missing-artifact', `stage ${stage} (${STAGES[stage].name}) has no ${file === STAGES[stage].file ? 'artifact' : file}`, { evidence: `no file at ${path}`, location: loc, fix })] };
  } else {
    try {
      out = { path, loc, doc: JSON.parse(readFileSync(path, 'utf8')), missing: false, findings: [] };
    } catch (e) {
      out = { path, loc, doc: null, missing: false, findings: [error('workflow.invalid-json', `stage ${stage} artifact is not valid JSON`, { evidence: e.message, location: loc, fix: 'repair the JSON syntax at the position the evidence names' })] };
    }
  }
  ctx.cache.set(key, out);
  return out;
}

/* a required non-empty string field */
function need(out, rule, obj, key, at, what = key) {
  if (str(obj?.[key])) return true;
  out.push(error(rule, `${what} is empty`, { evidence: `${key} = ${show(obj?.[key])}`, location: `${at}.${key}`, fix: `write the ${what}${obj?.status === 'placeholder' ? ' (a placeholder still names what is pending)' : ''}` }));
  return false;
}
function needArray(out, rule, obj, key, at, { nonEmpty = true, fix } = {}) {
  const v = obj?.[key];
  if (!Array.isArray(v)) {
    out.push(error(rule, `${key} is missing or not a list`, { evidence: `${key} = ${show(v)}`, location: `${at}.${key}`, fix: fix || `add ${key} as a JSON array` }));
    return false;
  }
  if (nonEmpty && v.length === 0) {
    out.push(error(rule, `${key} is empty`, { evidence: `${key} = []`, location: `${at}.${key}`, fix: fix || `add at least one entry to ${key}` }));
    return false;
  }
  return true;
}

/* ── stage 1: requirements matrix ────────────────────────────────────────── */
/* Every fact traces to a source. That is how "no fabricated content" becomes
   checkable: an item with no source, or a source nobody listed, is an error. A
   placeholder is allowed and listed, so the gap stays visible. */
export function validateRequirements(doc, L = 'dna/requirements-matrix.json') {
  const out = [];
  if (!isObj(doc)) return [error('requirements.shape', 'the requirements matrix is not a JSON object', { evidence: show(doc), location: L, fix: 'start from workflow/templates/requirements-matrix.json' })];
  const known = new Set();
  if (needArray(out, 'requirements.sources', doc, 'sources', L, { fix: 'list every source a fact comes from: the brief, the ticket, client mail, meeting notes, the current site' })) {
    doc.sources.forEach((s, i) => {
      const at = `${L}#sources[${i}]`;
      if (!isObj(s)) { out.push(error('requirements.source-shape', 'a source is not an object', { evidence: show(s), location: at, fix: 'write {id, kind, path|url, date?}' })); return; }
      if (need(out, 'requirements.source-id', s, 'id', at, 'source id')) {
        if (known.has(s.id)) out.push(error('requirements.duplicate-source', `source id "${s.id}" is used twice`, { evidence: `sources[${i}].id = ${show(s.id)}`, location: `${at}.id`, fix: 'give each source its own id' }));
        known.add(s.id);
      }
      if (!SOURCE_KINDS.includes(s.kind)) out.push(error('requirements.source-kind', `source kind ${show(s.kind)} is not one of ${SOURCE_KINDS.join(' | ')}`, { evidence: `kind = ${show(s.kind)}`, location: `${at}.kind`, fix: `set kind to one of ${SOURCE_KINDS.join(', ')}` }));
      if (!str(s.path) && !str(s.url)) out.push(error('requirements.source-locator', 'a source has neither path nor url', { evidence: `path = ${show(s.path)}, url = ${show(s.url)}`, location: at, fix: 'add the file path or the URL where this source can be read again' }));
      if (s.date !== undefined && !str(s.date)) out.push(error('requirements.source-date', 'date is present but empty', { evidence: `date = ${show(s.date)}`, location: `${at}.date`, fix: 'write the date (YYYY-MM-DD) or remove the key' }));
    });
  }
  const sections = isObj(doc.sections) ? doc.sections : null;
  if (!sections) {
    out.push(error('requirements.sections', 'sections is missing', { evidence: `sections = ${show(doc.sections)}`, location: `${L}#sections`, fix: `add sections with ${REQUIREMENT_SECTIONS.join(', ')}` }));
    return out;
  }
  const slugs = new Map();
  for (const name of REQUIREMENT_SECTIONS) {
    const at = `${L}#sections`;
    if (!needArray(out, 'requirements.section', sections, name, at, { fix: `add the ${name} items from the sources; if none is known yet, one item with status "placeholder" that names what is missing and the source that left the gap` })) continue;
    sections[name].forEach((item, i) => {
      const ia = `${at}.${name}[${i}]`;
      if (!isObj(item)) { out.push(error('requirements.item-shape', `an item in ${name} is not an object`, { evidence: show(item), location: ia, fix: 'write the item as an object with its source' })); return; }
      if (name === 'sitemap') {
        need(out, 'requirements.item', item, 'page', ia, 'page name');
        if (need(out, 'requirements.item', item, 'slug', ia, 'slug')) {
          if (slugs.has(item.slug)) out.push(error('requirements.duplicate-slug', `slug "${item.slug}" is used by two pages`, { evidence: `${slugs.get(item.slug)} and ${ia}`, location: `${ia}.slug`, fix: 'give each page its own slug' }));
          slugs.set(item.slug, ia);
        }
        need(out, 'requirements.item', item, 'purpose', ia, 'page purpose');
      } else if (name === 'journeys') {
        need(out, 'requirements.item', item, 'goal', ia, 'journey goal');
        if (needArray(out, 'requirements.item', item, 'steps', ia, { fix: 'list the steps the visitor takes, in order' }))
          item.steps.forEach((st, k) => { if (!str(st)) out.push(error('requirements.item', 'a journey step is empty', { evidence: `steps[${k}] = ${show(st)}`, location: `${ia}.steps[${k}]`, fix: 'write the step or remove it' })); });
      } else need(out, 'requirements.item', item, 'text', ia, `${name} text`);

      const src = ids(item.source);
      if (!src.length || src.some((x) => !str(x))) out.push(error('requirements.missing-source', `an item in ${name} names no source`, { evidence: `source = ${show(item.source)}`, location: `${ia}.source`, fix: `cite the id of the source it came from (${[...known].join(', ') || 'add sources first'}); a fact with no source does not ship` }));
      else for (const x of src) if (!known.has(x)) out.push(error('requirements.unknown-source', `source "${x}" is not in sources[]`, { evidence: `source = ${show(item.source)}; known: ${[...known].join(', ') || 'none'}`, location: `${ia}.source`, fix: `add "${x}" to sources[] with its path or url, or cite an existing source` }));

      if (item.status !== undefined && !ITEM_STATUSES.includes(item.status)) out.push(error('requirements.status', `status ${show(item.status)} is not one of ${ITEM_STATUSES.join(' | ')}`, { evidence: `status = ${show(item.status)}`, location: `${ia}.status`, fix: 'use "confirmed", "placeholder", or omit the key' }));
      if (item.status === 'placeholder') out.push(warning('requirements.placeholder', `${name}: a placeholder — it must render as a visible placeholder, never as an invented fact`, { evidence: show(item.text ?? item.page ?? item.goal), location: ia, fix: 'replace it with the supplied fact and its source when the client sends it' }));
    });
  }
  return out;
}
export const sitemapOf = (doc) => (isObj(doc?.sections) && Array.isArray(doc.sections.sitemap) ? doc.sections.sitemap.filter(isObj) : []);

/* ── stage 2: reference analysis ─────────────────────────────────────────── */
/* Four separate lists keep what was SEEN apart from what was MEASURED, what was
   INFERRED from them, and what is PROPOSED for this project — with what is
   deliberately not copied. Motion cannot be read off a still. */
const LISTS = ['observed', 'measured', 'inferred', 'proposed'];
const isMotion = (item) => typeof item?.category === 'string' && item.category.trim().toLowerCase() === 'motion';

function citations(out, item, key, at, where, allowed) {
  const list = ids(item[key]);
  if (!list.length) { out.push(error('references.uncited', `${key} cites nothing`, { evidence: `${key} = ${show(item[key])}`, location: `${at}.${key}`, fix: `cite the ids of the ${allowed.join(' / ')} items this rests on` })); return; }
  for (const x of list) {
    const w = where.get(x);
    if (!w) out.push(error('references.unknown-id', `${key} cites "${x}", which is not an item id`, { evidence: `${key} = ${show(item[key])}`, location: `${at}.${key}`, fix: `cite an existing ${allowed.join(' / ')} id, or record the evidence first` }));
    else if (!allowed.includes(w.list)) out.push(error('references.wrong-citation', `${key} cites "${x}", a ${w.list} item`, { evidence: `${x} is at ${w.at}`, location: `${at}.${key}`, fix: `${key} cites ${allowed.join(' / ')} items only` }));
  }
}

export function validateReferences(doc, L = 'dna/reference-analysis.json', { root = '.' } = {}) {
  const out = [];
  if (!isObj(doc)) return [error('references.shape', 'the reference analysis is not a JSON object', { evidence: show(doc), location: L, fix: 'start from workflow/templates/reference-analysis.json' })];
  if (!needArray(out, 'references.list', doc, 'references', L, { fix: 'add each reference: {id, kind, url|path, capturedAt, observed, measured, inferred, proposed}' })) return out;

  /* pass 1: every item id, where it lives and what kind of reference holds it */
  const where = new Map();
  doc.references.forEach((r, i) => {
    if (!isObj(r)) return;
    for (const list of LISTS) (Array.isArray(r[list]) ? r[list] : []).forEach((item, k) => {
      if (!isObj(item) || !str(item.id)) return;
      const at = `${L}#references[${i}].${list}[${k}]`;
      if (where.has(item.id)) out.push(error('references.duplicate-id', `item id "${item.id}" is used twice`, { evidence: `${where.get(item.id).at} and ${at}`, location: `${at}.id`, fix: 'ids are unique across the whole file; rename one' }));
      else where.set(item.id, { list, ref: r.id, kind: r.kind, at });
    });
  });

  const refIds = new Set();
  let proposals = 0;
  doc.references.forEach((r, i) => {
    const at = `${L}#references[${i}]`;
    if (!isObj(r)) { out.push(error('references.ref-shape', 'a reference is not an object', { evidence: show(r), location: at, fix: 'write {id, kind, url|path, capturedAt, observed, measured, inferred, proposed}' })); return; }
    if (need(out, 'references.ref', r, 'id', at, 'reference id')) {
      if (refIds.has(r.id)) out.push(error('references.duplicate-ref', `reference id "${r.id}" is used twice`, { evidence: show(r.id), location: `${at}.id`, fix: 'give each reference its own id' }));
      refIds.add(r.id);
    }
    const kindOk = REFERENCE_KINDS.includes(r.kind);
    if (!kindOk) out.push(error('references.kind', `reference kind ${show(r.kind)} is not one of ${REFERENCE_KINDS.join(' | ')}`, { evidence: `kind = ${show(r.kind)}`, location: `${at}.kind`, fix: `set kind to ${REFERENCE_KINDS.join(', ')} — what was actually looked at` }));
    if (!str(r.url) && !str(r.path)) out.push(error('references.locator', 'a reference has neither url nor path', { evidence: `url = ${show(r.url)}, path = ${show(r.path)}`, location: at, fix: 'add the URL that was visited or the path of the capture' }));
    if (str(r.path) && !/^https?:\/\//i.test(r.path)) {
      const f = fileAt(root, r.path);
      if (!f.exists) out.push(error('references.missing-capture', `capture "${r.path}" does not exist`, { evidence: `no file at ${f.abs}`, location: `${at}.path`, fix: 'save the capture at that path (relative to the project root) or correct the path' }));
    }
    need(out, 'references.ref', r, 'capturedAt', at, 'capture date (capturedAt)');
    const staticRef = STATIC_KINDS.includes(r.kind);
    let analysed = 0;

    for (const list of LISTS) {
      if (!needArray(out, 'references.list', r, list, at, { nonEmpty: false, fix: `add ${list} as a list (it may be empty)` })) continue;
      analysed += r[list].length;
      r[list].forEach((item, k) => {
        const ia = `${at}.${list}[${k}]`;
        if (!isObj(item)) { out.push(error('references.item-shape', `a ${list} item is not an object`, { evidence: show(item), location: ia, fix: 'write the item as an object' })); return; }
        if (list !== 'proposed') need(out, 'references.item', item, 'id', ia, `${list} id`);
        if (list === 'observed') need(out, 'references.item', item, 'fact', ia, 'observed fact');
        if (list === 'measured') {
          need(out, 'references.item', item, 'property', ia, 'measured property');
          if (!(typeof item.value === 'number' || str(item.value))) out.push(error('references.item', 'measured value is empty', { evidence: `value = ${show(item.value)}`, location: `${ia}.value`, fix: 'write the measured value with its unit' }));
          need(out, 'references.item', item, 'method', ia, 'measurement method');
        }
        if (list === 'inferred') {
          need(out, 'references.item', item, 'principle', ia, 'inferred principle');
          citations(out, item, 'basedOn', ia, where, ['observed', 'measured']);
        }
        if (list === 'proposed') {
          proposals++;
          need(out, 'references.item', item, 'decision', ia, 'proposed decision');
          citations(out, item, 'derivedFrom', ia, where, ['observed', 'measured', 'inferred']);
          if (!str(item.notCopied)) out.push(error('references.not-copied', 'a proposal does not say what is deliberately not taken from the reference', { evidence: `notCopied = ${show(item.notCopied)}`, location: `${ia}.notCopied`, fix: 'name what this decision leaves behind (the components, the exact values, the layout) — principles, not pixels' }));
        }
        if (isMotion(item) && staticRef) out.push(error('references.motion-from-static', `motion inferred from a static ${r.kind}`, { evidence: `reference ${show(r.id)} is kind "${r.kind}"; ${list} item with category "motion"`, location: ia, fix: 'capture the reference live or as video (kind live|video) and analyse the motion there, or drop the motion claim' }));
        /* a motion principle whose evidence is all stills is the same error one step removed */
        if (isMotion(item) && !staticRef && (list === 'inferred' || list === 'proposed')) {
          const cited = ids(list === 'inferred' ? item.basedOn : item.derivedFrom).map((x) => where.get(x)).filter(Boolean);
          if (cited.length && cited.every((c) => STATIC_KINDS.includes(c.kind)))
            out.push(error('references.motion-from-static', `motion ${list} rests only on static references`, { evidence: `cites ${cited.map((c) => `${c.ref} (${c.kind})`).join(', ')}`, location: ia, fix: 'cite observations from a live or video reference, or drop the motion claim' }));
        }
      });
    }
    if (kindOk && analysed === 0) out.push(error('references.empty', `reference "${r.id}" has no analysis`, { evidence: 'observed, measured, inferred and proposed are all empty', location: at, fix: 'record at least what was observed, or remove the reference' }));
  });
  if (proposals === 0 && doc.references.length) out.push(warning('references.no-proposals', 'the analysis proposes nothing for this project', { evidence: 'no proposed[] item in any reference', location: L, fix: 'turn the inferred principles into proposed decisions, each with notCopied' }));
  return out;
}

/* ── stage 3: images — delegated ─────────────────────────────────────────── */
/* lib/images.mjs owns the manifest and its rules. The storyboard only needs the
   ids it may cite: imageIds() when that module exports it, otherwise images[].id
   (or a top-level array of {id}). */
export function imageIdsOf(doc, mod) {
  if (mod && typeof mod.imageIds === 'function') { try { return new Set(mod.imageIds(doc)); } catch { /* fall through */ } }
  const list = Array.isArray(doc) ? doc : Array.isArray(doc?.images) ? doc.images : [];
  return new Set(list.filter((x) => isObj(x) && str(x.id)).map((x) => x.id));
}
const IMAGES_MODULE = new URL('./images.mjs', import.meta.url).href;
/* spec: the module to load — lib/images.mjs unless a caller (a test) names another */
export async function imagesModule(spec = IMAGES_MODULE) {
  const href = /^(file|data):/.test(spec) ? spec : pathToFileURL(resolve(spec)).href;
  try {
    const mod = await import(href);
    if (typeof mod.validateImagesManifest !== 'function') return { mod: null, why: 'lib/images.mjs exports no validateImagesManifest' };
    return { mod };
  } catch (e) { return { mod: null, why: e.message }; }
}
async function stageImages(ctx) {
  const a = load(ctx, 3);
  if (!a.doc) return a.findings;
  const { mod, why } = await imagesModule(ctx.imagesSpec);
  if (!mod) return [error('images.validator-unavailable', 'image validator unavailable', { evidence: why, location: 'lib/images.mjs', fix: 'restore lib/images.mjs with its validateImagesManifest(projectRoot, manifestPath) export' })];
  try {
    const r = await mod.validateImagesManifest(ctx.root, a.path);
    if (!Array.isArray(r)) return [error('images.validator-result', 'the image validator returned no findings list', { evidence: show(r), location: 'lib/images.mjs', fix: 'validateImagesManifest must return an array of findings' })];
    return r;
  } catch (e) {
    return [error('images.validator-crashed', 'the image validator threw', { evidence: e.message, location: 'lib/images.mjs', fix: 'fix the validator, or the manifest entry it failed on' })];
  }
}

/* ── stage 4: section storyboard ─────────────────────────────────────────── */
const SECTION_TEXT = ['id', 'purpose', 'layout', 'typography', 'background', 'interaction'];
const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/^\/+|\/+$/g, '');

export function validateStoryboard(doc, L = 'dna/section-storyboard.json', { imageIds = null, imagesLoc = 'dna/images.json', sitemap = null } = {}) {
  const out = [];
  if (!isObj(doc)) return [error('storyboard.shape', 'the storyboard is not a JSON object', { evidence: show(doc), location: L, fix: 'start from workflow/templates/section-storyboard.json' })];
  if (!needArray(out, 'storyboard.pages', doc, 'pages', L, { fix: 'add one entry per page: {page, sections[]}' })) return out;
  let unverifiable = false;
  doc.pages.forEach((p, i) => {
    const at = `${L}#pages[${i}]`;
    if (!isObj(p)) { out.push(error('storyboard.page-shape', 'a page is not an object', { evidence: show(p), location: at, fix: 'write {page, sections[]}' })); return; }
    need(out, 'storyboard.field', p, 'page', at, 'page name');
    if (!needArray(out, 'storyboard.sections', p, 'sections', at, { fix: 'storyboard every section of the page in order' })) return;
    const seen = new Set();
    p.sections.forEach((s, k) => {
      const sa = `${at}.sections[${k}]`;
      if (!isObj(s)) { out.push(error('storyboard.section-shape', 'a section is not an object', { evidence: show(s), location: sa, fix: 'write the section as an object' })); return; }
      for (const f of SECTION_TEXT) need(out, 'storyboard.field', s, f, sa, f);
      if (str(s.id)) { if (seen.has(s.id)) out.push(error('storyboard.duplicate-section', `section id "${s.id}" is used twice on this page`, { evidence: show(s.id), location: `${sa}.id`, fix: 'give each section its own id' })); seen.add(s.id); }
      /* the last section has no next; its transitionToNext may be omitted */
      if (k < p.sections.length - 1) need(out, 'storyboard.field', s, 'transitionToNext', sa, 'transition to the next section');
      else if (s.transitionToNext !== undefined && typeof s.transitionToNext !== 'string') out.push(error('storyboard.field', 'transitionToNext is not text', { evidence: show(s.transitionToNext), location: `${sa}.transitionToNext`, fix: 'write it as text, or omit it on the last section' }));
      if (!DENSITIES.includes(s.density)) out.push(error('storyboard.density', `density ${show(s.density)} is not one of ${DENSITIES.join(' | ')}`, { evidence: `density = ${show(s.density)}`, location: `${sa}.density`, fix: `set density to ${DENSITIES.join(', ')}` }));

      const is = s.imageStrategy;
      if (!isObj(is)) out.push(error('storyboard.image-strategy', 'imageStrategy is missing', { evidence: `imageStrategy = ${show(is)}`, location: `${sa}.imageStrategy`, fix: 'write {images: [ids from images.json]} or {none: "why this section carries no image"}' }));
      else {
        const hasImages = Array.isArray(is.images) && is.images.length > 0;
        const hasNone = str(is.none);
        if (hasImages === hasNone) out.push(error('storyboard.image-strategy', hasImages ? 'imageStrategy has both images and none' : 'imageStrategy names no images and no reason for none', { evidence: show(is), location: `${sa}.imageStrategy`, fix: 'either images: [ids from images.json] or none: "<reason>", not both' }));
        if (hasImages) for (const [n, id] of is.images.entries()) {
          if (!str(id)) out.push(error('storyboard.image-id', 'an image id is empty', { evidence: `images[${n}] = ${show(id)}`, location: `${sa}.imageStrategy.images[${n}]`, fix: 'cite an id from images.json' }));
          else if (!imageIds) unverifiable = true;
          else if (!imageIds.has(id)) out.push(error('storyboard.unknown-image', `image "${id}" is not in images.json`, { evidence: `known ids: ${[...imageIds].slice(0, 12).join(', ') || 'none'}`, location: `${sa}.imageStrategy.images[${n}]`, fix: `add "${id}" to ${imagesLoc} with its source and provenance, or cite an existing id` }));
        }
      }

      if (!('motion' in s)) out.push(error('storyboard.motion', 'motion is not declared', { evidence: 'no motion key', location: `${sa}.motion`, fix: 'write motion: {objective, method}, or motion: null for a still section' }));
      else if (s.motion !== null) {
        if (!isObj(s.motion)) out.push(error('storyboard.motion', 'motion is neither null nor {objective, method}', { evidence: show(s.motion), location: `${sa}.motion`, fix: 'write motion: {objective, method} or motion: null' }));
        else { need(out, 'storyboard.motion', s.motion, 'objective', `${sa}.motion`, 'motion objective'); need(out, 'storyboard.motion', s.motion, 'method', `${sa}.motion`, 'motion method'); }
      }
    });

    /* diagnostics: evidence for a human read, never a failure */
    const secs = p.sections.filter(isObj);
    for (let k = 1; k < secs.length; k++) {
      for (const f of ['layout', 'background']) {
        if (str(secs[k][f]) && norm(secs[k][f]) === norm(secs[k - 1][f]))
          out.push(warning(`storyboard.repeated-${f}`, `two adjacent sections share the same ${f}`, { evidence: `${show(secs[k - 1].id)} and ${show(secs[k].id)}: ${f} = ${show(secs[k][f])}`, location: `${at}.sections[${k}].${f}`, fix: `check that the repetition is intended; if not, change one ${f}` }));
      }
    }
    const dens = new Set(secs.map((s) => s.density).filter((d) => DENSITIES.includes(d)));
    if (secs.length >= 3 && dens.size === 1) out.push(warning('storyboard.flat-density', `every section on ${show(p.page)} has density "${[...dens][0]}"`, { evidence: `${secs.length} sections, one density`, location: `${at}.sections`, fix: 'check that the page paces as intended; vary density where the story changes pace' }));
  });
  if (unverifiable) out.push(error('storyboard.images-unverifiable', 'the storyboard cites images, but images.json cannot be read', { evidence: `no readable ${imagesLoc}`, location: imagesLoc, fix: 'write the image manifest (stage 3) so the cited ids can be checked' }));
  if (sitemap) {
    const covered = new Set(doc.pages.filter(isObj).map((p) => norm(p.page)));
    for (const [i, m] of sitemap.entries()) {
      if (!str(m.page) && !str(m.slug)) continue;
      if (!covered.has(norm(m.page)) && !covered.has(norm(m.slug)))
        out.push(warning('storyboard.unplanned-page', `sitemap page ${show(m.page || m.slug)} has no storyboard`, { evidence: `requirements sitemap[${i}] = ${show({ page: m.page, slug: m.slug })}`, location: L, fix: 'storyboard it before it is built, or note why it is out of scope' }));
    }
  }
  return out;
}
export const storyboardHasMotion = (doc) => !!doc && Array.isArray(doc.pages)
  && doc.pages.some((p) => Array.isArray(p?.sections) && p.sections.some((s) => isObj(s) && isObj(s.motion)));

/* ── stage 4: creative mix ───────────────────────────────────────────────── */
/* dna/creative-mix.json records how the page is made, not what it looks like: the
   project, what previous projects must not leak in, at least two directions for a
   site, the planned mix of creative sources (an estimate — 0% of anything is fine),
   and every external resource considered, on a ladder:
     discovered → evaluated → selected | rejected → implemented → verified
   What is checked is honesty, never taste: a cited resource exists in the registry,
   a reference used for ideas (use "inspiration") is never claimed as implemented, an
   implementation names files that exist and a marker found in them, a licence the
   registry cannot vouch for carries a note, and "verified" points at real QA output.
   Custom-built work is first-class (custom[]); a project with no external resource
   at all is valid. */
export const MIX_SCOPES = ['site', 'page', 'component'];
export const MIX_DIMENSIONS = ['original-art-direction', 'editorial-typography-photography', 'real-design-inspiration', 'advanced-motion-3d', 'motion-component-libraries', 'ui-component-inspiration', 'functional-components', 'experimental-effects'];
export const DIRECTION_FIELDS = ['composition', 'imageTreatment', 'typography', 'navigation', 'contentRhythm', 'interactionModel', 'motionLanguage'];
export const RESOURCE_STATUSES = ['discovered', 'evaluated', 'selected', 'rejected', 'implemented', 'verified'];
export const RESOURCE_USES = ['inspiration', 'implementation'];
export const CUSTOM_STATUSES = ['planned', 'implemented', 'verified'];
const BUILT = ['implemented', 'verified'];
const UNVOUCHED_LICENCE = ['unknown', 'restricted', 'paid'];
const SCAN_EXT = /\.(html?|m?js|cjs|jsx|tsx?|vue|svelte|astro)$/i;
const SCAN_SKIP = new Set(['node_modules', '.git', '.gates', 'dna', 'dist', 'build', '.next', '.cache']);

function mixNumbers(out, mix, at, { sum }) {
  if (!isObj(mix)) { out.push(error('creative-mix.mix', 'mix is missing or not an object', { evidence: `mix = ${show(mix)}`, location: at, fix: `write the planned share of each source, e.g. { "original-art-direction": 60, "functional-components": 40 } — keys from ${MIX_DIMENSIONS.join(', ')}` })); return; }
  let total = 0, numeric = true;
  for (const [k, v] of Object.entries(mix)) {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 100) { numeric = false; out.push(error('creative-mix.mix-value', `mix "${k}" is not a percentage`, { evidence: `${k} = ${show(v)}`, location: `${at}.${k}`, fix: 'write a number from 0 to 100 (0 is a valid choice), or remove the key' })); continue; }
    total += v;
    if (!MIX_DIMENSIONS.includes(k)) out.push(warning('creative-mix.unknown-dimension', `mix key "${k}" is not one of the eight dimensions`, { evidence: `known: ${MIX_DIMENSIONS.join(', ')}`, location: `${at}.${k}`, fix: 'use a known dimension if one fits; an extra key is allowed but is not compared across projects' }));
  }
  if (sum && numeric && Math.abs(total - 100) > 2) out.push(warning('creative-mix.mix-sum', `the mix sums to ${total}, not 100 (±2)`, { evidence: Object.entries(mix).map(([k, v]) => `${k} ${v}`).join(', ') || 'empty mix', location: at, fix: 'the mix is a planning estimate, not a measurement — rebalance it so the shares add up to about 100' }));
}

/* evidence a claim of implementation rests on: files on disk, a marker inside them */
function evidenceFiles(out, root, files, at, rule, what) {
  if (!Array.isArray(files) || !files.length || files.some((f) => !str(f))) {
    out.push(error(rule, `${what} names no files`, { evidence: `files = ${show(files)}`, location: at, fix: 'list the project files (relative to the project root) where it lives' }));
    return [];
  }
  const found = [];
  files.forEach((f, k) => {
    const r = fileAt(root, f);
    if (!r.isFile) out.push(error('creative-mix.missing-file', `${what}: file "${f}" does not exist`, { evidence: `no file at ${r.abs}`, location: `${at}[${k}]`, fix: 'implement it in that file, correct the path, or step the status back — a claim without a file is not an implementation' }));
    else found.push(r.abs);
  });
  return found;
}
function markerCheck(out, marker, abs, at, what) {
  if (marker === undefined || marker === null) return;
  if (!str(marker)) { out.push(error('creative-mix.marker', `${what}: marker is empty`, { evidence: `marker = ${show(marker)}`, location: at, fix: 'write a string that appears in the listed files (a class, a data attribute, an import), or remove the key' })); return; }
  if (!abs.length) return;
  const hit = abs.some((p) => { try { return statSync(p).size < 8e6 && readFileSync(p, 'utf8').includes(marker); } catch { return false; } });
  if (!hit) out.push(error('creative-mix.marker-not-found', `${what}: marker "${marker}" is not in any listed file`, { evidence: `searched ${abs.length} file(s)`, location: at, fix: 'the marker proves the implementation is where the files say; put it there, or correct the marker or the file list' }));
}
function projectSources(root, cache) {
  if (cache.texts) return cache;
  cache.deps = new Set();
  try {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    for (const k of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) for (const n of Object.keys(pkg[k] || {})) cache.deps.add(n);
  } catch { /* no package.json */ }
  cache.texts = [];
  const walk = (dir, depth) => {
    if (depth > 6 || cache.texts.length >= 600) return;
    let entries = [];
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (e.isDirectory()) { if (!SCAN_SKIP.has(e.name)) walk(join(dir, e.name), depth + 1); }
      else if (SCAN_EXT.test(e.name)) {
        try { const p = join(dir, e.name); if (statSync(p).size < 4e6) cache.texts.push(readFileSync(p, 'utf8')); } catch { /* unreadable */ }
      }
    }
  };
  walk(root, 0);
  return cache;
}

export function validateCreativeMix(doc, L = 'dna/creative-mix.json', { root = '.', registry = null, gate = null } = {}) {
  const out = [];
  if (!isObj(doc)) return [error('creative-mix.shape', 'the creative mix is not a JSON object', { evidence: show(doc), location: L, fix: 'start from workflow/templates/creative-mix.json' })];

  /* project */
  const p = doc.project;
  let scope = null;
  if (!isObj(p)) out.push(error('creative-mix.project', 'project is missing', { evidence: `project = ${show(p)}`, location: `${L}#project`, fix: 'write project: { name, industry, audience, objectives[], emotion, stack, constraints[], scope }' }));
  else {
    const at = `${L}#project`;
    for (const k of ['name', 'industry', 'audience', 'emotion', 'stack']) need(out, 'creative-mix.project', p, k, at, `project ${k}`);
    if (needArray(out, 'creative-mix.project', p, 'objectives', at, { fix: 'list what the project must achieve, from the requirements matrix' }))
      p.objectives.forEach((o, k) => { if (!str(o)) out.push(error('creative-mix.project', 'an objective is empty', { evidence: `objectives[${k}] = ${show(o)}`, location: `${at}.objectives[${k}]`, fix: 'write the objective or remove it' })); });
    needArray(out, 'creative-mix.project', p, 'constraints', at, { nonEmpty: false, fix: 'list the constraints (stack, budget, assets, brand) — an empty list is allowed' });
    if (MIX_SCOPES.includes(p.scope)) scope = p.scope;
    else out.push(error('creative-mix.scope', `scope ${show(p.scope)} is not one of ${MIX_SCOPES.join(' | ')}`, { evidence: `scope = ${show(p.scope)}`, location: `${at}.scope`, fix: `set scope to ${MIX_SCOPES.join(', ')}` }));
  }

  /* inheritance check: what earlier projects must not leak into this one */
  const ih = doc.inheritanceCheck;
  const ihAt = `${L}#inheritanceCheck`;
  const prev = isObj(ih) && Array.isArray(ih.previousProjects) ? ih.previousProjects : [];
  if (isObj(ih) && ih.previousProjects !== undefined && !Array.isArray(ih.previousProjects)) out.push(error('creative-mix.inheritance', 'previousProjects is not a list', { evidence: show(ih.previousProjects), location: `${ihAt}.previousProjects`, fix: 'write previousProjects: [{ name, patternsNotToInherit: [] }]' }));
  prev.forEach((pp, k) => {
    const at = `${ihAt}.previousProjects[${k}]`;
    if (!isObj(pp)) { out.push(error('creative-mix.inheritance', 'a previous project is not an object', { evidence: show(pp), location: at, fix: 'write { name, patternsNotToInherit: [] }' })); return; }
    need(out, 'creative-mix.inheritance', pp, 'name', at, 'previous project name');
    if (!Array.isArray(pp.patternsNotToInherit)) out.push(error('creative-mix.inheritance', 'patternsNotToInherit is not a list', { evidence: show(pp.patternsNotToInherit), location: `${at}.patternsNotToInherit`, fix: 'list the devices of that project this one must not reuse (it may be empty)' }));
  });
  if (!prev.length && !(isObj(ih) && str(ih.notes))) out.push(warning('creative-mix.inheritance-empty', 'the inheritance check is empty', { evidence: `inheritanceCheck = ${show(ih)}`, location: ihAt, fix: 'name the recent projects whose devices could leak in (projects/, the last build) and what not to inherit — or say in notes why none apply' }));

  /* directions */
  const dirIds = new Set();
  if (needArray(out, 'creative-mix.directions', doc, 'directions', `${L}#`, { fix: 'write the directions considered: { id, name, composition, imageTreatment, typography, navigation, contentRhythm, interactionModel, motionLanguage, mix }' })) {
    const sigs = new Map();
    doc.directions.forEach((d, i) => {
      const at = `${L}#directions[${i}]`;
      if (!isObj(d)) { out.push(error('creative-mix.direction-shape', 'a direction is not an object', { evidence: show(d), location: at, fix: 'write the direction as an object' })); return; }
      if (need(out, 'creative-mix.direction', d, 'id', at, 'direction id')) {
        if (dirIds.has(d.id)) out.push(error('creative-mix.duplicate-direction', `direction id "${d.id}" is used twice`, { evidence: show(d.id), location: `${at}.id`, fix: 'give each direction its own id' }));
        dirIds.add(d.id);
      }
      need(out, 'creative-mix.direction', d, 'name', at, 'direction name');
      let complete = true;
      for (const f of DIRECTION_FIELDS) if (!need(out, 'creative-mix.direction', d, f, at, f)) complete = false;
      if (d.mix !== undefined) mixNumbers(out, d.mix, `${at}.mix`, { sum: false });
      if (complete) {
        const sig = DIRECTION_FIELDS.map((f) => norm(d[f]).replace(/\s+/g, ' ')).join('\u0001');
        if (sigs.has(sig)) out.push(error('creative-mix.identical-directions', `directions ${show(sigs.get(sig))} and ${show(d.id)} are identical`, { evidence: `the same ${DIRECTION_FIELDS.join(', ')}`, location: at, fix: 'a second direction differs in at least one of the seven fields — change what makes it a real alternative, or remove it' }));
        else sigs.set(sig, d.id);
      }
    });
    if (scope === 'site' && doc.directions.length < 2) out.push(error('creative-mix.directions-count', `a site has ${doc.directions.length} direction`, { evidence: 'scope = "site", directions.length < 2', location: `${L}#directions`, fix: 'write at least two genuinely different directions before selecting one' }));
  }
  if (need(out, 'creative-mix.selection', doc, 'selectedDirection', `${L}#`, 'selected direction') && dirIds.size && !dirIds.has(doc.selectedDirection))
    out.push(error('creative-mix.selected-direction', `selectedDirection "${doc.selectedDirection}" is not among the directions`, { evidence: `directions: ${[...dirIds].join(', ')}`, location: `${L}#selectedDirection`, fix: 'select one of the direction ids' }));
  need(out, 'creative-mix.selection', doc, 'selectionReason', `${L}#`, 'selection reason');

  /* the mix — a planning estimate */
  mixNumbers(out, doc.mix, `${L}#mix`, { sum: true });
  need(out, 'creative-mix.mix', doc, 'mixRationale', `${L}#`, 'mix rationale');

  /* resources */
  const cache = {};
  if (needArray(out, 'creative-mix.resources', doc, 'resources', `${L}#`, { nonEmpty: false, fix: 'list every external resource considered (an empty list is valid when everything is custom-built)' })) {
    const seen = new Set();
    doc.resources.forEach((r, i) => {
      const at = `${L}#resources[${i}]`;
      if (!isObj(r)) { out.push(error('creative-mix.resource-shape', 'a resource is not an object', { evidence: show(r), location: at, fix: 'write { id, status, use, reason, intendedUse }' })); return; }
      const rec = str(r.id) && registry ? registry.byId.get(r.id) : null;
      if (need(out, 'creative-mix.resource', r, 'id', at, 'resource id')) {
        if (seen.has(r.id)) out.push(error('creative-mix.duplicate-resource', `resource "${r.id}" is listed twice`, { evidence: show(r.id), location: `${at}.id`, fix: 'one entry per resource; move it along the status ladder instead of adding a second' }));
        seen.add(r.id);
        if (!rec) {
          const probs = (registry?.problems || []).filter((x) => x.severity === 'error').map((x) => x.message);
          out.push(error('creative-mix.unknown-resource', `resource "${r.id}" is not in the registry`, { evidence: registry ? `${registry.resources.length} resource(s) in ${registry.resourcesPath} + the motion techniques${probs.length ? `; registry problems: ${probs.join('; ')}` : ''}` : 'the registry could not be loaded', location: `${at}.id`, fix: `search it (npm run resources -- --query "${r.id}") and cite the registry id, add it to registry/resources.json with licence and verification, or record self-built work under custom[]` }));
        }
      }
      const st = r.status;
      if (!RESOURCE_STATUSES.includes(st)) out.push(error('creative-mix.status', `status ${show(st)} is not one of ${RESOURCE_STATUSES.join(' | ')}`, { evidence: `status = ${show(st)}`, location: `${at}.status`, fix: `set status to ${RESOURCE_STATUSES.join(', ')}` }));
      const committed = st === 'selected' || BUILT.includes(st);
      if ((committed || r.use !== undefined) && !RESOURCE_USES.includes(r.use)) out.push(error('creative-mix.use', `use ${show(r.use)} is not one of ${RESOURCE_USES.join(' | ')}`, { evidence: `use = ${show(r.use)}; status = ${show(st)}`, location: `${at}.use`, fix: 'say how it is used: "inspiration" (ideas only, nothing of it ships) or "implementation" (its code or package ships)' }));
      if ((st === 'selected' || st === 'rejected') && !str(r.reason)) out.push(error('creative-mix.reason', `a ${st} resource gives no reason`, { evidence: `reason = ${show(r.reason)}`, location: `${at}.reason`, fix: `say why it was ${st} — against the brief, the stack, the licence or the mobile/reduced-motion cost` }));
      if (committed) need(out, 'creative-mix.resource', r, 'intendedUse', at, 'intended use');
      if (BUILT.includes(st) && r.use === 'inspiration') out.push(error('creative-mix.inspiration-implemented', `"${r.id}" is inspiration, and inspiration is not an implementation`, { evidence: `use = "inspiration", status = "${st}"`, location: at, fix: 'keep it as inspiration with status selected, or — if its code really ships — set use to "implementation" and give the evidence' }));
      if (gate === 'done' && st === 'selected' && r.use === 'implementation') out.push(error('creative-mix.selected-not-implemented', `"${r.id}" is selected but never implemented`, { evidence: 'status = "selected", use = "implementation" at the done gate', location: `${at}.status`, fix: 'selected but never implemented — implement it, or mark it rejected / inspiration with a reason' }));

      if (BUILT.includes(st) && r.use !== 'inspiration') {
        const ev = r.evidence;
        if (!isObj(ev)) out.push(error('creative-mix.no-evidence', `"${r.id}" is ${st} without evidence`, { evidence: `evidence = ${show(ev)}`, location: `${at}.evidence`, fix: 'write evidence: { files: [project files], marker, dependencies, adaptations, mobile, reducedMotion, qa }' }));
        else {
          const abs = evidenceFiles(out, root, ev.files, `${at}.evidence.files`, 'creative-mix.no-evidence', `"${r.id}"`);
          markerCheck(out, ev.marker, abs, `${at}.evidence.marker`, `"${r.id}"`);
          if (ev.dependencies !== undefined) {
            if (!Array.isArray(ev.dependencies)) out.push(error('creative-mix.dependencies', 'dependencies is not a list', { evidence: show(ev.dependencies), location: `${at}.evidence.dependencies`, fix: 'write dependencies: [{ name, version }]' }));
            else ev.dependencies.forEach((d, k) => {
              const da = `${at}.evidence.dependencies[${k}]`;
              if (!isObj(d) || !str(d.name)) { out.push(error('creative-mix.dependencies', 'a dependency has no name', { evidence: show(d), location: da, fix: 'write { name, version }' })); return; }
              const src = projectSources(root, cache);
              if (!src.deps.has(d.name) && !src.texts.some((t) => t.includes(d.name))) out.push(warning('creative-mix.dependency-not-found', `dependency "${d.name}" is not in package.json or any html/js file`, { evidence: `${src.deps.size} package.json dependencies, ${src.texts.length} source file(s) searched`, location: da, fix: 'add it to the project, or remove it from the list if it is not used' }));
            });
          }
          if (st === 'verified') {
            const qa = Array.isArray(ev.qa) ? ev.qa : [];
            if (!qa.length || qa.some((q) => !str(q))) out.push(error('creative-mix.verified-without-qa', `"${r.id}" is verified without QA evidence`, { evidence: `qa = ${show(ev.qa)}`, location: `${at}.evidence.qa`, fix: 'cite the QA output that shows it working: .gates/screens/*.png, .gates/motion.json (npm run gates writes them)' }));
            else qa.forEach((q, k) => { const f = fileAt(root, q); if (!f.isFile) out.push(error('creative-mix.verified-without-qa', `"${r.id}": QA file "${q}" does not exist`, { evidence: `no file at ${f.abs}`, location: `${at}.evidence.qa[${k}]`, fix: 're-run npm run gates and cite the files it writes' })); });
            for (const k of ['mobile', 'reducedMotion']) if (!str(ev[k])) out.push(error('creative-mix.verified-without-qa', `"${r.id}" is verified but evidence.${k} is empty`, { evidence: `${k} = ${show(ev[k])}`, location: `${at}.evidence.${k}`, fix: k === 'mobile' ? 'say what it does at 390 (seen, not assumed)' : 'say what the reduced-motion state shows (seen, not assumed)' }));
          }
        }
        if (r.use === 'implementation' && rec && UNVOUCHED_LICENCE.includes(rec.license?.commercialUse) && !str(r.licenseNote))
          out.push(error('creative-mix.licence', `"${r.id}" ships, but its commercial use is "${rec.license.commercialUse}" in the registry`, { evidence: `registry licence: ${show(rec.license?.summary)}; commercialUse = ${rec.license.commercialUse}`, location: `${at}.licenseNote`, fix: 'write licenseNote: the licence actually read, the paid plan bought, or the permission obtained — or reimplement it yourself and record it under custom[]' }));
      }
    });
  }

  /* custom-built work */
  if (doc.custom !== undefined && needArray(out, 'creative-mix.custom', doc, 'custom', `${L}#`, { nonEmpty: false, fix: 'write custom: [{ id, description, files, mobile, reducedMotion }]' })) {
    const seen = new Set();
    doc.custom.forEach((c, i) => {
      const at = `${L}#custom[${i}]`;
      if (!isObj(c)) { out.push(error('creative-mix.custom-shape', 'a custom entry is not an object', { evidence: show(c), location: at, fix: 'write { id, description, files, mobile, reducedMotion }' })); return; }
      if (need(out, 'creative-mix.custom', c, 'id', at, 'custom id')) { if (seen.has(c.id)) out.push(error('creative-mix.custom', `custom id "${c.id}" is used twice`, { evidence: show(c.id), location: `${at}.id`, fix: 'give each custom entry its own id' })); seen.add(c.id); }
      need(out, 'creative-mix.custom', c, 'description', at, 'description');
      const cst = c.status ?? 'implemented';
      if (!CUSTOM_STATUSES.includes(cst)) out.push(error('creative-mix.status', `custom status ${show(c.status)} is not one of ${CUSTOM_STATUSES.join(' | ')}`, { evidence: `status = ${show(c.status)}`, location: `${at}.status`, fix: `set status to ${CUSTOM_STATUSES.join(', ')} or omit it (implemented)` }));
      if (cst === 'planned') {
        if (gate === 'done') out.push(error('creative-mix.planned-not-built', `custom "${c.id}" is still planned`, { evidence: 'status = "planned" at the done gate', location: `${at}.status`, fix: 'build it and list its files, or remove it from the mix' }));
        return;
      }
      need(out, 'creative-mix.custom', c, 'mobile', at, 'mobile behaviour');
      need(out, 'creative-mix.custom', c, 'reducedMotion', at, 'reduced-motion state');
      const abs = evidenceFiles(out, root, c.files, `${at}.files`, 'creative-mix.custom', `custom "${c.id}"`);
      markerCheck(out, c.marker, abs, `${at}.marker`, `custom "${c.id}"`);
      if (cst === 'verified') {
        const qa = Array.isArray(c.qa) ? c.qa : [];
        if (!qa.length || qa.some((q) => !str(q))) out.push(error('creative-mix.verified-without-qa', `custom "${c.id}" is verified without QA evidence`, { evidence: `qa = ${show(c.qa)}`, location: `${at}.qa`, fix: 'cite the QA output that shows it working: .gates/screens/*.png, .gates/motion.json' }));
        else qa.forEach((q, k) => { const f = fileAt(root, q); if (!f.isFile) out.push(error('creative-mix.verified-without-qa', `custom "${c.id}": QA file "${q}" does not exist`, { evidence: `no file at ${f.abs}`, location: `${at}.qa[${k}]`, fix: 're-run npm run gates and cite the files it writes' })); });
      }
    });
  }
  return out;
}

/* ── stage 6: visual QA ──────────────────────────────────────────────────── */
/* Written by npm run gates: {page, capturedAt, viewports:[{label,w,h,screenshot}],
   missingWidths:[], motion:{observed, report}}. An array of such records (one per
   page) is accepted too. */
export function validateVisualQa(doc, L = '.gates/visual-qa.json', { root = '.', motionDeclared = null } = {}) {
  const out = [];
  const records = Array.isArray(doc) ? doc : [doc];
  if (!records.length) return [error('qa.shape', 'the visual QA record is empty', { evidence: '[]', location: L, fix: 'run npm run gates on the built page' })];
  records.forEach((q, r) => {
    const at = Array.isArray(doc) ? `${L}#[${r}]` : `${L}#`;
    if (!isObj(q)) { out.push(error('qa.shape', 'the visual QA record is not an object', { evidence: show(q), location: at, fix: 'run npm run gates on the built page' })); return; }
    need(out, 'qa.field', q, 'page', at, 'tested page');
    need(out, 'qa.field', q, 'capturedAt', at, 'capture time (capturedAt)');
    const vps = Array.isArray(q.viewports) ? q.viewports.filter(isObj) : [];
    if (!Array.isArray(q.viewports)) out.push(error('qa.viewports', 'viewports is missing', { evidence: `viewports = ${show(q.viewports)}`, location: `${at}.viewports`, fix: 'run npm run gates; it captures every QA width' }));
    const missing = [...new Set([...missingWidths(vps), ...(Array.isArray(q.missingWidths) ? q.missingWidths : [])])].sort((a, b) => b - a);
    if (missing.length) out.push(error('qa.missing-width', `the page was not checked at ${missing.join(', ')}px`, { evidence: `tested: ${vps.map((v) => v.w).join(', ') || 'none'}; required: ${QA_WIDTHS.join(', ')}`, location: `${at}.viewports`, fix: `re-run npm run gates so every width in ${QA_WIDTHS.join('/')} is captured` }));
    vps.forEach((v, k) => {
      const va = `${at}.viewports[${k}]`;
      if (!str(v.screenshot)) { out.push(error('qa.missing-screenshot', `viewport ${v.label ?? v.w} names no screenshot`, { evidence: `screenshot = ${show(v.screenshot)}`, location: `${va}.screenshot`, fix: 're-run npm run gates; every viewport is captured' })); return; }
      const f = fileAt(root, v.screenshot);
      if (!f.isFile) out.push(error('qa.missing-screenshot', `screenshot for ${v.label ?? v.w} does not exist`, { evidence: `no file at ${f.abs}`, location: `${va}.screenshot`, fix: 're-run npm run gates; the screenshot was moved or deleted' }));
    });
    if (motionDeclared === true) {
      if (q.motion?.observed !== true) out.push(error('qa.motion-not-observed', 'the storyboard declares motion, but QA did not observe it', { evidence: `motion = ${show(q.motion)}`, location: `${at}.motion.observed`, fix: 'run the gate chain with motion capture so the declared motion is seen in the browser' }));
      else if (!fileAt(root, q.motion.report).isFile) out.push(error('qa.motion-report', 'motion was observed but its report does not exist', { evidence: `report = ${show(q.motion.report)}`, location: `${at}.motion.report`, fix: 're-run npm run gates; it writes the motion report' }));
    }
  });
  if (motionDeclared === null) out.push(warning('qa.motion-unchecked', 'motion coverage not checked: the storyboard could not be read', { evidence: 'no readable section-storyboard.json', location: L, fix: 'write the storyboard (stage 4) so declared motion can be matched to QA' }));
  return out;
}

/* ── stage 7: review ─────────────────────────────────────────────────────── */
/* No keyword bans on wording: a defect is concrete when it cites a screenshot that
   exists, a location and a fix. An open defect blocks only the done gate. */
export function validateReview(doc, L = 'dna/review.json', { root = '.', gate = null } = {}) {
  const out = [];
  if (!isObj(doc)) return [error('review.shape', 'the review is not a JSON object', { evidence: show(doc), location: L, fix: 'start from workflow/templates/review.json' })];
  need(out, 'review.field', doc, 'reviewedAt', `${L}#`, 'review date (reviewedAt)');
  if (!needArray(out, 'review.defects', doc, 'defects', `${L}#`, { nonEmpty: false, fix: 'add defects as a list; an empty list means nothing was found' })) return out;
  const seen = new Set();
  doc.defects.forEach((d, i) => {
    const at = `${L}#defects[${i}]`;
    if (!isObj(d)) { out.push(error('review.defect-shape', 'a defect is not an object', { evidence: show(d), location: at, fix: 'write {id, observation, evidence, location, fix, status}' })); return; }
    if (need(out, 'review.field', d, 'id', at, 'defect id')) { if (seen.has(d.id)) out.push(error('review.duplicate-defect', `defect id "${d.id}" is used twice`, { evidence: show(d.id), location: `${at}.id`, fix: 'give each defect its own id' })); seen.add(d.id); }
    need(out, 'review.field', d, 'observation', at, 'observation');
    need(out, 'review.field', d, 'location', at, 'location (page, section, viewport or selector)');
    need(out, 'review.field', d, 'fix', at, 'fix');
    if (!str(d.evidence)) out.push(error('review.missing-evidence', 'the defect cites no screenshot', { evidence: `evidence = ${show(d.evidence)}`, location: `${at}.evidence`, fix: 'capture the defect and cite the screenshot path (relative to the project root)' }));
    else { const f = fileAt(root, d.evidence); if (!f.isFile) out.push(error('review.missing-evidence', 'the cited evidence file does not exist', { evidence: `no file at ${f.abs}`, location: `${at}.evidence`, fix: 'save the screenshot at that path or correct it' })); }
    if (!DEFECT_STATUSES.includes(d.status)) out.push(error('review.status', `status ${show(d.status)} is not one of ${DEFECT_STATUSES.join(' | ')}`, { evidence: `status = ${show(d.status)}`, location: `${at}.status`, fix: 'set status to open, fixed or wontfix' }));
    if (d.status === 'wontfix' && !str(d.reason)) out.push(error('review.wontfix-reason', 'a wontfix defect gives no reason', { evidence: `reason = ${show(d.reason)}`, location: `${at}.reason`, fix: 'state why it is not fixed — it goes into the report as an accepted compromise' }));
    if (d.status === 'open') {
      const make = gate === 'done' ? error : warning;
      out.push(make('review.open-defect', `defect ${show(d.id)} is still open`, { evidence: show(d.observation), location: at, fix: gate === 'done' ? 'fix it and mark it fixed, or mark it wontfix with a reason' : 'fix it before the done gate' }));
    }
  });
  return out;
}

/* ── the run ─────────────────────────────────────────────────────────────── */
/* checkWorkflow(projectRoot, { dnaDir, stages, gate, imagesModule, registry, registryPath }) →
     { root, dnaDir, gate, stages: { n: findings[] }, findings }
   A gate decides the stages; without one, the stages asked for (default: all).
   Stage 4 is the storyboard AND the creative mix; the mix's resource ids resolve against
   the registry option (a loadRegistry() result), else loadRegistry({ resourcesPath: registryPath }),
   which falls back to DNA_REGISTRY_PATH, then registry/resources.json. */
export async function checkWorkflow(projectRoot, { dnaDir, stages, gate = null, imagesModule: imagesSpec, registry = null, registryPath } = {}) {
  const root = resolve(projectRoot);
  if (gate && !GATES[gate]) throw new Error(`no gate named "${gate}" — implementation or done`);
  const ctx = { root, dnaDir: dnaDir ? resolve(dnaDir) : join(root, 'dna'), cache: new Map(), imagesSpec };
  const list = [...new Set(gate ? GATES[gate] : stages?.length ? stages : ALL_STAGES)].filter((n) => n !== 5).sort((a, b) => a - b);
  const quiet = (n) => load(ctx, n).doc;
  const per = {};
  for (const n of list) {
    if (n === 3) { per[3] = await stageImages(ctx); continue; }
    if (n === 4) {
      const sb = load(ctx, 4);
      let f = sb.findings;
      if (sb.doc) {
        const imgDoc = quiet(3);
        const imageIds = imgDoc ? imageIdsOf(imgDoc, (await imagesModule(imagesSpec)).mod) : null;
        const req = quiet(1);
        f = validateStoryboard(sb.doc, sb.loc, { imageIds, imagesLoc: load(ctx, 3).loc, sitemap: req ? sitemapOf(req) : null });
      }
      const cm = load(ctx, 4, CREATIVE_MIX_FILE);
      if (cm.doc) {
        let reg = registry;
        if (!reg) { try { reg = loadRegistry({ resourcesPath: registryPath }); } catch { reg = null; } }
        per[4] = [...f, ...validateCreativeMix(cm.doc, cm.loc, { root, registry: reg, gate })];
      } else per[4] = [...f, ...cm.findings];
      continue;
    }
    const a = load(ctx, n);
    if (!a.doc) { per[n] = a.findings; continue; }
    if (n === 1) per[1] = validateRequirements(a.doc, a.loc);
    if (n === 2) per[2] = validateReferences(a.doc, a.loc, { root });
    if (n === 6) { const sb = quiet(4); per[6] = validateVisualQa(a.doc, a.loc, { root, motionDeclared: sb ? storyboardHasMotion(sb) : null }); }
    if (n === 7) per[7] = validateReview(a.doc, a.loc, { root, gate });
  }
  return { root, dnaDir: ctx.dnaDir, gate, stages: per, findings: Object.values(per).flat() };
}
