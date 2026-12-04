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
 * gate — or a creative diagnostic failing the build.
 *
 * Stage 3 is validated by lib/images.mjs (another module); these tests inject stub
 * modules so the workflow's own contract with it is tested deterministically.
 */
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, copyFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import {
  checkWorkflow, validateRequirements, validateReferences, validateStoryboard, validateVisualQa, validateReview, TEMPLATES,
} from '../../lib/workflow.mjs';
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
const full = (over = {}) => project({
  ...assets(),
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
  check('templates · the four stage templates exist', ['requirements-matrix.json', 'reference-analysis.json', 'section-storyboard.json', 'review.json'].every((f) => files.includes(f)), files.join(', '));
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
