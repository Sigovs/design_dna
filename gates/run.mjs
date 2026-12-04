#!/usr/bin/env node
/* The gate chain.
 *
 *   npm run gates -- <project-dir> [--page index.html]
 *
 * Runs Gate 1 → 4 in order and writes one artefact per gate into
 * <project>/.gates/. Gate 5 is Alex's verdict and is never produced here; see
 * gates/gate5.mjs. Since 2026-10-25 (Alex, step 3) only Gate 1's binding checks
 * can fail the run; Gates 2–4 and the delegated artefacts are reports.
 *
 * THE HUMAN HALVES PERSIST. Every artefact that needs judgement is written with
 * its questions and `null` answers; a person fills them in; a re-run carries the
 * answers forward by key and re-validates them against the new render. That is
 * why the machine cannot pass a gate on its own, and why a person cannot pass
 * one for a build they have not looked at.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync, copyFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serve } from './lib/server.mjs';
import { sourceSeal, validateChain } from './lib/seal.mjs';
import { measure as measureStructure } from './structure.mjs';
import { harvest, validate as validateContent } from './content.mjs';
import { audit as auditHero, sourceEvidence } from './hero.mjs';
import { measure as measureEvent } from './event.mjs';
import { measure as measureComposition } from './composition.mjs';
import { audit as auditVault } from './vault.mjs';
import { audit as auditA11y } from './a11y.mjs';
import { launchChromium } from '../lib/browser.mjs';
import { load as loadPlan } from '../lib/build-plan.mjs';
import { QA_VIEWPORTS, missingWidths } from '../lib/viewports.mjs';
import { errorsOf, warningsOf, printFindings } from '../lib/findings.mjs';
import { objectiveChecks, recordRequests, isTracked, mergeAcrossViewports } from './checks.mjs';

/* the working copy this file lives in — the vault is read from here, never from a
   copy beside the project, for the same reason the skill refuses a copied folder */
const DNA_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const args = process.argv.slice(2);
const root = resolve(args.find((a) => !a.startsWith('--')) || '.');
const pageName = (args.find((a) => a.startsWith('--page=')) || '--page=index.html').split('=')[1];
const gatesDir = join(root, '.gates');
mkdirSync(gatesDir, { recursive: true });

/* The declaration is optional since 2026-10-25 (Alex, step 3). Without one, Gate 1
   still measures the binding floors; commitments, A1, hero and means are simply
   not measured. */
const declPath = join(root, '.gates', 'declare.json');
const decl = existsSync(declPath) ? JSON.parse(readFileSync(declPath, 'utf8')) : {};
const { seal: srcSeal, fileCount } = sourceSeal(root);
const stamp = () => new Date().toISOString();
const read = (f) => (existsSync(join(gatesDir, f)) ? JSON.parse(readFileSync(join(gatesDir, f), 'utf8')) : null);
const write = (f, o) => writeFileSync(join(gatesDir, f), JSON.stringify(o, null, 2) + '\n');
const keyOf = (f) => [f.kind, f.section || '', f.shape || '', f.length || ''].join('¦');

/* ── viewports ─────────────────────────────────────────────────────────────
   Every run covers the five QA widths in lib/viewports.mjs (1920, 1440, 1024,
   768, 390), labelled w1920 … w390. A declaration's `viewports` can only ADD:
   one at a required width merges into it (its height wins, its label becomes an
   alias), one at a new width is appended. The labels used before 2026-12-03 keep
   working everywhere a declaration names a viewport — primaryViewport,
   commitments[].viewport, a1/hero perViewport: desktop → w1440, mobile → w390. */
const viewports = QA_VIEWPORTS.map((v) => ({ ...v }));
const aliases = { desktop: 'w1440', mobile: 'w390' };
for (const d of decl.viewports || []) {
  if (!d || !Number.isFinite(+d.w)) continue;
  const same = viewports.find((v) => v.w === +d.w);
  if (same) {
    if (d.h) same.h = +d.h;
    if (d.label && d.label !== same.label) aliases[d.label] = same.label;
    continue;
  }
  const label = d.label && !viewports.some((v) => v.label === d.label) ? d.label : `w${d.w}`;
  viewports.push({ label, w: +d.w, h: +d.h || 900 });
}
viewports.sort((x, y) => y.w - x.w);
const labels = new Set(viewports.map((v) => v.label));
const resolveLabel = (l) => (labels.has(l) ? l : aliases[l] ?? l);
/* a perViewport block keyed by either the canonical label or a legacy alias */
const forViewport = (block, vp) => {
  if (!block) return {};
  if (block[vp.label]) return block[vp.label];
  const alias = Object.keys(aliases).find((k) => aliases[k] === vp.label && !labels.has(k) && block[k]);
  return alias ? block[alias] : {};
};
const primary = viewports.find((v) => v.label === resolveLabel(decl.primaryViewport || 'desktop')) || viewports[0];

const { chromium } = await import('playwright');
const srv = await serve(root);
const browser = await launchChromium();
const url = `${srv.origin}/${pageName}`;

/* the design-review diagnostics are optional modules, owned elsewhere; each is
   loaded only if its file exists, so this runner works with or without them */
const HERE = dirname(fileURLToPath(import.meta.url));
/* --no-diagnostics (or GATES_NO_DIAGNOSTICS=1) runs the binding checks alone —
   the runner's own tests use it so they do not depend on modules owned elsewhere */
const NO_DIAG = args.includes('--no-diagnostics') || process.env.GATES_NO_DIAGNOSTICS === '1';
const diagnostics = { page: pageName, capturedAt: null, sourceSeal: srcSeal, modules: {}, sections: {}, typography: {}, motion: {}, images: null, findings: [] };
async function optional(name, file, fn) {
  const p = join(HERE, file);
  if (NO_DIAG) { diagnostics.modules[name] = { available: existsSync(p), disabled: true }; return null; }
  if (!existsSync(p)) { diagnostics.modules[name] = { available: false }; return null; }
  try {
    const m = await import(pathToFileURL(p).href);
    if (typeof m[fn] !== 'function') throw new Error(`${file} does not export ${fn}()`);
    diagnostics.modules[name] = { available: true, ran: false };
    return m[fn];
  } catch (e) {
    diagnostics.modules[name] = { available: false, error: String(e.message || e) };
    return null;
  }
}
const diagnoseSections = await optional('sections', 'sections.mjs', 'diagnoseSections');
const diagnoseTypography = await optional('typography', 'typography.mjs', 'diagnoseTypography');
const diagnoseMotion = await optional('motion', 'motion.mjs', 'diagnoseMotion');
const auditImages = await optional('images', 'images.mjs', 'auditImages');
const imagesManifestPath = join(root, 'dna', 'images.json');
if (auditImages && !existsSync(imagesManifestPath)) diagnostics.modules.images.skipped = 'no dna/images.json';

/* a diagnostic never takes the run down: a crash is recorded as a warning */
const SEV = new Set(['error', 'warning']);
const tag = (list, vp) => (Array.isArray(list) ? list : []).filter(Boolean).map((f) => ({
  ...f, severity: SEV.has(f.severity) ? f.severity : 'warning', ...(vp ? { viewport: f.viewport || vp.label } : {}),
}));
async function diag(name, vp, call) {
  try {
    const r = await call();
    diagnostics.modules[name].ran = true;
    return r;
  } catch (e) {
    diagnostics.findings.push({ severity: 'warning', rule: 'diagnostics.crashed', message: `${name} diagnostic threw: ${String(e.message || e).split('\n')[0]}`,
      evidence: String(e.stack || e).split('\n').slice(0, 3).join(' | '), location: `gates/${name}.mjs${vp ? ` @ ${vp.label}` : ''}`, fix: `Fix gates/${name}.mjs; the run continued without it.`, viewport: vp?.label });
    return null;
  }
}

/* stale captures from an earlier run must not pass as this run's evidence */
const screensDir = join(gatesDir, 'screens');
rmSync(screensDir, { recursive: true, force: true });
mkdirSync(screensDir, { recursive: true });
rmSync(join(gatesDir, 'motion.json'), { force: true });

/* A1 is a claim about the FIRST screen, so it is measured on one: a freshly
   loaded page that has never been scrolled. `open()` below scrolls the whole
   document to force lazy rasterisation, and a scroll-linked hero transform does
   not always return to where it started — measuring A1 after that pass reads a
   state no visitor arrives at. Same principle as verifying the hero on the
   delivered render rather than the source frame. */
async function openFirstScreen(vp) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(async () => {
    await Promise.all([...document.images]
      .filter((i) => { const r = i.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; })
      .map((i) => (i.complete ? 1 : i.decode().catch(() => 1))));
  });
  await page.waitForTimeout(250);
  return { ctx, page };
}

async function open(vp) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  /* one recorder for the network: checks.mjs reports the same-origin page
     resources (with evidence and a fix), this bucket keeps everything else */
  const net = recordRequests(page);
  const errors = () => [
    ...pageErrors,
    ...net.filter((ev) => !isTracked(ev, srv.origin)).map((ev) => (ev.status ? `HTTP ${ev.status} ${ev.url}` : `request failed: ${ev.url}`)),
  ];
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(async () => {
    document.querySelectorAll('img[loading="lazy"]').forEach((i) => (i.loading = 'eager'));
    await Promise.all([...document.images].map((i) => (i.complete ? 1 : i.decode().catch(() => 1))));
    const step = innerHeight * 0.8;
    for (let y = 0; y < document.body.scrollHeight; y += step) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 70)); }
    scrollTo(0, 0); await new Promise((r) => setTimeout(r, 250));
  });
  return { ctx, page, errors };
}

/* ── Gate 1 · measurable conformance ─────────────────────────────────────── */
const g1 = { gate: 'Gate 1 · Measurable Conformance', sourceSeal: srcSeal, fileCount, page: pageName, viewports: viewports.map((v) => ({ ...v })), primaryViewport: primary.label, measured: {}, a1: {}, commitments: [], objective: [], findings: [], verdict: 'fail', finishedAt: null };
const objectiveRaw = [];
const shots = [];
for (const vp of viewports) {
  /* A1 — one governing event owns the first screen. Measured from the declared
     component system on an unscrolled page, never from how much of the viewport
     happens to be image. */
  if (decl.a1) {
    const a1decl = { ...decl.a1, ...forViewport(decl.a1.perViewport, vp) };
    const first = await openFirstScreen(vp);
    g1.a1[vp.label] = await measureEvent({ page: first.page, decl: a1decl, outDir: join(gatesDir, 'evidence'), label: vp.label });
    await first.ctx.close();
  }
  const { ctx, page, errors } = await open(vp);
  g1.measured[vp.label] = await page.evaluate(() => {
    const vw = innerWidth, vh = innerHeight;
    const media = [...document.querySelectorAll('img,video')];
    const sizes = [...document.querySelectorAll('h1,h2,h3,h4,p,span,a,b,li,dd,dt')]
      .filter((e) => e.textContent.trim()).map((e) => parseFloat(getComputedStyle(e).fontSize));
    return {
      pageHeightPx: document.documentElement.scrollHeight,
      screens: +(document.documentElement.scrollHeight / vh).toFixed(2),
      mediaTotal: media.length,
      fullBleedMedia: media.filter((e) => e.getBoundingClientRect().width >= vw - 2).length,
      largestTypePx: Math.round(Math.max(...sizes)),
      smallestTypePx: Math.round(Math.min(...sizes)),
      typeScaleRatio: +(Math.max(...sizes) / 14).toFixed(2),
      horizontalOverflow: document.documentElement.scrollWidth > vw,
    };
  });
  /* objective checks — broken images and requests, dead links and anchors,
     duplicate ids, forms with no submit. Binding. See gates/checks.mjs. */
  objectiveRaw.push(...await objectiveChecks(page, { viewport: vp, projectRoot: root, pageUrl: url }));
  g1.measured[vp.label].errors = errors();
  /* the visual QA capture: the page as delivered, top to bottom, at this width */
  const shot = join(screensDir, `${vp.label}.png`);
  try {
    await page.screenshot({ path: shot, fullPage: true });
    shots.push({ label: vp.label, w: vp.w, h: vp.h, screenshot: `.gates/screens/${vp.label}.png` });
  } catch (e) {
    diagnostics.findings.push({ severity: 'warning', rule: 'qa.screenshot-failed', message: `full-page screenshot failed at ${vp.label}`,
      evidence: String(e.message || e).split('\n')[0], location: `.gates/screens/${vp.label}.png`, fix: 'Check the page height and the console; re-run the gates.', viewport: vp.label });
  }
  /* design-review diagnostics on the same render (warnings unless a module says otherwise) */
  if (diagnoseSections) {
    const r = await diag('sections', vp, () => diagnoseSections(page, { viewport: vp }));
    if (r) { diagnostics.sections[vp.label] = { signatures: r.signatures ?? null, pairs: r.pairs ?? null }; diagnostics.findings.push(...tag(r.findings, vp)); }
  }
  if (diagnoseTypography) {
    const r = await diag('typography', vp, () => diagnoseTypography(page, { viewport: vp }));
    if (r) { diagnostics.typography[vp.label] = { ranks: r.ranks ?? null }; diagnostics.findings.push(...tag(r.findings, vp)); }
  }
  if (auditImages && vp === primary && existsSync(imagesManifestPath)) {
    const r = await diag('images', vp, async () => auditImages({ page, projectRoot: root, manifest: JSON.parse(readFileSync(imagesManifestPath, 'utf8')) }));
    if (r) { diagnostics.images = { manifest: 'dna/images.json', viewport: vp.label, count: Array.isArray(r) ? r.length : 0 }; diagnostics.findings.push(...tag(r, null)); }
  }
  await ctx.close();
}
/* motion is observed, not read — once on desktop, once on a phone */
let motionObserved = false;
const motionReport = { page: pageName, capturedAt: null, sourceSeal: srcSeal, viewports: {}, findings: [] };
if (diagnoseMotion) {
  for (const w of [1440, 390]) {
    const vp = viewports.find((v) => v.w === w);
    if (!vp) continue;
    const r = await diag('motion', vp, () => diagnoseMotion({ browser, url, viewport: vp }));
    if (!r) continue;
    motionObserved = true;
    motionReport.viewports[vp.label] = r.summary ?? null;
    const f = tag(r.findings, vp);
    motionReport.findings.push(...f);
    diagnostics.findings.push(...f);
  }
  if (motionObserved) {
    motionReport.capturedAt = stamp();
    diagnostics.motion = motionReport.viewports;
    write('motion.json', motionReport);
  }
}
g1.objective = mergeAcrossViewports(objectiveRaw);
const diagErrors = errorsOf(diagnostics.findings);
g1.findings = [...errorsOf(g1.objective), ...diagErrors];
const findingLine = (f) => `${f.viewport ? `${f.viewport} ` : ''}[${f.rule}] ${f.message} — ${f.location}`;
/* keyboard, touch targets, reduced motion, the Lenis contract — DNA68/78/79/90.
   Lenis is required only when build-plan.json chose it (or a11y.lenis says so).
   Driven rather than read: Tab and Enter are pressed, the page is rendered twice
   with the motion preference flipped. Dialogs are only opened when the
   declaration names their triggers (`a11y.dialogs`). See gates/a11y.mjs. */
const plan = loadPlan(root);
const a11yCfg = { ...decl.a11y };
if (a11yCfg.lenis === undefined && plan) a11yCfg.lenis = plan.scrollEngine === 'lenis';
g1.a11y = await auditA11y({ browser, url, viewports, decl: { ...decl, primaryViewport: primary.label, a11y: a11yCfg } });
g1.commitments = (decl.commitments || []).map((c) => {
  const actual = g1.measured[resolveLabel(c.viewport || primary.label)]?.[c.metric];
  const ok = c.max != null ? actual <= c.max : c.min != null ? actual >= c.min : actual === c.equals;
  return { ...c, actual, pass: !!ok };
});
const a1Runs = Object.values(g1.a1);
/* A1 is a measurement for the report since 2026-10-25 (Alex): it no longer
   blocks. An undeclared event is simply not measured. */
g1.a1Notes = a1Runs.flatMap((r) => r.problems.map((p) => `A1 ${r.label}: ${p}`));
g1.blockers = [
  ...g1.commitments.filter((c) => !c.pass).map((c) => `commitment ${c.metric}: ${c.actual}`),
  ...Object.entries(g1.measured).filter(([, m]) => m.horizontalOverflow).map(([k]) => `${k}: horizontal page scroll`),
  ...g1.a11y.findings.map((f) => `${f.viewport} [${f.rule}]: ${f.detail}`),
  ...Object.entries(g1.measured).flatMap(([k, m]) => m.errors.map((e) => `${k}: ${e}`)),
  ...g1.findings.map(findingLine),
];
g1.verdict = g1.blockers.length === 0 ? 'pass' : 'fail';
g1.finishedAt = stamp();
write('gate1.json', g1);

/* ── the visual QA artefact and the diagnostics ───────────────────────────
   visual-qa.json is read by the workflow validator in exactly this shape. */
diagnostics.capturedAt = stamp();
write('diagnostics.json', diagnostics);
const visualQa = {
  page: pageName, capturedAt: stamp(), sourceSeal: srcSeal,
  viewports: shots,
  missingWidths: missingWidths(shots),
  motion: { observed: motionObserved, report: motionObserved ? '.gates/motion.json' : null },
  findings: [...g1.objective, ...diagnostics.findings],
};
write('visual-qa.json', visualQa);

/* ── Gate 1 · delegated — the vault was read ─────────────────────────────
   Placed straight after Gate 1 because the Design Read precedes markup: this
   artefact records a decision made BEFORE the build, and validating it here means
   a build cannot get past the first gate having never opened the library. */
const gv = auditVault(join(DNA_ROOT, 'vault'), decl);
gv.sourceSeal = srcSeal;
gv.humanConfirmed = read('vault.json')?.humanConfirmed ?? false;
gv.finishedAt = stamp();
write('vault.json', gv);

/* ── Gate 2 · structure ──────────────────────────────────────────────────── */
const prev2 = read('gate2.json');
const g2 = { gate: 'Gate 2 · Structural and Authorship Conformance', sourceSeal: srcSeal, detector: {}, findings: [], humanInventory: prev2?.humanInventory ?? null, humanConfirmed: false, verdict: 'fail', finishedAt: null };
for (const vp of viewports) {
  const { ctx, page } = await open(vp);
  const { report, findings } = await measureStructure(page);
  g2.detector[vp.label] = report;
  if (vp === primary) {
    const carried = new Map((prev2?.findings || []).map((f) => [keyOf(f), f]));
    /* equal parallel units (card grids) are information, not findings — the ban was cancelled 2026-10-25 (DNA9) */
    g2.parallelUnits = findings.filter((f) => f.kind === 'parallel-units');
    g2.findings = findings.filter((f) => f.kind !== 'parallel-units').map((f) => ({ ...f, ...(carried.get(keyOf(f)) ? { disposition: carried.get(keyOf(f)).disposition, reason: carried.get(keyOf(f)).reason } : {}) }));
  }
  /* the full-page capture for the inventory is the visual QA one, not a second render */
  mkdirSync(join(gatesDir, 'evidence'), { recursive: true });
  const qaShot = join(screensDir, `${vp.label}.png`);
  if (existsSync(qaShot)) copyFileSync(qaShot, join(gatesDir, `evidence/full-${vp.label}.png`));
  else await page.screenshot({ path: join(gatesDir, `evidence/full-${vp.label}.png`), fullPage: true }).catch(() => {});
  await ctx.close();
}
const undisposed = g2.findings.filter((f) => !f.disposition);
const unearned = g2.findings.filter((f) => f.disposition === 'unearned-default');
g2.humanConfirmed = !!g2.humanInventory && undisposed.length === 0;
g2.verdict = (g2.humanConfirmed && unearned.length === 0) ? 'pass' : 'fail';
g2.blockers = [
  ...(g2.humanInventory ? [] : ['humanInventory is null — the detector is not an oracle; a section-by-section formula inventory is required beside it']),
  ...undisposed.map((f) => `undisposed ${f.kind}: ${f.shape || f.length}`),
  ...unearned.map((f) => `unearned-default: ${f.kind} ${f.shape || ''} ${f.section || ''}`),
];
g2.finishedAt = stamp();
write('gate2.json', g2);

/* ── Gate 2 · delegated — authorship preservation ────────────────────────── */
const prevA = read('authorship.json');
const carriedOps = new Map((prevA?.operations || []).map((o) => [o.id, o]));
const ops = (decl.operations || []).map((o) => ({
  id: o.id, reference: o.reference, governs: o.governs,
  implementedBy: carriedOps.get(o.id)?.implementedBy ?? null,
  visibleAt: carriedOps.get(o.id)?.visibleAt ?? null,
  workItDoes: carriedOps.get(o.id)?.workItDoes ?? null,
  survivesRemoval: carriedOps.get(o.id)?.survivesRemoval ?? null,
  locatedInRender: carriedOps.get(o.id)?.locatedInRender ?? null,
}));
const lost = ops.filter((o) => o.locatedInRender !== true);
const a = {
  gate: 'Gate 2 · delegated — authorship preservation', sourceSeal: srcSeal,
  governingIdea: decl.governingIdea ?? null, operations: ops,
  humanConfirmed: ops.length > 0 && ops.every((o) => o.locatedInRender !== null),
  blockers: lost.map((o) => `${o.id}: not located in the render — the operation disappeared`),
  verdict: ops.length > 0 && lost.length === 0 ? 'pass' : 'fail', finishedAt: stamp(),
};
write('authorship.json', a);


/* ── Gate 1 · delegated — composed masses ────────────────────────────────
   Runs inside the Gate 2 sweep because both need the same rendered viewports and
   opening the browser twice to measure the same frame is waste. It is filed under
   Gate 1 because it measures the artefact rather than its structure. */
const prevC = read('composition.json');
const gc = {
  gate: 'Gate 1 · delegated — composed masses',
  sourceSeal: srcSeal, viewports: {},
  humanConfirmed: prevC?.humanConfirmed ?? false,
  verdict: 'fail', finishedAt: null,
};
for (const vp of viewports) {
  const { ctx, page } = await open(vp);
  /* a scene needs a moment to load, settle and publish its subject */
  await page.waitForTimeout(2200);
  gc.viewports[vp.label] = await measureComposition(page);
  await ctx.close();
}
const compFindings = Object.entries(gc.viewports)
  .flatMap(([label, v]) => (v.findings || []).map((f) => ({ ...f, viewport: label })));
gc.findings = compFindings;
gc.verdict = compFindings.length === 0 ? 'pass' : 'fail';
gc.blockers = compFindings.map((f) => `${f.viewport}: ${f.id} — ${f.detail}`);
gc.finishedAt = stamp();
write('composition.json', gc);

/* ── Gate 1/2 · delegated — rendered hero ────────────────────────────────── */
const h = { gate: 'Gate 1/2 · delegated — rendered hero conformance', sourceSeal: srcSeal, viewports: [], humanConfirmed: read('hero.json')?.humanConfirmed ?? false, verdict: 'fail', finishedAt: null };
if (decl.hero) {
  for (const vp of viewports) {
    const { ctx, page } = await open(vp);
    const spec = { ...decl.hero, ...forViewport(decl.hero.perViewport, vp) };
    h.viewports.push(await auditHero({ page, spec, outDir: join(gatesDir, 'evidence'), label: vp.label }));
    if (vp === primary) {
      h.sourceEvidence = await sourceEvidence({ page, spec, outDir: join(gatesDir, 'evidence') });
    }
    await ctx.close();
  }
  const machineOk = h.viewports.every((v) => v.verdict === 'pass');
  h.blockers = h.viewports.flatMap((v) => v.problems.map((p) => `${v.label}: ${p}`));
  h.notes = h.viewports.flatMap((v) => v.notes.map((n) => `${v.label}: ${n}`));
  if (!h.humanConfirmed) h.blockers.push('humanConfirmed is false — the annotated source frame must be checked by a person: a wrongly declared subjectBox cannot produce a pass');
  h.verdict = machineOk && h.humanConfirmed ? 'pass' : 'fail';
} else {
  h.blockers = ['no hero declared'];
}
h.finishedAt = stamp();
write('hero.json', h);

/* ── Gate 3 · product usefulness ─────────────────────────────────────────── */
const prevP = read('product.json');
const QUESTIONS = [
  'businessIdentifiableInFiveSeconds', 'primaryActionIdentifiableInFiveSeconds',
  'primaryPathProminentAndUnderstandable', 'itemsScannableAndComparable',
  'detailAffordancesVisibleWithoutInstruction', 'secondaryConversionsDiscoverable',
  'mobilePreservesThePrimaryTask', 'noInteractionRequiresExplanatoryCopy',
  'atLeastAsUsableAsTheIncumbent',
];
const answers = Object.fromEntries(QUESTIONS.map((q) => [q, prevP?.answers?.[q] ?? null]));
const meansPresent = [];
for (const m of decl.means || []) {
  const { ctx, page } = await open(primary);
  const found = await page.$$(m.selector);
  meansPresent.push({ ...m, present: found.length > 0, count: found.length });
  await ctx.close();
}
const p = {
  gate: 'Gate 3 · Product Usefulness', sourceSeal: srcSeal, answers, means: meansPresent,
  humanConfirmed: Object.values(answers).every((v) => v !== null),
  note: 'Generic usability is necessary and insufficient. This gate cannot pass a build on its own — Gate 2 and authorship are conjunctive with it.',
  blockers: [
    ...meansPresent.filter((m) => !m.present).map((m) => `means absent: ${m.name} (${m.selector})`),
    ...Object.entries(answers).filter(([, v]) => v === null).map(([k]) => `unanswered: ${k}`),
    ...Object.entries(answers).filter(([, v]) => v === false).map(([k]) => `fails: ${k}`),
  ],
  verdict: 'fail', finishedAt: null,
};
p.verdict = p.blockers.length === 0 ? 'pass' : 'fail';
p.finishedAt = stamp();
write('product.json', p);

/* ── Gate 4 · content provenance ─────────────────────────────────────────── */
const { ctx: cctx, page: cpage } = await open(primary);
const hits = await harvest(cpage);
await cctx.close();
/* No ledger is not a failure since 2026-10-25 (Alex, step 3, CP1/CP2 advice): the
   harvested claims are listed so each can be checked against its real source. A
   ledger, where one exists, is still validated in full. A previous run's artefact
   with no entries is not a ledger. */
const prevLedger = read('content-ledger.json');
const ledger = prevLedger && [].concat(prevLedger.claims || prevLedger).length ? prevLedger : null;
const validation = ledger ? validateContent({ hits, ledger, build: decl.build || {} }) : null;
const c = {
  gate: 'Gate 4 · Content Provenance', sourceSeal: srcSeal,
  build: decl.build || {}, claims: (ledger && (ledger.claims || ledger)) || [],
  harvested: hits, validation,
  claimsToCheck: validation ? undefined : hits.map((h) => `${h.class}: "${h.text}" at ${h.where}`),
  humanConfirmed: !!(ledger && (ledger.claims || ledger).length),
  blockers: validation ? validation.problems : [],
  verdict: validation ? validation.verdict : 'report', finishedAt: stamp(),
};
write('content-ledger.json', c);

await browser.close();
await srv.close();

/* ── the chain ───────────────────────────────────────────────────────────── */
const chain = validateChain(root, gatesDir);
write('chain.json', { checkedAt: stamp(), seal: chain.seal, sourceSeal: chain.sourceSeal, ok: chain.ok, problems: chain.problems, notes: chain.notes });

/* only Gate 1 binds since 2026-10-25 (Alex, step 3); the rest print as reports.
   The end of the run says, in this order: what blocks (Gate 1), what is evidence
   for a human review (the diagnostics), and the one-line result. */
const line = (s) => console.log(s);
const findingSet = new Set(g1.findings.map(findingLine));
line(`\ngates — ${root}`);
line(`  widths: ${viewports.map((v) => `${v.label} ${v.w}×${v.h}`).join(' · ')}  (primary ${primary.label})`);
for (const g of [g1, g2, a, h, p, c]) {
  const binding = g === g1;
  const mark = g.verdict === 'pass' ? '\x1b[32m✓\x1b[0m' : binding ? '\x1b[31m✗\x1b[0m' : '\x1b[33m·\x1b[0m';
  line(`  ${mark} ${g.gate}${binding ? '  (BLOCKING)' : '  (report)'}`);
  for (const b of g.blockers || []) if (!binding || !findingSet.has(b)) line(`      · ${b}`);
  if (binding && g1.findings.length) line(`      · ${g1.findings.length} objective/diagnostic error(s) — detailed below`);
}
if (c.claimsToCheck?.length) {
  line(`\n  claims to check against their real source (no ledger — CP3/CP7 still bind):`);
  for (const s of c.claimsToCheck) line(`      · ${s}`);
}

if (g1.findings.length) printFindings(g1.findings, { title: '\x1b[1mBLOCKING — Gate 1 objective checks\x1b[0m (fix before showing)' });
else line(`\nBLOCKING — Gate 1 objective checks: none failed (${errorsOf(g1.objective).length} errors across ${viewports.length} widths)`);
const review = [...warningsOf(g1.objective), ...warningsOf(diagnostics.findings)];
const ran = Object.entries(diagnostics.modules).map(([k, m]) => `${k}: ${m.disabled ? 'disabled' : m.available ? (m.ran ? 'ran' : m.skipped ? `skipped (${m.skipped})` : 'not run') : m.error ? `failed to load (${m.error})` : 'not installed'}`).join(' · ');
line(`\nDesign review diagnostics (not blocking) — ${ran}`);
if (review.length) printFindings(review);
else line('  no warnings');

line(`\n  visual QA  ${shots.length}/${viewports.length} full-page captures in .gates/screens/ → .gates/visual-qa.json` +
  `${visualQa.missingWidths.length ? `  \x1b[31mmissing widths: ${visualQa.missingWidths.join(', ')}\x1b[0m` : ''}` +
  `  · motion ${motionObserved ? 'observed → .gates/motion.json' : 'not observed'}`);
line(`  chain seal ${chain.seal.slice(0, 16)}…  ${chain.ok ? '\x1b[32mvalid\x1b[0m' : '\x1b[31mINVALID\x1b[0m'}`);
for (const pr of chain.problems) line(`      · ${pr}`);
const nBlock = g1.blockers.length;
line(chain.ok
  ? `\n\x1b[32mRESULT: PASS — 0 blockers.\x1b[0m ${review.length} diagnostic warning(s) for the review. Read the page top to bottom (TASTE §0 rule 7), then: npm run gate5 -- ${root}\n`
  : `\n\x1b[31mRESULT: BLOCKED — ${nBlock} Gate 1 blocker(s).\x1b[0m Fix them before showing. ${review.length} diagnostic warning(s) do not block.\n`);
process.exit(chain.ok ? 0 : 1);
