#!/usr/bin/env node
/* Regression tests for the creative workflow validators (WORKFLOW.md, lib/workflow.mjs).
 *
 *   node gates/test/workflow.test.mjs
 *
 * Each stage passes on a complete fixture and fails on the specific defect it
 * exists to catch. What must never happen: an unfilled template passing, a fact
 * with an unknown source, motion read off a still, a proposal with no notCopied,
 * a storyboard citing an image that is not in the manifest, a QA run missing a
 * width or a screenshot, a wontfix with no reason, an open defect passing the done
 * gate — or a creative diagnostic failing the build. The creative mix (stage 4) must
 * never pass a resource the registry does not know, inspiration claimed as an
 * implementation, an implementation whose files or marker are not there, "verified"
 * with no QA output, a site with one direction, or a selected implementation at the
 * done gate — and must pass a project that uses no external resource or 0% motion.
 *
 * Stage 3 is validated by lib/images.mjs (another module); these tests inject stub
 * modules so the workflow's own contract with it is tested deterministically.
 */
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, copyFileSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import {
  checkWorkflow, validateRequirements, validateReferences, validateStoryboard, validateVisualQa, validateReview, validateCreativeMix, TEMPLATES,
} from '../../lib/workflow.mjs';
import { loadRegistry } from '../../lib/registry.mjs';
import { workflowCheck, gate } from '../../lib/build-plan.mjs';
import { QA_VIEWPORTS } from '../../lib/viewports.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
let failures = 0, count = 0;
const check = (name, cond, detail = '') => {
  count++;
  if (cond) console.log(`\x1b[32m✓\x1b[0m ${name}`);
  else { failures++; console.log(`\x1b[31m✗\x1b[0m ${name}${detail ? `\n    ${detail}` : ''}`); }
};
const errs = (f) => f.filter((x) => x.severity === 'error');
const warns = (f) => f.filter((x) => x.severity === 'warning');
const hasRule = (f, rule, sev) => f.some((x) => x.rule === rule && (!sev || x.severity === sev));
const brief = (f) => f.map((x) => `${x.severity}:${x.rule}`).join(', ') || 'none';
const wellFormed = (f) => errs(f).every((x) => x.evidence && x.location && x.fix);
const clone = (o) => JSON.parse(JSON.stringify(o));

const dirs = [];
function project(files = {}) {
  const d = mkdtempSync(join(tmpdir(), 'workflow-'));
  dirs.push(d);
  for (const [rel, body] of Object.entries(files)) {
    if (body === undefined) continue;
    const p = join(d, rel);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, typeof body === 'string' ? body : JSON.stringify(body, null, 2));
  }
  return d;
}

/* ── fixtures: one complete, consistent project ───────────────────────────── */
const REQ = {
  sources: [
    { id: 'brief', kind: 'brief', path: 'BRIEF.md', date: '2026-12-01' },
    { id: 'ticket', kind: 'ticket', url: 'https://tickets.example/49515' },
  ],
  sections: {
    objectives: [{ text: 'Generate consignment leads', source: 'ticket' }],
    content: [{ text: 'Fee schedule', source: 'brief', status: 'placeholder' }, { text: 'Facility address', source: ['brief', 'ticket'] }],
    functionality: [{ text: 'Valuation form', source: 'ticket' }],
    sitemap: [
      { page: 'Home', slug: '/', purpose: 'route to the offer', source: 'ticket' },
      { page: 'FAQ', slug: '/faq', purpose: 'answer objections', source: 'ticket' },
    ],
    journeys: [{ goal: 'Request an offer', steps: ['land', 'read the process', 'submit the form'], source: 'brief' }],
    conversion: [{ text: 'Form submission', source: 'ticket' }],
    brand: [{ text: 'Red #EB0014 on the primary action only', source: 'brief' }],
    limitations: [{ text: 'No inventory pages', source: 'brief' }],
  },
};
const REF = {
  references: [
    {
      id: 'live1', kind: 'live', url: 'https://reference.example', capturedAt: '2026-12-02',
      observed: [{ id: 'o1', fact: 'headline enters line by line', category: 'motion' }, { id: 'o2', fact: 'wide gutters', category: 'layout' }],
      measured: [{ id: 'm1', property: 'side padding at 1440', value: '160px', method: 'getComputedStyle', category: 'layout' }],
      inferred: [{ id: 'i1', principle: 'text arrives at reading pace', basedOn: ['o1'], category: 'motion' }],
      proposed: [{ id: 'p1', decision: 'stepped headline reveal', derivedFrom: ['i1'], notCopied: 'their split-letter effect and timings', category: 'motion' }],
    },
    {
      id: 'shot1', kind: 'screenshot', path: 'refs/shot1.png', capturedAt: '2026-12-02',
      observed: [{ id: 'o3', fact: 'photo bleeds to the right edge', category: 'composition' }],
      measured: [], inferred: [{ id: 'i2', principle: 'image owns one side', basedOn: ['o3', 'm1'] }],
      proposed: [{ decision: 'hero photo bleeds right', derivedFrom: ['i2'], notCopied: 'their crop and their car' }],
    },
  ],
};
const IMAGES = { images: [{ id: 'hero' }, { id: 'facility' }] };
const section = (id, o = {}) => ({
  id, purpose: `purpose of ${id}`, layout: `layout ${id}`, typography: 'Archivo caps', imageStrategy: { images: ['hero'] },
  background: `ground ${id}`, density: 'medium', transitionToNext: 'cut', interaction: 'none', motion: null, ...o,
});
const SB = {
  pages: [
    { page: 'Home', sections: [section('hero', { density: 'low', motion: { objective: 'arrive', method: 'masked line reveal' } }), section('process', { imageStrategy: { none: 'typographic chapter' }, density: 'high' }), section('closer', { imageStrategy: { images: ['facility'] } })] },
    { page: 'FAQ', sections: [section('faq')] },
  ],
};
const QA = {
  page: 'index.html', capturedAt: '2026-12-03T10:00:00Z',
  viewports: QA_VIEWPORTS.map((v) => ({ label: v.label, w: v.w, h: v.h, screenshot: `.gates/shots/${v.label}.png` })),
  missingWidths: [], motion: { observed: true, report: '.gates/motion.json' },
};
const REVIEW = {
  reviewedAt: '2026-12-03',
  defects: [
    { id: 'd1', observation: 'caption touches the bumper at 390', evidence: 'review/d1.png', location: 'Home › hero › 390', fix: 'move the caption onto the floor', status: 'fixed' },
    { id: 'd2', observation: 'footer rule is 1px off at 1024', evidence: 'review/d2.png', location: 'Home › footer › 1024', fix: 'snap to grid', status: 'wontfix', reason: 'sub-pixel rounding; invisible at 1x' },
  ],
};
const PNG = 'png';
const assets = () => ({
  'BRIEF.md': '# brief', 'refs/shot1.png': PNG, 'review/d1.png': PNG, 'review/d2.png': PNG, '.gates/motion.json': '{}',
  ...Object.fromEntries(QA_VIEWPORTS.map((v) => [`.gates/shots/${v.label}.png`, PNG])),
});
/* ── the resource registry the creative mix resolves against: a fixture ───── */
/* Set through the environment, so every checkWorkflow() and every spawned CLI here
   reads the fixture and never the real registry/resources.json (written elsewhere). */
const REG_RESOURCE = (id, o = {}) => ({
  id, name: `Fixture ${id}`, category: 'motion-library', group: 'tween engines', url: `https://example.com/${id}`, repo: null, version: '1.0.0', kind: 'implementation',
  license: { spdx: 'MIT', summary: 'MIT', commercialUse: 'allowed', attribution: 'not-required', paidTier: null, source: `https://example.com/${id}/LICENSE` },
  delivery: 'npm package', frameworks: ['vanilla'], requires: 'none', projectTypes: ['marketing site'], useFor: ['timeline motion'], avoidWhen: ['static pages'],
  performance: 'transform/opacity only', accessibility: 'respects reduced motion when told to', mobile: 'works on touch',
  mcp: { available: false, evidence: null }, verification: { status: 'verified', checkedAt: '2026-12-03', method: 'installed and ran the demo', notes: '' }, tags: ['motion'], ...o,
});
const REGISTRY_DIR = project({
  'resources.json': { version: 1, updated: '2026-12-03', resources: [
    REG_RESOURCE('gsap'),
    REG_RESOURCE('gallery', { category: 'inspiration-gallery', kind: 'inspiration', license: { spdx: null, summary: 'browse only', commercialUse: 'unknown', attribution: 'unknown', paidTier: null, source: 'https://example.com/terms' } }),
    REG_RESOURCE('mystery-lib', { license: { spdx: null, summary: 'no licence file found', commercialUse: 'unknown', attribution: 'unknown', paidTier: null, source: 'https://example.com/mystery' } }),
  ] },
  'techniques/99-fixture-reveal.md': '---\nid: 99-fixture-reveal\nname: Fixture Reveal\nrepo: https://github.com/example/reveal\ncommit: abc123   # 2026-12-01\ndemo: https://example.com/reveal\ndemo_verified: "2026-12-03 renders"\nlicence: MIT\ncopy_allowed: attribution\ncomplexity: low\ntags: [scroll, reveal]\n---\n\n## Use when\n\n- a still photograph enters once\n',
});
process.env.DNA_REGISTRY_PATH = join(REGISTRY_DIR, 'resources.json');
process.env.DNA_TECHNIQUES_DIR = join(REGISTRY_DIR, 'techniques');
const REG = loadRegistry();

const direction = (id, o = {}) => ({
  id, name: `direction ${id}`, composition: `held frames ${id}`, imageTreatment: 'graded building photographs', typography: 'Archivo caps, stepped lines',
  navigation: 'dark glass header', contentRhythm: 'frame, panel, frame', interactionModel: 'scroll only', motionLanguage: 'panels slide over held frames', mix: { 'original-art-direction': 70, 'functional-components': 30 }, ...o,
});
const CM = {
  project: { name: 'Fixture Motors', industry: 'automotive consignment', audience: 'owners of exotic cars', objectives: ['consignment leads'], emotion: 'calm confidence', stack: 'static html + gsap', constraints: ['no inventory pages'], scope: 'site' },
  inheritanceCheck: { previousProjects: [{ name: 'Gold Coast', patternsNotToInherit: ['form border beam'] }], notes: '' },
  directions: [direction('a'), direction('b', { composition: 'bound record of plates', motionLanguage: 'none — a still record' })],
  selectedDirection: 'a', selectionReason: 'held frames carry the facility story',
  mix: { 'original-art-direction': 50, 'editorial-typography-photography': 30, 'motion-component-libraries': 10, 'functional-components': 10, 'advanced-motion-3d': 0 },
  mixRationale: 'the building and the type carry it; one tween engine for the panels',
  resources: [
    { id: 'gsap', status: 'verified', use: 'implementation', reason: 'already pinned in the stack', intendedUse: 'panel timeline',
      evidence: { files: ['js/site.js'], marker: 'gsap.timeline', dependencies: [{ name: 'gsap', version: '3.15.0' }], adaptations: 'own easing tokens', mobile: 'shorter travel at 390, seen', reducedMotion: 'panels static, seen', qa: ['.gates/screens/390.png', '.gates/motion.json'] } },
    { id: 'gallery', status: 'selected', use: 'inspiration', reason: 'held-frame compositions', intendedUse: 'study the framing' },
    { id: '99-fixture-reveal', status: 'rejected', reason: 'one reveal device is enough' },
    { id: 'mystery-lib', status: 'evaluated' },
  ],
  custom: [{ id: 'hairline-rules', description: 'two red rules grow per chapter', files: ['index.html'], marker: 'data-rule', mobile: 'rules shorten at 390', reducedMotion: 'rules drawn, no growth' }],
};
const MIX_FILES = () => ({
  'index.html': '<!doctype html><main><hr data-rule></main><script src="js/site.js"></script>',
  'js/site.js': 'const tl = gsap.timeline();\n',
  'package.json': { name: 'fixture', dependencies: { gsap: '3.15.0' } },
  '.gates/screens/390.png': PNG, '.gates/motion.json': '{}',
});
const full = (over = {}) => project({
  ...assets(), ...MIX_FILES(), 'dna/creative-mix.json': CM,
  'dna/requirements-matrix.json': REQ, 'dna/reference-analysis.json': REF, 'dna/images.json': IMAGES,
  'dna/section-storyboard.json': SB, '.gates/visual-qa.json': QA, 'dna/review.json': REVIEW, ...over,
});

/* stub image validators: lib/images.mjs is another module's; its contract is what is tested here */
const stubs = project({
  'pass.mjs': 'export function validateImagesManifest(root, p) { return []; }\n',
  'fail.mjs': "export function validateImagesManifest(root, p) { return [{ severity: 'error', rule: 'images.stub', message: 'stub says no', evidence: p, location: 'dna/images.json', fix: 'n/a' }]; }\n",
  'throws.mjs': "export function validateImagesManifest() { throw new Error('boom'); }\n",
  'noexport.mjs': 'export const x = 1;\n',
  'async.mjs': 'export async function validateImagesManifest() { return []; }\n',
});
const PASS = join(stubs, 'pass.mjs');

/* ── stage 1 ─────────────────────────────────────────────────────────────── */
{
  const f = validateRequirements(REQ);
  check('stage 1 · a complete matrix has no errors', errs(f).length === 0, brief(f));
  check('stage 1 · a placeholder is allowed and listed as a warning', hasRule(f, 'requirements.placeholder', 'warning'));

  const unknown = clone(REQ); unknown.sections.objectives[0].source = 'email-from-nobody';
  const fu = validateRequirements(unknown);
  check('stage 1 · an unknown source id is an error', hasRule(fu, 'requirements.unknown-source', 'error'), brief(fu));
  check('stage 1 · …and the error carries evidence, location and fix', wellFormed(fu) && errs(fu)[0].location.includes('objectives[0].source'));

  const none = clone(REQ); delete none.sections.brand[0].source;
  check('stage 1 · an item with no source is an error', hasRule(validateRequirements(none), 'requirements.missing-source', 'error'));

  const noSection = clone(REQ); delete noSection.sections.journeys;
  check('stage 1 · a missing section is an error', hasRule(validateRequirements(noSection), 'requirements.section', 'error'));

  const badKind = clone(REQ); badKind.sources[0].kind = 'rumour';
  check('stage 1 · a source kind outside the list is an error', hasRule(validateRequirements(badKind), 'requirements.source-kind', 'error'));

  const noLoc = clone(REQ); delete noLoc.sources[1].url;
  check('stage 1 · a source with neither path nor url is an error', hasRule(validateRequirements(noLoc), 'requirements.source-locator', 'error'));

  const dupSlug = clone(REQ); dupSlug.sections.sitemap[1].slug = '/';
  check('stage 1 · two pages with one slug is an error', hasRule(validateRequirements(dupSlug), 'requirements.duplicate-slug', 'error'));

  const emptyStep = clone(REQ); emptyStep.sections.journeys[0].steps.push('');
  check('stage 1 · an empty journey step is an error', hasRule(validateRequirements(emptyStep), 'requirements.item', 'error'));
}

/* ── stage 2 ─────────────────────────────────────────────────────────────── */
{
  const root = project({ 'refs/shot1.png': PNG });
  const f = validateReferences(REF, 'dna/reference-analysis.json', { root });
  check('stage 2 · a complete analysis has no errors', errs(f).length === 0, brief(f));

  const still = clone(REF); still.references[1].observed.push({ id: 'o9', fact: 'the photo slides in', category: 'motion' });
  const fs1 = validateReferences(still, 'x', { root });
  check('stage 2 · motion observed on a screenshot is an error ("motion inferred from a static screenshot")', hasRule(fs1, 'references.motion-from-static', 'error') && errs(fs1).some((e) => /static screenshot/.test(e.message)), brief(fs1));

  const img = clone(REF); img.references[1].kind = 'image'; img.references[1].inferred[0].category = 'Motion';
  check('stage 2 · a motion principle on an image reference is an error (case-insensitive)', hasRule(validateReferences(img, 'x', { root }), 'references.motion-from-static', 'error'));

  const indirect = clone(REF); indirect.references[0].inferred.push({ id: 'i3', principle: 'things slide', basedOn: ['o3'], category: 'motion' });
  check('stage 2 · a motion principle resting only on stills is an error even on a live reference', hasRule(validateReferences(indirect, 'x', { root }), 'references.motion-from-static', 'error'));

  const ghost = clone(REF); ghost.references[0].inferred[0].basedOn = ['o1', 'o404'];
  const fg = validateReferences(ghost, 'x', { root });
  check('stage 2 · an inferred principle citing an unknown id is an error', hasRule(fg, 'references.unknown-id', 'error') && wellFormed(fg), brief(fg));

  const ghostP = clone(REF); ghostP.references[0].proposed[0].derivedFrom = ['nothing'];
  check('stage 2 · a proposal citing an unknown id is an error', hasRule(validateReferences(ghostP, 'x', { root }), 'references.unknown-id', 'error'));

  const wrong = clone(REF); wrong.references[0].inferred.push({ id: 'i4', principle: 'p', basedOn: ['i1'] });
  check('stage 2 · basedOn citing another inference (not evidence) is an error', hasRule(validateReferences(wrong, 'x', { root }), 'references.wrong-citation', 'error'));

  const copied = clone(REF); delete copied.references[0].proposed[0].notCopied;
  check('stage 2 · a proposal without notCopied is an error', hasRule(validateReferences(copied, 'x', { root }), 'references.not-copied', 'error'));

  const lost = clone(REF); lost.references[1].path = 'refs/missing.png';
  check('stage 2 · a capture path that does not exist is an error', hasRule(validateReferences(lost, 'x', { root }), 'references.missing-capture', 'error'));

  const dup = clone(REF); dup.references[1].observed[0].id = 'o1';
  check('stage 2 · an item id used twice is an error', hasRule(validateReferences(dup, 'x', { root }), 'references.duplicate-id', 'error'));
}

/* ── stage 3: the contract with lib/images.mjs ───────────────────────────── */
{
  const d = full();
  const ok = await checkWorkflow(d, { stages: [3], imagesModule: PASS });
  check('stage 3 · findings come from validateImagesManifest (stub: none)', errs(ok.findings).length === 0, brief(ok.findings));
  const bad = await checkWorkflow(d, { stages: [3], imagesModule: join(stubs, 'fail.mjs') });
  check('stage 3 · the image validator\'s errors are passed through', hasRule(bad.findings, 'images.stub', 'error'));
  const asyncOk = await checkWorkflow(d, { stages: [3], imagesModule: join(stubs, 'async.mjs') });
  check('stage 3 · an async validator is awaited', errs(asyncOk.findings).length === 0, brief(asyncOk.findings));
  const missing = await checkWorkflow(d, { stages: [3], imagesModule: join(stubs, 'does-not-exist.mjs') });
  check('stage 3 · a missing module is one error: "image validator unavailable"', errs(missing.findings).length === 1 && missing.findings[0].message === 'image validator unavailable' && wellFormed(missing.findings), brief(missing.findings));
  const noExport = await checkWorkflow(d, { stages: [3], imagesModule: join(stubs, 'noexport.mjs') });
  check('stage 3 · a module without validateImagesManifest is "unavailable" too', hasRule(noExport.findings, 'images.validator-unavailable', 'error'));
  const threw = await checkWorkflow(d, { stages: [3], imagesModule: join(stubs, 'throws.mjs') });
  check('stage 3 · a validator that throws is an error, not a crash', hasRule(threw.findings, 'images.validator-crashed', 'error'));
  const absent = await checkWorkflow(full({ 'dna/images.json': undefined }), { stages: [3], imagesModule: PASS });
  check('stage 3 · a missing images.json is a missing-artifact error', hasRule(absent.findings, 'workflow.missing-artifact', 'error'));
}

/* ── stage 4 ─────────────────────────────────────────────────────────────── */
{
  const ids = new Set(['hero', 'facility']);
  const map = REQ.sections.sitemap;
  const f = validateStoryboard(SB, 'sb', { imageIds: ids, sitemap: map });
  check('stage 4 · a complete storyboard has no errors', errs(f).length === 0, brief(f));

  const ghost = clone(SB); ghost.pages[0].sections[0].imageStrategy.images = ['hero', 'lift-shot'];
  const fg = validateStoryboard(ghost, 'sb', { imageIds: ids });
  check('stage 4 · an image id not in images.json is an error', hasRule(fg, 'storyboard.unknown-image', 'error') && wellFormed(fg), brief(fg));

  check('stage 4 · cited images with no readable images.json are an error', hasRule(validateStoryboard(SB, 'sb', { imageIds: null }), 'storyboard.images-unverifiable', 'error'));

  const empty = clone(SB); empty.pages[0].sections[1].purpose = '  ';
  check('stage 4 · an empty required field is an error', hasRule(validateStoryboard(empty, 'sb', { imageIds: ids }), 'storyboard.field', 'error'));

  const noMotion = clone(SB); delete noMotion.pages[0].sections[1].motion;
  check('stage 4 · an undeclared motion key is an error (null is the still declaration)', hasRule(validateStoryboard(noMotion, 'sb', { imageIds: ids }), 'storyboard.motion', 'error'));

  const halfMotion = clone(SB); halfMotion.pages[0].sections[0].motion = { objective: 'arrive' };
  check('stage 4 · motion without a method is an error', hasRule(validateStoryboard(halfMotion, 'sb', { imageIds: ids }), 'storyboard.motion', 'error'));

  const both = clone(SB); both.pages[0].sections[0].imageStrategy = { images: ['hero'], none: 'because' };
  check('stage 4 · imageStrategy with both images and none is an error', hasRule(validateStoryboard(both, 'sb', { imageIds: ids }), 'storyboard.image-strategy', 'error'));

  const dens = clone(SB); dens.pages[0].sections[0].density = 'airy';
  check('stage 4 · density outside low|medium|high is an error', hasRule(validateStoryboard(dens, 'sb', { imageIds: ids }), 'storyboard.density', 'error'));

  const last = clone(SB); delete last.pages[0].sections[2].transitionToNext;
  check('stage 4 · the last section may omit transitionToNext', errs(validateStoryboard(last, 'sb', { imageIds: ids })).length === 0);

  /* diagnostics are warnings, never errors */
  const flat = clone(SB);
  flat.pages[0].sections.forEach((s) => { s.layout = 'split 50/50'; s.background = 'black'; s.density = 'medium'; });
  flat.pages.pop();
  const fw = validateStoryboard(flat, 'sb', { imageIds: ids, sitemap: map });
  check('stage 4 · same layout in adjacent sections → warning', hasRule(fw, 'storyboard.repeated-layout', 'warning'));
  check('stage 4 · same background in adjacent sections → warning', hasRule(fw, 'storyboard.repeated-background', 'warning'));
  check('stage 4 · one density across the page → warning', hasRule(fw, 'storyboard.flat-density', 'warning'));
  check('stage 4 · a sitemap page with no storyboard → warning', hasRule(fw, 'storyboard.unplanned-page', 'warning'));
  check('stage 4 · …and none of the diagnostics is an error', errs(fw).length === 0, brief(errs(fw)));
}

/* ── stage 4: creative mix ───────────────────────────────────────────────── */
{
  const root = project(MIX_FILES());
  const v = (doc, o = {}) => validateCreativeMix(doc, 'cm', { root, registry: REG, ...o });
  const f = v(CM);
  check('creative mix · a valid site mix has no errors', errs(f).length === 0, brief(f));
  check('creative mix · …and no warnings either', warns(f).length === 0, brief(f));
  check('creative mix · it passes the done gate too (nothing selected-for-implementation is left)', errs(v(CM, { gate: 'done' })).length === 0, brief(errs(v(CM, { gate: 'done' }))));

  const unknown = clone(CM); unknown.resources.push({ id: 'shiny-new-lib', status: 'discovered' });
  const fu = v(unknown);
  check('creative mix · a resource id not in the registry is an error', hasRule(fu, 'creative-mix.unknown-resource', 'error') && wellFormed(fu), brief(fu));

  const technique = clone(CM); technique.resources[2] = { id: '99-fixture-reveal', status: 'selected', use: 'inspiration', reason: 'framing only', intendedUse: 'study' };
  check('creative mix · a motion technique id resolves (techniques are part of the registry)', errs(v(technique)).length === 0, brief(errs(v(technique))));

  const insp = clone(CM); insp.resources[1].status = 'implemented'; insp.resources[1].evidence = { files: ['index.html'] };
  const fi = v(insp);
  check('creative mix · inspiration marked implemented is an error ("inspiration is not an implementation")', hasRule(fi, 'creative-mix.inspiration-implemented', 'error') && errs(fi).some((e) => /inspiration is not an implementation/.test(e.message)), brief(fi));

  const lost = clone(CM); lost.resources[0].evidence.files = ['js/nope.js'];
  const fl = v(lost);
  check('creative mix · implemented with a file that does not exist is an error', hasRule(fl, 'creative-mix.missing-file', 'error') && wellFormed(fl), brief(fl));

  const nofiles = clone(CM); delete nofiles.resources[0].evidence.files;
  check('creative mix · implemented without evidence.files is an error', hasRule(v(nofiles), 'creative-mix.no-evidence', 'error'));
  const noev = clone(CM); delete noev.resources[0].evidence;
  check('creative mix · implemented without any evidence is an error', hasRule(v(noev), 'creative-mix.no-evidence', 'error'));

  const marker = clone(CM); marker.resources[0].evidence.marker = 'ScrollSmoother.create';
  check('creative mix · a marker absent from every listed file is an error', hasRule(v(marker), 'creative-mix.marker-not-found', 'error'), brief(v(marker)));

  const noQa = clone(CM); delete noQa.resources[0].evidence.qa;
  check('creative mix · verified without QA files is an error', hasRule(v(noQa), 'creative-mix.verified-without-qa', 'error'));
  const ghostQa = clone(CM); ghostQa.resources[0].evidence.qa = ['.gates/screens/1920.png'];
  check('creative mix · verified citing a QA file that does not exist is an error', hasRule(v(ghostQa), 'creative-mix.verified-without-qa', 'error'));
  const noRm = clone(CM); noRm.resources[0].evidence.reducedMotion = '';
  check('creative mix · verified without the reduced-motion note is an error', hasRule(v(noRm), 'creative-mix.verified-without-qa', 'error'));
  const implOnly = clone(CM); implOnly.resources[0].status = 'implemented'; delete implOnly.resources[0].evidence.qa;
  check('creative mix · implemented (not yet verified) needs no QA', errs(v(implOnly)).length === 0, brief(errs(v(implOnly))));

  const one = clone(CM); one.directions = [one.directions[0]];
  check('creative mix · a site with one direction is an error', hasRule(v(one), 'creative-mix.directions-count', 'error'));
  const onePage = clone(one); onePage.project.scope = 'page';
  check('creative mix · …but a page may have one', errs(v(onePage)).length === 0, brief(errs(v(onePage))));

  const twins = clone(CM); twins.directions[1] = direction('b', { name: 'another name', composition: 'Held  frames A', mix: { 'experimental-effects': 100 } });
  const ft = v(twins);
  check('creative mix · two directions identical on all seven fields are an error', hasRule(ft, 'creative-mix.identical-directions', 'error'), brief(ft));

  const sel = clone(CM); sel.selectedDirection = 'c';
  check('creative mix · a selectedDirection that is not a direction is an error', hasRule(v(sel), 'creative-mix.selected-direction', 'error'));

  const noReason = clone(CM); delete noReason.resources[2].reason;
  check('creative mix · rejected without a reason is an error', hasRule(v(noReason), 'creative-mix.reason', 'error'));

  const badEnum = clone(CM); badEnum.resources[3].status = 'shortlisted';
  check('creative mix · a status outside the ladder is an error', hasRule(v(badEnum), 'creative-mix.status', 'error'));
  const badUse = clone(CM); badUse.resources[1].use = 'vibes';
  check('creative mix · a use outside inspiration|implementation is an error', hasRule(v(badUse), 'creative-mix.use', 'error'));
  const badScope = clone(CM); badScope.project.scope = 'universe';
  check('creative mix · a scope outside site|page|component is an error', hasRule(v(badScope), 'creative-mix.scope', 'error'));

  const lic = clone(CM); lic.resources[3] = { id: 'mystery-lib', status: 'implemented', use: 'implementation', intendedUse: 'tilt cards', evidence: { files: ['js/site.js'] } };
  check('creative mix · shipping a resource whose licence is unknown, with no licenseNote, is an error', hasRule(v(lic), 'creative-mix.licence', 'error'), brief(v(lic)));
  lic.resources[3].licenseNote = 'author granted commercial use by mail, 2026-12-02, saved in dna/permissions/mystery.eml';
  check('creative mix · …and a licenseNote clears it', !hasRule(v(lic), 'creative-mix.licence'), brief(v(lic)));

  const pending = clone(CM); pending.resources[3] = { id: 'mystery-lib', status: 'selected', use: 'implementation', reason: 'tilt cards', intendedUse: 'tilt cards', licenseNote: 'pending' };
  check('creative mix · a selected implementation is fine before the done gate', errs(v(pending)).length === 0, brief(errs(v(pending))));
  const fd = v(pending, { gate: 'done' });
  check('creative mix · …and an error under --gate done ("selected but never implemented")', hasRule(fd, 'creative-mix.selected-not-implemented', 'error') && errs(fd).some((e) => /selected but never implemented/.test(e.fix)), brief(fd));

  const plain = clone(CM); plain.resources = []; plain.mix = { 'original-art-direction': 80, 'functional-components': 20 };
  check('creative mix · a project using no external resource (custom only) passes', errs(v(plain)).length === 0 && errs(v(plain, { gate: 'done' })).length === 0, brief(v(plain)));

  const still = clone(CM); still.mix = { 'original-art-direction': 60, 'editorial-typography-photography': 40, 'advanced-motion-3d': 0, 'experimental-effects': 0 };
  const fs0 = v(still);
  check('creative mix · 0% advanced motion passes, with no warning about it', errs(fs0).length === 0 && !fs0.some((x) => /mix/.test(x.rule)), brief(fs0));

  const sum = clone(CM); sum.mix = { 'original-art-direction': 50, 'functional-components': 20 };
  const fsum = v(sum);
  check('creative mix · a mix that does not sum to 100 is a warning (a planning estimate), not an error', hasRule(fsum, 'creative-mix.mix-sum', 'warning') && errs(fsum).length === 0 && /planning estimate/.test(fsum.find((x) => x.rule === 'creative-mix.mix-sum').fix));
  const extra = clone(CM); extra.mix = { 'original-art-direction': 90, 'client-photography': 10 };
  check('creative mix · an unknown mix key is a warning', hasRule(v(extra), 'creative-mix.unknown-dimension', 'warning') && errs(v(extra)).length === 0);
  const nan = clone(CM); nan.mix['functional-components'] = 'lots';
  check('creative mix · a mix value that is not a percentage is an error', hasRule(v(nan), 'creative-mix.mix-value', 'error'));
  const noInh = clone(CM); noInh.inheritanceCheck = { previousProjects: [], notes: '' };
  check('creative mix · an empty inheritance check is a warning', hasRule(v(noInh), 'creative-mix.inheritance-empty', 'warning') && errs(v(noInh)).length === 0);
  const dep = clone(CM); dep.resources[0].evidence.dependencies.push({ name: 'three', version: '0.180.0' });
  check('creative mix · a dependency found in neither package.json nor any html/js file is a warning', hasRule(v(dep), 'creative-mix.dependency-not-found', 'warning') && errs(v(dep)).length === 0);

  const custom = clone(CM); custom.custom[0].files = ['css/rules.css'];
  check('creative mix · a custom entry whose file does not exist is an error', hasRule(v(custom), 'creative-mix.missing-file', 'error'));
  const planned = clone(CM); planned.custom[0] = { id: 'hairline-rules', description: 'two red rules', status: 'planned' };
  check('creative mix · a planned custom entry needs no files before the build…', errs(v(planned)).length === 0, brief(errs(v(planned))));
  check('creative mix · …but is an error under --gate done', hasRule(v(planned, { gate: 'done' }), 'creative-mix.planned-not-built', 'error'));
  const cver = clone(CM); cver.custom[0].status = 'verified';
  check('creative mix · a verified custom entry without QA files is an error', hasRule(v(cver), 'creative-mix.verified-without-qa', 'error'));
  cver.custom[0].qa = ['.gates/screens/390.png'];
  check('creative mix · …and passes with QA files that exist', errs(v(cver)).length === 0, brief(errs(v(cver))));

  const tpl = JSON.parse(readFileSync(join(TEMPLATES, 'creative-mix.json'), 'utf8'));
  check('creative mix · the unfilled template fails', errs(v(tpl)).length > 0);

  /* through checkWorkflow: stage 4 is storyboard + creative mix */
  const absent = await checkWorkflow(full({ 'dna/creative-mix.json': undefined }), { stages: [4], imagesModule: PASS });
  check('creative mix · stage 4 without dna/creative-mix.json is a missing-artifact error', hasRule(absent.findings, 'workflow.missing-artifact', 'error') && absent.findings.some((x) => /creative-mix\.json/.test(x.location) && /npm run resources/.test(x.fix)), brief(absent.findings));
  const viaOpt = await checkWorkflow(full({ 'dna/creative-mix.json': unknown }), { stages: [4], imagesModule: PASS, registry: REG });
  check('creative mix · checkWorkflow takes an injected registry and reports through stage 4', hasRule(viaOpt.stages[4], 'creative-mix.unknown-resource', 'error'));
  const doneGate = await checkWorkflow(full({ 'dna/creative-mix.json': pending }), { gate: 'done', imagesModule: PASS });
  check('creative mix · --gate done closes on a still-selected implementation resource', hasRule(doneGate.findings, 'creative-mix.selected-not-implemented', 'error'));
  const implGate = await checkWorkflow(full({ 'dna/creative-mix.json': pending }), { gate: 'implementation', imagesModule: PASS });
  check('creative mix · …while --gate implementation stays open for it', errs(implGate.findings).length === 0, brief(errs(implGate.findings)));
}

/* ── stage 6 ─────────────────────────────────────────────────────────────── */
{
  const d = full();
  const f = validateVisualQa(QA, 'qa', { root: d, motionDeclared: true });
  check('stage 6 · complete QA has no errors', errs(f).length === 0, brief(f));

  const narrow = clone(QA); narrow.viewports = narrow.viewports.filter((v) => v.w !== 768);
  const fn = validateVisualQa(narrow, 'qa', { root: d, motionDeclared: false });
  check('stage 6 · a missing QA width is an error', hasRule(fn, 'qa.missing-width', 'error') && /768/.test(errs(fn)[0].message), brief(fn));

  const reported = clone(QA); reported.missingWidths = [1024];
  check('stage 6 · a width the runner reported missing is an error', hasRule(validateVisualQa(reported, 'qa', { root: d, motionDeclared: false }), 'qa.missing-width', 'error'));

  const lost = clone(QA); lost.viewports[2].screenshot = '.gates/shots/nope.png';
  const fl = validateVisualQa(lost, 'qa', { root: d, motionDeclared: false });
  check('stage 6 · a missing screenshot file is an error', hasRule(fl, 'qa.missing-screenshot', 'error') && wellFormed(fl), brief(fl));

  const still = clone(QA); still.motion = { observed: false, report: null };
  check('stage 6 · declared motion that QA did not observe is an error', hasRule(validateVisualQa(still, 'qa', { root: d, motionDeclared: true }), 'qa.motion-not-observed', 'error'));
  check('stage 6 · …and no error when the storyboard declares no motion', errs(validateVisualQa(still, 'qa', { root: d, motionDeclared: false })).length === 0);
  check('stage 6 · an unreadable storyboard leaves motion unchecked, as a warning', hasRule(validateVisualQa(QA, 'qa', { root: d, motionDeclared: null }), 'qa.motion-unchecked', 'warning'));

  const r = await checkWorkflow(full({ '.gates/visual-qa.json': undefined }), { stages: [6] });
  check('stage 6 · no visual-qa.json is a missing-artifact error that says how to make it', hasRule(r.findings, 'workflow.missing-artifact', 'error') && /npm run gates/.test(r.findings[0].fix));
}

/* ── stage 7 ─────────────────────────────────────────────────────────────── */
{
  const d = full();
  check('stage 7 · a complete review has no errors', errs(validateReview(REVIEW, 'rv', { root: d })).length === 0, brief(validateReview(REVIEW, 'rv', { root: d })));

  const lazy = clone(REVIEW); delete lazy.defects[1].reason;
  check('stage 7 · wontfix without a reason is an error', hasRule(validateReview(lazy, 'rv', { root: d }), 'review.wontfix-reason', 'error'));

  const noShot = clone(REVIEW); noShot.defects[0].evidence = 'review/none.png';
  const fe = validateReview(noShot, 'rv', { root: d });
  check('stage 7 · evidence that does not exist is an error', hasRule(fe, 'review.missing-evidence', 'error') && wellFormed(fe));

  const vague = clone(REVIEW); vague.defects[0].location = ''; vague.defects[0].fix = ' ';
  const fv = validateReview(vague, 'rv', { root: d });
  check('stage 7 · an empty location and an empty fix are errors', errs(fv).filter((e) => e.rule === 'review.field').length === 2, brief(fv));

  const open = clone(REVIEW); open.defects[0].status = 'open';
  check('stage 7 · an open defect is a warning outside the done gate', hasRule(validateReview(open, 'rv', { root: d }), 'review.open-defect', 'warning') && errs(validateReview(open, 'rv', { root: d })).length === 0);
  check('stage 7 · …and an error under --gate done', hasRule(validateReview(open, 'rv', { root: d, gate: 'done' }), 'review.open-defect', 'error'));

  check('stage 7 · an empty defect list is a valid review', errs(validateReview({ reviewedAt: '2026-12-03', defects: [] }, 'rv', { root: d })).length === 0);
}

/* ── templates fail by design ────────────────────────────────────────────── */
{
  const d = project();
  mkdirSync(join(d, 'dna'));
  const files = readdirSync(TEMPLATES).filter((f) => f.endsWith('.json'));
  for (const f of files) copyFileSync(join(TEMPLATES, f), join(d, 'dna', f));
  check('templates · the stage templates exist (creative-mix.json included)', ['requirements-matrix.json', 'reference-analysis.json', 'section-storyboard.json', 'creative-mix.json', 'review.json'].every((f) => files.includes(f)), files.join(', '));
  const r = await checkWorkflow(d, { stages: [1, 2, 4, 7], imagesModule: PASS });
  for (const n of [1, 2, 4, 7]) check(`templates · an unfilled stage ${n} template fails`, errs(r.stages[n]).length > 0);
}

/* ── the gates ───────────────────────────────────────────────────────────── */
{
  const d = full();
  const impl = await checkWorkflow(d, { gate: 'implementation', imagesModule: PASS });
  check('gate implementation · checks stages 1–4 only', Object.keys(impl.stages).join() === '1,2,3,4');
  check('gate implementation · a complete project opens it', errs(impl.findings).length === 0, brief(errs(impl.findings)));
  const done = await checkWorkflow(d, { gate: 'done', imagesModule: PASS });
  check('gate done · checks stages 1–4, 6 and 7', Object.keys(done.stages).join() === '1,2,3,4,6,7');
  check('gate done · a complete project opens it', errs(done.findings).length === 0, brief(errs(done.findings)));
  const openRv = clone(REVIEW); openRv.defects[0].status = 'open';
  const blocked = await checkWorkflow(full({ 'dna/review.json': openRv }), { gate: 'done', imagesModule: PASS });
  check('gate done · an open defect closes it', hasRule(blocked.findings, 'review.open-defect', 'error'));
  const motionless = clone(QA); motionless.motion = { observed: false, report: null };
  const unseen = await checkWorkflow(full({ '.gates/visual-qa.json': motionless }), { gate: 'done', imagesModule: PASS });
  check('gate done · storyboard motion that QA never observed closes it', hasRule(unseen.findings, 'qa.motion-not-observed', 'error'));
  const elsewhere = project({ 'work/requirements-matrix.json': REQ });
  const viaDir = await checkWorkflow(elsewhere, { stages: [1], dnaDir: join(elsewhere, 'work') });
  check('--dir · artifacts are read from the override folder', errs(viaDir.findings).length === 0, brief(viaDir.findings));
}

/* ── the CLI: exit codes ─────────────────────────────────────────────────── */
{
  const cli = (...args) => spawnSync(process.execPath, [join(ROOT, 'workflow.mjs'), ...args], { encoding: 'utf8' });
  const tpl = project();
  mkdirSync(join(tpl, 'dna'));
  for (const f of readdirSync(TEMPLATES)) copyFileSync(join(TEMPLATES, f), join(tpl, 'dna', f));
  const a = cli(tpl, '--gate', 'implementation');
  check('CLI · --gate implementation on unfilled templates exits 1', a.status === 1 && /implementation gate: CLOSED/.test(a.stdout), `exit ${a.status}`);
  const d = full();
  const b = cli(d, '--stage', '1');
  check('CLI · --stage 1 on a complete matrix exits 0', b.status === 0, `exit ${b.status}\n${b.stdout}${b.stderr}`);
  const c = cli(d, '--stage', '1,2', '--json');
  let parsed = null; try { parsed = JSON.parse(c.stdout); } catch { /* checked below */ }
  check('CLI · --json is machine-readable and reports the stages run', c.status === 0 && parsed && Object.keys(parsed.stages).join() === '1,2' && parsed.open === true, c.stdout.slice(0, 200));
  const openRv = clone(REVIEW); openRv.defects[0].status = 'open';
  const e = cli(full({ 'dna/review.json': openRv }), '--gate', 'done', '--json');
  let pe = null; try { pe = JSON.parse(e.stdout); } catch { /* */ }
  check('CLI · --gate done with an open defect exits 1', e.status === 1 && pe && pe.stages['7'].findings.some((x) => x.rule === 'review.open-defect' && x.severity === 'error'), `exit ${e.status}`);
  const s7 = cli(full({ 'dna/review.json': openRv }), '--stage', '7');
  check('CLI · the same open defect outside the gate exits 0 (warning)', s7.status === 0, `exit ${s7.status}`);
  const bad = cli(d, '--gate', 'launch');
  check('CLI · an unknown gate is a usage error (exit 2)', bad.status === 2);
  const req = clone(REQ); req.sections.objectives[0].source = 'nobody';
  const u = cli(full({ 'dna/requirements-matrix.json': req }), '--stage', '1');
  check('CLI · an unknown source id exits 1', u.status === 1 && /requirements\.unknown-source/.test(u.stdout));
}

/* ── build-plan integration ──────────────────────────────────────────────── */
{
  const old = project({ 'index.html': '<!doctype html>' });
  const w0 = workflowCheck(old);
  check('build-plan · a project without dna/ keeps its old gate (no new reasons)', !w0.applies && w0.reasons.length === 0);
  check('build-plan · …and the absence is reported in notes, not silently', w0.notes.some((n) => /no dna\/ folder/.test(n)));
  const req = workflowCheck(old, { required: true });
  check('build-plan · a plan that requires the workflow is blocked without dna/', req.applies && req.reasons.some((r) => /required by the plan/.test(r)));
  const tpl = project();
  mkdirSync(join(tpl, 'dna'));
  for (const f of readdirSync(TEMPLATES)) copyFileSync(join(TEMPLATES, f), join(tpl, 'dna', f));
  const w1 = workflowCheck(tpl);
  check('build-plan · a project with dna/ is gated by stages 1–4', w1.applies && w1.reasons.length > 0 && w1.reasons.every((r) => r.startsWith('workflow: [')), w1.reasons.slice(0, 2).join(' | '));
  const g = gate('implementation', { baseStack: 'static' }, { dir: tpl });
  check('build-plan · gate("implementation") carries the workflow reasons', !g.open && g.reasons.some((r) => r.startsWith('workflow:')));
  const gOld = gate('implementation', { baseStack: 'static' }, { dir: old });
  check('build-plan · …and on an old project only its old reasons, plus the note', !gOld.reasons.some((r) => r.startsWith('workflow:')) && gOld.notes.length === 1);
  const gReq = gate('implementation', { baseStack: 'static', workflow: 'required' }, { dir: old });
  check('build-plan · plan.workflow = "required" closes the gate without dna/', gReq.reasons.some((r) => /required by the plan/.test(r)));
  const gInj = gate('implementation', { baseStack: 'static' }, { workflow: { applies: true, reasons: ['workflow: injected'], notes: [] } });
  check('build-plan · a precomputed workflow result is honoured', gInj.reasons.includes('workflow: injected'));
}

for (const d of dirs) rmSync(d, { recursive: true, force: true });
console.log(failures ? `\n${failures} of ${count} failed` : `\nall ${count} passed`);
process.exit(failures ? 1 : 0);
