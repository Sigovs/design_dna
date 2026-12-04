#!/usr/bin/env node
/* Regression tests for the three diagnostic modules.
 *
 *   node gates/test/diagnostics.test.mjs
 *
 * The principle under test is the split itself: creative judgements (repetitive
 * neighbours, one entrance everywhere, a long measure) come back as WARNINGS and
 * never fail anything; objective defects (copy an animation left invisible, 13px
 * functional text, two h1) come back as ERRORS with evidence, location and fix.
 *
 * GSAP is optional and not installed in this repo, so no case loads it.
 */
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { diagnoseSections } from '../sections.mjs';
import { diagnoseMotion } from '../motion.mjs';
import { diagnoseTypography } from '../typography.mjs';
import { serve } from '../lib/server.mjs';
import { launchChromium } from '../../lib/browser.mjs';

let failures = 0, count = 0;
const ok = (s) => { count++; console.log(`\x1b[32m✓\x1b[0m ${s}`); };
const bad = (s) => { count++; console.log(`\x1b[31m✗\x1b[0m ${s}`); failures++; };
const check = (name, cond, detail = '') => (cond ? ok(name) : bad(`${name}${detail ? `\n    ${detail}` : ''}`));
const rules = (fs, sev) => fs.filter((f) => !sev || f.severity === sev).map((f) => f.rule);
const show = (fs) => fs.map((f) => `${f.severity} ${f.rule}: ${f.message} @ ${f.location}`).join('\n    ') || '(no findings)';
const wellFormed = (fs) => fs.every((f) => f.severity !== 'error' || (f.evidence && f.location && f.fix));

const VP = { label: 'w1440', w: 1440, h: 900 };
const PAGE = (body, head = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>t</title>
<style>*{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui,sans-serif;color:#111}
a{color:inherit}</style>${head}</head><body>${body}</body></html>`;

/* a split section: copy left, a painted "photo" right */
const SPLIT = (i, ok = '') => `<section ${ok} style="display:flex;gap:48px;align-items:center;padding:96px 120px;height:720px;background:#0b0b0c;color:#eee">
  <div style="flex:0 0 480px"><h2 style="font-size:48px;margin:0 0 16px">Chapter ${i}</h2><p style="max-width:60ch">Consignment handled from intake to auction close, with the documentation done in house and nothing left to the buyer's imagination.</p></div>
  <div style="flex:1;height:480px;background:url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22/>') #444"></div></section>`;

const browser = await launchChromium();
const dir = mkdtempSync(join(tmpdir(), 'diag-'));
const srv = await serve(dir);
const ctx = await browser.newContext({ viewport: { width: VP.w, height: VP.h }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const load = async (html) => { await page.setContent(html, { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready); };

/* ── sections ─────────────────────────────────────────────────────────── */
{
  await load(PAGE(`<main>${[1, 2, 3, 4, 5].map((i) => SPLIT(i)).join('')}</main>`));
  const r = await diagnoseSections(page, { viewport: VP });
  check('sections — five identical neighbours are found as five sections', r.signatures.length === 5, JSON.stringify(r.signatures.map((s) => s.selector)));
  check('sections — repetitive neighbours produce warnings, never errors',
    rules(r.findings, 'warning').includes('sections.similar-neighbours') && rules(r.findings, 'error').length === 0, show(r.findings));
  check('sections — every adjacent pair is reported with its matching features',
    r.pairs.length === 4 && r.pairs.every((p) => p.matches.layout && p.matches.tone && p.score >= 0.8), JSON.stringify(r.pairs));
  check('sections — a run of one dark ground is reported as a tone run',
    rules(r.findings).includes('sections.tone-run') && r.signatures.every((s) => ['black', 'night'].includes(s.tone)), r.signatures.map((s) => `${s.tone} L*${s.lightness} (${s.toneSource})`).join(', '));
  check('sections — signature carries layout, image placement, heading size and height',
    r.signatures[0].columns === 2 && r.signatures[0].imagePosition === 'right' && r.signatures[0].headingPx === 48 && r.signatures[0].heightVh === 0.8,
    JSON.stringify(r.signatures[0]));
}
{
  await load(PAGE(`<main>${SPLIT(1)}${[2, 3, 4, 5].map((i) => SPLIT(i, 'data-diagnostic-ok="sections"')).join('')}</main>`));
  const r = await diagnoseSections(page, { viewport: VP });
  check('sections — data-diagnostic-ok="sections" suppresses the warnings',
    r.findings.length === 0, show(r.findings));
  check('sections — suppressed sections stay in the report',
    r.signatures.length === 5 && r.pairs.every((p) => p.suppressed) && r.signatures.filter((s) => s.ok).length === 4);
}
{
  await load(PAGE(`<main>
    <section style="height:900px;position:relative;background:#222"><div style="position:absolute;inset:0;background:#556 url('data:image/gif;base64,R0lGODlhAQABAAAAACw=')"></div><h1 style="position:absolute;left:120px;bottom:120px;font-size:96px;color:#fff;margin:0">Sell it right</h1></section>
    <section style="padding:160px 240px;text-align:center;background:#f4f1ea"><h2 style="font-size:40px">What we do</h2><p style="max-width:60ch;margin:0 auto">We consign and auction collector cars, and we photograph every one of them in our own studio before it is listed.</p></section>
    <section style="padding:96px 120px;display:grid;grid-template-columns:repeat(3,1fr);gap:32px;background:#fff">${[1, 2, 3].map((i) => `<div><div style="height:240px;background:#999"></div><h3>Step ${i}</h3><p>Short step copy for this card.</p></div>`).join('')}</section>
  </main>`));
  const r = await diagnoseSections(page, { viewport: VP });
  check('sections — varied neighbours produce no similarity warning',
    !rules(r.findings).includes('sections.similar-neighbours'), show(r.findings));
  check('sections — tone is read from the render (full image dark/mid, paper white)',
    r.signatures[1].tone === 'white' && r.signatures[0].imagePosition === 'full' && r.signatures[2].columns === 3,
    r.signatures.map((s) => `${s.tone} L*${s.lightness} ${s.imagePosition} cols ${s.columns}`).join(' | '));
  check('sections — tone comes from the rendered crop, not the CSS colour underneath (#222 under a #556 image)',
    r.signatures.every((x) => /rendered/.test(x.toneSource)) && r.signatures[0].tone !== 'night' && r.signatures[0].cssBackground.from === 'self',
    r.signatures.map((x) => `${x.toneSource} ${x.tone} L*${x.lightness}`).join(' | '));
}

/* ── typography ───────────────────────────────────────────────────────── */
{
  await load(PAGE(`<main style="max-width:640px;margin:0 auto"><h1>Title</h1><h2>Section</h2>
    <p style="font-size:13px">Terms apply to every consignment; the fee is due on sale.</p><p>Body copy at sixteen pixels that reads comfortably.</p></main>`));
  const r = await diagnoseTypography(page, { viewport: VP });
  const f = r.findings.find((x) => x.rule === 'type.functional-min-size');
  check('typography — a 13px paragraph is an error with evidence, location and fix',
    !!f && f.severity === 'error' && /13px/.test(f.message) && wellFormed(r.findings), show(r.findings));
}
{
  await load(PAGE(`<h1>Sell your car</h1><section><h1>Also a title</h1><p>Copy.</p></section>`));
  const r = await diagnoseTypography(page, { viewport: VP });
  check('typography — two h1 are an error', rules(r.findings, 'error').includes('type.h1-count'), show(r.findings));
}
{
  const long = 'The consignment process starts with a call, continues with an inspection in our building, and ends when the car crosses the block at auction with every record attached. '.repeat(3);
  await load(PAGE(`<h1>Title</h1><p style="width:1300px;margin:0">${long}</p>`));
  const r = await diagnoseTypography(page, { viewport: VP });
  const f = r.findings.find((x) => x.rule === 'type.line-length');
  check('typography — an over-long measure is a warning, not an error',
    !!f && f.severity === 'warning' && rules(r.findings, 'error').length === 0, show(r.findings));
}
{
  await load(PAGE(`<h1 style="font-size:64px">Title</h1><h2 style="font-size:40px">One</h2><p style="max-width:62ch;line-height:1">A paragraph set solid at a line height of one, long enough to wrap onto a second line in this column, which makes the leading problem visible to anyone reading it.</p><h4>Skipped</h4><h2 style="font-size:28px">Two</h2>`));
  const r = await diagnoseTypography(page, { viewport: VP });
  check('typography — line-height below 1.2× on a wrapping paragraph is an error', rules(r.findings, 'error').includes('type.line-height'), show(r.findings));
  check('typography — a skipped heading level and h2 at two sizes are warnings',
    rules(r.findings, 'warning').includes('type.heading-skip') && rules(r.findings, 'warning').includes('type.h2-inconsistent'), show(r.findings));
  check('typography — ranks are reported largest first with ratios, nothing enforced on them',
    r.ranks[0].px === 64 && r.ranks.some((k) => k.isBody) && r.ranks[0].ratioToNext > 1, JSON.stringify(r.ranks.map((k) => [k.px, k.weight, k.ratioToNext])));
}
{
  await load(PAGE(`<main style="max-width:640px;margin:0 auto"><h1>Title</h1><h2>Section</h2><p>A clean paragraph at sixteen pixels and one and a half leading, inside a column of about sixty-five characters, so that nothing about it should be reported.</p><a href="#x" style="font-size:12px;position:absolute;left:-9999px" aria-hidden="true">skip</a></main>`));
  const r = await diagnoseTypography(page, { viewport: VP });
  check('typography — a clean page has no findings', r.findings.length === 0, show(r.findings));
}

/* ── motion ───────────────────────────────────────────────────────────── */
const filler = (n) => Array.from({ length: n }, (_, i) => `<section style="height:700px;padding:80px"><h2>Filler ${i}</h2></section>`).join('');
const serveCase = (name, html) => { writeFileSync(join(dir, name), html); return `${srv.origin}/${name}`; };
const REVEAL_CSS = `<style>.rv{opacity:0;transform:translateY(40px);transition:opacity .5s ease-out,transform .5s ease-out}.rv.in{opacity:1;transform:none}a:hover{color:#c00}button:hover{background:#ddd}</style>`;
const IO = `<script>const io=new IntersectionObserver((es)=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}));document.querySelectorAll('.rv:not(.broken)').forEach(el=>io.observe(el));</script>`;
{
  const url = serveCase('m-hidden.html', PAGE(`<h1>Top</h1>${filler(2)}
    <section style="padding:80px"><p class="rv broken" id="lost">This consignment paragraph never gets its reveal class.</p></section>
    <section style="padding:80px"><p id="inline" style="opacity:0">Inline-hidden copy a script forgot to fade in.</p></section>
    <section style="padding:80px"><p class="rv broken" aria-hidden="true">Decorative duplicate, aria-hidden.</p></section>
    <section style="padding:80px"><p class="rv">This one is revealed normally.</p></section>${filler(1)}`, REVEAL_CSS) + IO);
  const r = await diagnoseMotion({ browser, url, viewport: VP });
  const errs = r.findings.filter((f) => f.rule === 'motion.hidden-content');
  check('motion — copy left hidden by a reveal that never fired is an error',
    errs.some((f) => f.location.includes('#lost')) && errs.some((f) => f.location.includes('#inline')) && wellFormed(r.findings), show(r.findings));
  check('motion — aria-hidden and a reveal that ran are not errors',
    errs.length === 2, show(errs));
  check('motion — summary reports transition types, durations and easings',
    (r.summary.types['css-transition'] || 0) >= 1 && Object.keys(r.summary.durations).length > 0 && Object.keys(r.summary.easings).length > 0,
    JSON.stringify({ types: r.summary.types, durations: r.summary.durations, easings: r.summary.easings }));
}
{
  const url = serveCase('m-repeat.html', PAGE(`<h1>Top</h1>${Array.from({ length: 6 }, (_, i) => `<section style="height:800px;padding:80px"><h2 class="rv">Chapter ${i}</h2><p class="rv">Copy for chapter ${i}.</p></section>`).join('')}`, REVEAL_CSS) + IO);
  const r = await diagnoseMotion({ browser, url, viewport: VP });
  const f = r.findings.find((x) => x.rule === 'motion.entrance-repetition');
  check('motion — one entrance everywhere is a warning with the number, never an error',
    !!f && f.severity === 'warning' && /opacity\+translateY/.test(f.message) && rules(r.findings, 'error').length === 0,
    `${show(r.findings)}\n    entrances: ${JSON.stringify(r.summary.entrances)}`);
}
{
  const url = serveCase('m-hover.html', PAGE(`<h1>Hover</h1><p><a href="#a" id="dead" style="display:inline-block;padding:12px;text-decoration:none">No feedback</a></p>
    <p><a href="#b" id="live" style="display:inline-block;padding:12px">Has feedback</a></p>`, `<style>#live:hover{color:#c00}</style>`));
  const r = await diagnoseMotion({ browser, url, viewport: VP });
  const hits = r.findings.filter((f) => f.rule === 'motion.hover-no-feedback');
  check('motion — a link whose hover changes nothing is a warning; one that responds is not',
    hits.length === 1 && hits[0].location.includes('#dead') && hits[0].severity === 'warning', show(r.findings));
}
{
  const url = serveCase('m-hoveronly.html', PAGE(`<h1>Cards</h1><a href="#c" class="card" style="display:block;width:320px;height:200px;background:#ccc;position:relative"><span class="cap" style="position:absolute;left:16px;bottom:16px">View the car</span></a>`,
    `<style>.card .cap{opacity:0;transition:opacity .3s}.card:hover .cap{opacity:1}</style>`));
  const r = await diagnoseMotion({ browser, url, viewport: VP });
  check('motion — a caption revealed on hover is a hover-only warning, not lost content',
    rules(r.findings, 'error').length === 0 && rules(r.findings, 'warning').includes('motion.hover-only-content'), show(r.findings));
}

await ctx.close();
await browser.close();
await srv.close();
rmSync(dir, { recursive: true, force: true });
console.log(failures ? `\n${failures} of ${count} failed` : `\nall ${count} passed`);
process.exit(failures ? 1 : 0);
