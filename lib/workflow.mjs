/* The creative workflow (WORKFLOW.md) — seven stages, one artifact each, and the
 * validators that make them checkable. They check STRUCTURE and TRACEABILITY, never
 * taste: a field is present, an id resolves, a cited file exists, a width was tested.
 * Creative observations (repeated layouts, flat density) are warnings, never errors.
 *
 *   1 requirements      <dna>/requirements-matrix.json
 *   2 references        <dna>/reference-analysis.json
 *   3 images            <dna>/images.json              (validated by lib/images.mjs)
 *   4 storyboard        <dna>/section-storyboard.json
 *   5 implementation    — no artifact; opened by the implementation gate (1–4)
 *   6 visual QA         <project>/.gates/visual-qa.json (written by npm run gates)
 *   7 review            <dna>/review.json
 *
 * <dna> is <project>/dna unless overridden. Paths cited inside artifacts
 * (captures, screenshots, evidence) resolve against the project root.
 * Every finding has the shape of lib/findings.mjs. */
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, resolve, isAbsolute, relative, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { error, warning } from './findings.mjs';
import { QA_WIDTHS, missingWidths } from './viewports.mjs';

export const TEMPLATES = join(dirname(fileURLToPath(import.meta.url)), '..', 'workflow', 'templates');

export const STAGES = Object.freeze({
  1: { name: 'requirements', file: 'requirements-matrix.json', where: 'dna' },
  2: { name: 'reference analysis', file: 'reference-analysis.json', where: 'dna' },
  3: { name: 'images', file: 'images.json', where: 'dna' },
  4: { name: 'section storyboard', file: 'section-storyboard.json', where: 'dna' },
  5: { name: 'implementation', file: null, where: null },
  6: { name: 'visual QA', file: '.gates/visual-qa.json', where: 'root' },
  7: { name: 'review', file: 'review.json', where: 'dna' },
});
export const GATES = Object.freeze({ implementation: [1, 2, 3, 4], done: [1, 2, 3, 4, 6, 7] });
export const ALL_STAGES = [1, 2, 3, 4, 6, 7];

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

function load(ctx, stage) {
  if (ctx.cache.has(stage)) return ctx.cache.get(stage);
  const path = artifactPath(ctx, stage);
  const loc = display(ctx, path);
  let out;
  if (!existsSync(path)) {
    const template = join(TEMPLATES, STAGES[stage].file);
    const fix = stage === 6
      ? `run the gate chain on the built page (npm run gates -- ${ctx.root}); it writes ${loc}`
      : existsSync(template)
        ? `copy workflow/templates/${STAGES[stage].file} into ${display(ctx, ctx.dnaDir)}/ (npm run setup -- <project> does it) and fill it from the sources`
        : `write ${loc} in the shape lib/images.mjs validates`;
    out = { path, loc, doc: null, missing: true, findings: [error('workflow.missing-artifact', `stage ${stage} (${STAGES[stage].name}) has no artifact`, { evidence: `no file at ${path}`, location: loc, fix })] };
  } else {
    try {
      out = { path, loc, doc: JSON.parse(readFileSync(path, 'utf8')), missing: false, findings: [] };
    } catch (e) {
      out = { path, loc, doc: null, missing: false, findings: [error('workflow.invalid-json', `stage ${stage} artifact is not valid JSON`, { evidence: e.message, location: loc, fix: 'repair the JSON syntax at the position the evidence names' })] };
    }
  }
  ctx.cache.set(stage, out);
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
/* checkWorkflow(projectRoot, { dnaDir, stages, gate, imagesModule }) →
     { root, dnaDir, gate, stages: { n: findings[] }, findings }
   A gate decides the stages; without one, the stages asked for (default: all). */
export async function checkWorkflow(projectRoot, { dnaDir, stages, gate = null, imagesModule: imagesSpec } = {}) {
  const root = resolve(projectRoot);
  if (gate && !GATES[gate]) throw new Error(`no gate named "${gate}" — implementation or done`);
  const ctx = { root, dnaDir: dnaDir ? resolve(dnaDir) : join(root, 'dna'), cache: new Map(), imagesSpec };
  const list = [...new Set(gate ? GATES[gate] : stages?.length ? stages : ALL_STAGES)].filter((n) => n !== 5).sort((a, b) => a - b);
  const quiet = (n) => load(ctx, n).doc;
  const per = {};
  for (const n of list) {
    if (n === 3) { per[3] = await stageImages(ctx); continue; }
    const a = load(ctx, n);
    if (!a.doc) { per[n] = a.findings; continue; }
    if (n === 1) per[1] = validateRequirements(a.doc, a.loc);
    if (n === 2) per[2] = validateReferences(a.doc, a.loc, { root });
    if (n === 4) {
      const imgDoc = quiet(3);
      const imageIds = imgDoc ? imageIdsOf(imgDoc, (await imagesModule(imagesSpec)).mod) : null;
      const req = quiet(1);
      per[4] = validateStoryboard(a.doc, a.loc, { imageIds, imagesLoc: load(ctx, 3).loc, sitemap: req ? sitemapOf(req) : null });
    }
    if (n === 6) { const sb = quiet(4); per[6] = validateVisualQa(a.doc, a.loc, { root, motionDeclared: sb ? storyboardHasMotion(sb) : null }); }
    if (n === 7) per[7] = validateReview(a.doc, a.loc, { root, gate });
  }
  return { root, dnaDir: ctx.dnaDir, gate, stages: per, findings: Object.values(per).flat() };
}
