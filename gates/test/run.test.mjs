#!/usr/bin/env node
/* End-to-end tests for the gate runner.
 *
 *   npm run test:run
 *
 * Runs `node gates/run.mjs <dir>` against small temporary projects and reads
 * what it wrote. Asserts: the five QA widths are captured into
 * .gates/visual-qa.json with screenshots on disk; the captures do not move the
 * source seal; legacy viewport labels (desktop / mobile) still resolve; and the
 * objective checks in gates/checks.mjs fail Gate 1 on a broken image, a missing
 * file, a dead internal link, a missing #anchor and a duplicate id, while a form
 * with no submit button stays a warning.
 *
 * The binding runs use --no-diagnostics so they do not depend on the optional
 * diagnostic modules; a last run, when any of those modules exists, checks that
 * the runner survives them and writes diagnostics.json.
 */
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { deflateSync, crc32 } from 'node:zlib';
import { sourceSeal } from '../lib/seal.mjs';
import { QA_WIDTHS } from '../../lib/viewports.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const RUN = resolve(HERE, '..', 'run.mjs');

let failures = 0;
const ok = (s) => console.log(`\x1b[32m✓\x1b[0m ${s}`);
const bad = (s) => { console.log(`\x1b[31m✗\x1b[0m ${s}`); failures++; };
const check = (cond, msg) => (cond ? ok(msg) : bad(msg));

/* a real 2×2 grey PNG, built rather than pasted so its CRCs are right */
const PNG = (() => {
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(2, 0); ihdr.writeUInt32BE(2, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.from([0, 128, 128, 128, 128, 128, 128, 0, 128, 128, 128, 128, 128, 128]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
})();

const page = (body) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>gate runner test</title>
<style>body{margin:0;font:18px/1.5 system-ui,sans-serif;color:#111;background:#fff}main{max-width:40rem;margin:0 auto;padding:2rem 1.5rem}img{display:block;width:120px;height:120px}section{min-height:60vh}</style>
</head><body><main>
${body}
</main></body></html>`;

function project(name, files) {
  const dir = mkdtempSync(join(tmpdir(), `gates-run-${name}-`));
  for (const [f, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, f)), { recursive: true });
    writeFileSync(join(dir, f), content);
  }
  return dir;
}

function run(dir, extra = ['--no-diagnostics']) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [RUN, dir, ...extra], { encoding: 'utf8', timeout: 600000 });
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  const json = (f) => (existsSync(join(dir, '.gates', f)) ? JSON.parse(readFileSync(join(dir, '.gates', f), 'utf8')) : null);
  return { code: r.status, out: (r.stdout || '') + (r.stderr || ''), secs, json };
}

const dirs = [];

/* ── 1 · a clean page ─────────────────────────────────────────────────────── */
{
  const dir = project('clean', {
    'index.html': page(`<h1>A clean page</h1>
<p>Read <a href="about.html">about the studio</a>, the <a href="sub/">archive</a>, or <a href="#more">jump to more</a> below.</p>
<form action="#"><p><label>Name <input name="n"></label> <button>Send</button></p></form>
<section id="more"><h2>More</h2><img src="img/a.png" alt="A grey square"></section>`),
    'about.html': page('<h1>About</h1>'),
    'sub/index.html': page('<h1>Archive</h1>'),
    'img/a.png': PNG,
    /* legacy labels and an added width: desktop/mobile must still resolve, the
       declared 1440 merges into w1440, 1280 is added on top of the five */
    '.gates/declare.json': JSON.stringify({
      primaryViewport: 'desktop',
      viewports: [{ label: 'desktop', w: 1440, h: 900 }, { label: 'mobile', w: 390, h: 844 }, { label: 'laptop', w: 1280, h: 800 }],
      commitments: [{ metric: 'horizontalOverflow', equals: false, viewport: 'mobile' }, { metric: 'horizontalOverflow', equals: false }],
    }),
  });
  dirs.push(dir);
  const before = sourceSeal(dir).seal;
  const r = run(dir);
  const g1 = r.json('gate1.json');
  const qa = r.json('visual-qa.json');
  check(r.code === 0, `clean page exits 0 (${r.secs}s)${r.code === 0 ? '' : `\n${r.out.split('\n').filter((l) => /·|ERROR|\[/.test(l)).slice(0, 20).join('\n')}`}`);
  check(g1 && g1.verdict === 'pass' && g1.blockers.length === 0, 'gate1.json passes with no blockers');
  check(qa && Array.isArray(qa.viewports), 'visual-qa.json is written');
  if (qa) {
    const widths = qa.viewports.map((v) => v.w);
    check(QA_WIDTHS.every((w) => widths.includes(w)), `all five QA widths captured (${widths.join(', ')})`);
    check(widths.includes(1280) && qa.viewports.length === 6, 'a declared extra width is added, never replacing a required one');
    check(qa.viewports.every((v) => existsSync(join(dir, v.screenshot)) && /^\.gates\/screens\/[\w-]+\.png$/.test(v.screenshot)),
      'every screenshot exists, path relative to the project root with forward slashes');
    check(Array.isArray(qa.missingWidths) && qa.missingWidths.length === 0, 'missingWidths is []');
    check(qa.page === 'index.html' && typeof qa.capturedAt === 'string' && qa.sourceSeal === before, 'page, capturedAt and sourceSeal are recorded');
    check(qa.motion && typeof qa.motion.observed === 'boolean' && (qa.motion.report === null || qa.motion.report === '.gates/motion.json'), 'motion block has the agreed shape');
    check(Array.isArray(qa.findings) && qa.findings.every((f) => f.severity !== 'error'), 'no error findings on the clean page');
    check(qa.viewports.every((v) => v.label && v.w && v.h), 'each viewport has label, w, h');
  }
  check(sourceSeal(dir).seal === before, 'screenshots and artefacts in .gates/ do not change the source seal');
  if (g1) {
    check(g1.primaryViewport === 'w1440', `legacy primaryViewport "desktop" resolves to w1440 (got ${g1.primaryViewport})`);
    check(g1.commitments.length === 2 && g1.commitments.every((c) => c.actual === false && c.pass),
      'commitments resolve "mobile" → w390 and default to the primary viewport');
    check(Object.keys(g1.measured).includes('w390') && !('mobile' in g1.measured), 'measured is keyed by the canonical labels');
  }
  check(existsSync(join(dir, '.gates', 'diagnostics.json')), 'diagnostics.json is written even with diagnostics disabled');
  check(/RESULT: PASS/.test(r.out) && /Design review diagnostics \(not blocking\)/.test(r.out), 'the summary separates blocking from diagnostics and ends in RESULT');
}

/* ── 2 · a page with every objective defect ───────────────────────────────── */
{
  const dir = project('broken', {
    'index.html': page(`<h1 id="dup">A broken page</h1>
<link rel="stylesheet" href="css/missing.css">
<p>Go to <a href="nope.html">a page that is not there</a> or <a href="#ghost">a section that is not there</a>.</p>
<p id="dup">Second element with the same id.</p>
<form action="#"><p><label>Email <input name="e"></label></p></form>
<section><img src="img/missing.png" alt="A missing image"></section>`),
  });
  dirs.push(dir);
  const r = run(dir);
  const g1 = r.json('gate1.json');
  const qa = r.json('visual-qa.json');
  check(r.code === 1, `broken page exits 1 (${r.secs}s, got ${r.code})`);
  const blockers = (g1?.blockers || []).join('\n');
  for (const rule of ['image.failed-load', 'link.missing-target', 'link.missing-anchor', 'dom.duplicate-id', 'request.failed']) {
    check(blockers.includes(`[${rule}]`), `gate1.json blockers include ${rule}`);
  }
  check(!blockers.includes('form.no-submit') && (g1?.objective || []).some((f) => f.rule === 'form.no-submit' && f.severity === 'warning'),
    'a form with no submit button is a warning, not a blocker');
  check(!/missing\.png/.test(blockers.split('\n').filter((b) => b.includes('[request.failed]')).join('\n')),
    'a broken <img> is reported once, as image.failed-load, not again as request.failed');
  const objective = g1?.objective || [];
  check(objective.filter((f) => f.severity === 'error').every((f) => f.evidence && f.location && f.fix && f.message),
    'every error finding carries message, evidence, location and fix');
  const img = objective.find((f) => f.rule === 'image.failed-load');
  check(img && /seen at w1920, w1440, w1024, w768, w390/.test(img.evidence), 'one finding per defect, with every width it was seen at');
  check(qa && qa.findings.some((f) => f.rule === 'dom.duplicate-id' && f.severity === 'error'), 'visual-qa.json carries the findings');
  check(/RESULT: BLOCKED/.test(r.out) && /BLOCKING — Gate 1 objective checks/.test(r.out), 'the summary prints the blocking block and RESULT: BLOCKED');
  check(/\[link\.missing-anchor\][\s\S]*?fix:/.test(r.out), 'printed findings include the fix line');
}

/* ── 3 · with the diagnostic modules, if any exist yet ─────────────────────── */
{
  const present = ['sections', 'typography', 'motion', 'images'].filter((m) => existsSync(resolve(HERE, '..', `${m}.mjs`)));
  if (!present.length) {
    console.log('· skipped: no diagnostic modules present (gates/sections|typography|motion|images.mjs)');
  } else {
    const dir = project('diag', { 'index.html': page('<h1>Diagnostics</h1><p>One paragraph of text.</p>') });
    dirs.push(dir);
    const r = run(dir, []);
    const d = r.json('diagnostics.json');
    check(r.code === 0 || r.code === 1, `runner completes with diagnostics present (${present.join(', ')}; exit ${r.code}, ${r.secs}s)`);
    check(d && present.every((m) => d.modules[m]), 'diagnostics.json records every present module');
    const crashed = (d?.findings || []).filter((f) => f.rule === 'diagnostics.crashed');
    check(crashed.length === 0, `no diagnostic module crashed${crashed.length ? ` — ${crashed.map((f) => f.message).join('; ')}` : ''}`);
    const g1 = r.json('gate1.json');
    const warnInBlockers = (d?.findings || []).filter((f) => f.severity === 'warning').some((f) => (g1?.blockers || []).some((b) => b.includes(`[${f.rule}] ${f.message}`)));
    check(!warnInBlockers, 'diagnostic warnings never appear among Gate 1 blockers');
    if (present.includes('motion')) {
      const qa = r.json('visual-qa.json');
      check(qa?.motion?.observed === true && existsSync(join(dir, '.gates', 'motion.json')), 'motion observed → motion.json written and flagged in visual-qa.json');
    }
  }
}

for (const d of dirs) rmSync(d, { recursive: true, force: true });
console.log(failures ? `\n\x1b[31m${failures} failure(s)\x1b[0m` : '\n\x1b[32mall passed\x1b[0m');
process.exit(failures ? 1 : 0);
