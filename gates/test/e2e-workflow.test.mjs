#!/usr/bin/env node
/* End-to-end check of the seams between the workflow validator, the image
 * manifest validator, the gate runner and the review stage — the pieces were
 * written separately, so this proves they agree on one real project.
 *
 *   npm run test:e2e
 *
 * Builds a temp project with filled stage 1–4 artefacts and one real image,
 * runs the implementation gate, `npm run gates` (five widths, visual-qa.json),
 * stage 6 against that real visual-qa.json, then the done gate with a review
 * that cites a real screenshot — and the negative cases next to each. */
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { deflateSync } from 'node:zlib';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
let failures = 0;
const check = (c, m) => { console.log(`${c ? '\x1b[32m✓' : '\x1b[31m✗'}\x1b[0m ${m}`); if (!c) failures++; };
const run = (args) => spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', timeout: 600000 });

/* a real PNG, 1600×1000, so dimensions are read from the file and not trusted */
function png(w, h) {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const row = Buffer.alloc(1 + w * 3, 90); row[0] = 0;
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const dir = mkdtempSync(join(tmpdir(), 'dna-e2e-'));
const dna = join(dir, 'dna');
mkdirSync(join(dir, 'assets'), { recursive: true }); mkdirSync(dna);
writeFileSync(join(dir, 'assets', 'hero.png'), png(1600, 1000));
writeFileSync(join(dir, 'index.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>e2e</title>
<style>body{margin:0;font:18px/1.5 system-ui;color:#111;background:#fff}main section{padding:64px 24px}img{display:block;width:100%;height:auto;max-width:1600px}a:hover{text-decoration:none}</style></head>
<body><main><section id="hero"><h1>Consign your car</h1><p>We sell it at auction and handle every step of the listing for you, from photography to the final handover.</p><img src="assets/hero.png" width="1600" height="1000" alt="A car in the studio"></section>
<section id="how"><h2>How it works</h2><p>Three steps, each one written plainly, with the time it takes and who does the work at every stage.</p><a href="#hero">Back to the top</a></section></main></body></html>`);

const J = (f, o) => writeFileSync(join(dna, f), JSON.stringify(o, null, 2));
J('requirements-matrix.json', { sources: [{ id: 'brief', kind: 'brief', path: 'index.html', date: '2026-12-03' }], sections: {
  objectives: [{ text: 'Get consignment leads', source: 'brief' }], content: [{ text: 'How it works copy', source: 'brief' }],
  functionality: [{ text: 'Anchor link back to top', source: 'brief' }], sitemap: [{ page: 'index', slug: '/', purpose: 'home', source: 'brief' }],
  journeys: [{ goal: 'understand consignment', steps: ['read hero', 'read how it works'], source: 'brief' }],
  conversion: [{ text: 'contact', source: 'brief' }], brand: [{ text: 'plain type', source: 'brief' }], limitations: [{ text: 'one test image', source: 'brief' }] } });
J('reference-analysis.json', { references: [{ id: 'r1', kind: 'live', url: 'https://example.com', capturedAt: '2026-12-03',
  observed: [{ id: 'o1', fact: 'large image under the headline', category: 'composition' }],
  measured: [{ id: 'm1', property: 'h1 size', value: '56px', method: 'computed style', category: 'typography' }],
  inferred: [{ id: 'i1', principle: 'image follows the claim', basedOn: ['o1'], category: 'composition' }],
  proposed: [{ id: 'p1', decision: 'headline then studio photo', derivedFrom: ['i1'], notCopied: 'their grid and crop', category: 'composition' }] }] });
J('images.json', { version: 1, images: [{ id: 'hero', path: 'assets/hero.png', source: 'assets/hero.png', originalFilename: 'hero.png', width: 1600, height: 1000,
  aspectRatio: '16:10', role: 'hero', public: true, sections: ['index/hero'], subject: 'test car studio', focalPoint: { x: 0.5, y: 0.5 },
  crop: { behavior: 'none', responsive: 'scales with width' }, rights: 'client-owned' }] });
J('section-storyboard.json', { pages: [{ page: 'index', sections: [
  { id: 'hero', purpose: 'state the offer', layout: 'headline over full-width photo', typography: 'h1 then lead', imageStrategy: { images: ['hero'] }, background: 'white', density: 'low', transitionToNext: 'hard cut', interaction: 'none', motion: null },
  { id: 'how', purpose: 'explain steps', layout: 'single text column', typography: 'h2 then body', imageStrategy: { none: 'text-only step' }, background: 'white', density: 'medium', transitionToNext: 'end', interaction: 'anchor link', motion: null }] }] });

let r = run(['workflow.mjs', dir, '--gate', 'implementation']);
check(r.status === 0, `filled stage 1–4 artefacts open the implementation gate (exit ${r.status})`);

const brokenImages = JSON.parse(readFileSync(join(dna, 'images.json'), 'utf8')); brokenImages.images[0].width = 1200;
J('images.json', brokenImages);
r = run(['workflow.mjs', dir, '--gate', 'implementation']);
check(r.status === 1 && /dimension|width/i.test(r.stdout), 'a declared width that disagrees with the real file closes the gate');
brokenImages.images[0].width = 1600; J('images.json', brokenImages);

r = run(['gates/run.mjs', dir]);
check(r.status === 0, `npm run gates passes on the clean page (exit ${r.status})${r.status ? '\n' + r.stdout.slice(-1500) : ''}`);
const qa = existsSync(join(dir, '.gates', 'visual-qa.json')) ? JSON.parse(readFileSync(join(dir, '.gates', 'visual-qa.json'), 'utf8')) : null;
check(qa && qa.viewports.length >= 5 && qa.viewports.every((v) => existsSync(join(dir, v.screenshot))), 'visual-qa.json lists five widths and every screenshot exists');

r = run(['workflow.mjs', dir, '--stage', '6']);
check(r.status === 0, `stage 6 accepts the real visual-qa.json written by the gate runner (exit ${r.status})${r.status ? '\n' + r.stdout.slice(-800) : ''}`);

J('review.json', { reviewedAt: '2026-12-03', defects: [{ id: 'd1', observation: 'the lead runs to 90 characters at 1920', evidence: qa.viewports[0].screenshot, location: 'index.html #hero p', fix: 'cap the lead at 60ch', status: 'open' }] });
r = run(['workflow.mjs', dir, '--gate', 'done']);
check(r.status === 1, 'an open defect keeps the done gate closed');
J('review.json', { reviewedAt: '2026-12-03', defects: [{ id: 'd1', observation: 'the lead runs to 90 characters at 1920', evidence: qa.viewports[0].screenshot, location: 'index.html #hero p', fix: 'cap the lead at 60ch', status: 'fixed' }] });
r = run(['workflow.mjs', dir, '--gate', 'done']);
check(r.status === 0, `a fixed defect with a real screenshot opens the done gate (exit ${r.status})${r.status ? '\n' + r.stdout.slice(-800) : ''}`);
J('review.json', { reviewedAt: '2026-12-03', defects: [{ id: 'd1', observation: 'x', evidence: '.gates/screens/nope.png', location: 'x', fix: 'x', status: 'fixed' }] });
r = run(['workflow.mjs', dir, '--gate', 'done']);
check(r.status === 1, 'a review citing a screenshot that does not exist fails');

/* a public page that shows an internal contact sheet is blocked by the gate runner */
mkdirSync(join(dir, '_internal', 'contact'), { recursive: true });
writeFileSync(join(dir, '_internal', 'contact', 'sheet.png'), png(400, 300));
writeFileSync(join(dir, 'index.html'), readFileSync(join(dir, 'index.html'), 'utf8').replace('</main>', '<section><img src="_internal/contact/sheet.png" width="400" height="300" alt="sheet"></section></main>'));
r = run(['gates/run.mjs', dir]);
check(r.status === 1 && /contact|internal/i.test(r.stdout), 'an internal contact sheet on the public page blocks the gate run');

rmSync(dir, { recursive: true, force: true });
console.log(failures ? `\n\x1b[31m${failures} failed\x1b[0m` : '\nall passed');
process.exit(failures ? 1 : 0);
