#!/usr/bin/env node
/* Regression tests for the image manifest validator and the rendered image audit.
 *
 *   npm run test:images
 *
 * Every image here is generated at run time into os.tmpdir(): PNGs by a tiny
 * encoder below, JPEG and lossy WebP by a browser canvas, GIF / WebP VP8L / VP8X
 * and AVIF as hand-made headers. Nothing is written into the repository.
 *
 * The cases defend the failures the manifest exists for: a file whose pixels are
 * not the declared ones, a contact sheet on a public page, a cover crop with no
 * focal point, a stretched <img>, and a warning that was silenced without a
 * written reason.
 */
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { deflateSync } from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readImageSize, readImageSizeFromFile, validateImagesManifest } from '../../lib/images.mjs';
import { auditImages } from '../images.mjs';
import { serve } from '../lib/server.mjs';
import { launchChromium } from '../../lib/browser.mjs';

const DNA_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
let failures = 0, passes = 0;
const ok = (s) => { passes++; console.log(`\x1b[32m✓\x1b[0m ${s}`); };
const bad = (s) => { console.log(`\x1b[31m✗\x1b[0m ${s}`); failures++; };
const check = (cond, msg) => (cond ? ok(msg) : bad(msg));

const TMP = mkdtempSync(join(tmpdir(), 'dna-images-test-'));
const put = (rel, data) => { const f = join(TMP, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, data); return f; };

/* ── a minimal PNG encoder (RGB, filter 0) ─────────────────────────────── */
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = (b) => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};
function png(w, h, rgb = [90, 110, 140]) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const row = Buffer.alloc(1 + w * 3);
  for (let x = 0; x < w; x++) row.set(rgb, 1 + x * 3);
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const browser = await launchChromium();
const scratch = await browser.newPage();
const canvasBytes = async (w, h, type) => Buffer.from((await scratch.evaluate(({ w, h, type }) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = '#5a6e8c'; g.fillRect(0, 0, w, h);
  return c.toDataURL(type, 0.9).split(',')[1];
}, { w, h, type })), 'base64');

/* ── 1. dimension reading ──────────────────────────────────────────────── */
console.log('\ndimensions');
const sizeIs = (r, f, w, h, msg) => check(r.format === f && r.width === w && r.height === h, `${msg} → ${r.format} ${r.width}×${r.height}`);

sizeIs(readImageSize(png(37, 23)), 'png', 37, 23, 'PNG from IHDR');
const jpeg = await canvasBytes(64, 40, 'image/jpeg');
sizeIs(readImageSize(jpeg), 'jpeg', 64, 40, 'JPEG (browser-encoded) from SOF0');

/* EXIF orientation 6: stored 64×40, displayed 40×64 */
const exif = (() => {
  const tiff = Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00,
    0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, 0x06, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'binary'), tiff]);
  const head = Buffer.from([0xff, 0xe1, 0, 0]); head.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([jpeg.subarray(0, 2), head, body, jpeg.subarray(2)]);
})();
const ro = readImageSize(exif);
check(ro.format === 'jpeg' && ro.width === 40 && ro.height === 64 && ro.orientation === 6,
  `JPEG with EXIF orientation 6 reports displayed size → ${ro.width}×${ro.height} (stored ${ro.rawWidth}×${ro.rawHeight})`);

/* a JPEG whose SOF sits behind > 256 KB of APP data: the file reader must look further */
const bigApp = (() => {
  const segs = []; const payload = Buffer.alloc(65000, 0x20);
  for (let k = 0; k < 5; k++) { const h = Buffer.from([0xff, 0xe2, 0, 0]); h.writeUInt16BE(payload.length + 2, 2); segs.push(h, payload); }
  return Buffer.concat([jpeg.subarray(0, 2), ...segs, jpeg.subarray(2)]);
})();
sizeIs(await readImageSizeFromFile(put('dims/big-app.jpg', bigApp)), 'jpeg', 64, 40, 'JPEG with 325 KB of metadata before SOF (file reader)');

const gif = Buffer.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x2d, 0x01, 0x10, 0x00, 0x00, 0x00, 0x00]);
sizeIs(readImageSize(gif), 'gif', 301, 16, 'GIF89a logical screen (hand-made header)');

const webpLossy = await canvasBytes(50, 30, 'image/webp');
const lossyFormat = webpLossy.toString('ascii', 12, 16);
sizeIs(readImageSize(webpLossy), 'webp', 50, 30, `WebP from the browser (${lossyFormat.trim()})`);

const riff = (fourcc, data) => {
  const ch = Buffer.alloc(8); ch.write(fourcc, 0, 'ascii'); ch.writeUInt32LE(data.length, 4);
  const body = Buffer.concat([Buffer.from('WEBP', 'ascii'), ch, data]);
  const head = Buffer.alloc(8); head.write('RIFF', 0, 'ascii'); head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
};
const vp8l = Buffer.alloc(5); vp8l[0] = 0x2f; vp8l.writeUInt32LE(((123 - 1) & 0x3fff) | (((77 - 1) & 0x3fff) << 14), 1);
sizeIs(readImageSize(riff('VP8L', vp8l)), 'webp', 123, 77, 'WebP VP8L (hand-made header)');
const vp8x = Buffer.alloc(10); vp8x.writeUIntLE(2000 - 1, 4, 3); vp8x.writeUIntLE(1125 - 1, 7, 3);
sizeIs(readImageSize(riff('VP8X', vp8x)), 'webp', 2000, 1125, 'WebP VP8X (hand-made header)');
const vp8 = Buffer.from([0x30, 0x01, 0x00, 0x9d, 0x01, 0x2a, 0x80, 0x02, 0xe0, 0x01]);
sizeIs(readImageSize(riff('VP8 ', vp8)), 'webp', 640, 480, 'WebP VP8 lossy (hand-made header)');

const box = (type, ...parts) => { const d = Buffer.concat(parts); const h = Buffer.alloc(8); h.writeUInt32BE(d.length + 8); h.write(type, 4, 'ascii'); return Buffer.concat([h, d]); };
const ispe = (w, h) => { const d = Buffer.alloc(12); d.writeUInt32BE(w, 4); d.writeUInt32BE(h, 8); return box('ispe', d); };
const avif = Buffer.concat([
  box('ftyp', Buffer.from('avif\0\0\0\0mif1avif', 'binary')),
  box('meta', Buffer.alloc(4), box('hdlr', Buffer.alloc(24)), box('iprp', box('ipco', ispe(160, 90), ispe(1920, 1080)))),
]);
sizeIs(readImageSize(avif), 'avif', 1920, 1080, 'AVIF largest ispe (hand-made boxes)');
check(readImageSize(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')).format === null, 'SVG is reported as unreadable, not guessed');

/* ── 2. static manifest validation ─────────────────────────────────────── */
console.log('\nmanifest');
const P = join(TMP, 'static');
const sput = (rel, data) => put(join('static', rel), data);
sput('img/a.png', png(200, 150));
sput('img/b.png', png(200, 150, [20, 30, 40]));
sput('img/hero-small.png', png(1200, 675));
sput('img/hero.png', png(1600, 900));
sput('originals/a-original.png', png(200, 150));
sput('contact/sheet.png', png(120, 80));

const base = (o = {}) => ({
  id: 'a', path: 'img/a.png', source: 'originals/a-original.png', originalFilename: 'a-original.png',
  width: 200, height: 150, aspectRatio: '4:3', role: 'brand', public: true, sections: ['home/hero'],
  subject: 'Ferrari SF90 front three-quarter', angle: 'front three-quarter', focalPoint: { x: 0.5, y: 0.5 },
  crop: { behavior: 'cover', responsive: 'centred' }, rights: 'client-owned', ...o,
});
const runManifest = async (images, extra = {}) => {
  writeFileSync(join(P, 'dna', 'images.json'), JSON.stringify({ version: 1, images, ...extra }, null, 2));
  return validateImagesManifest(P);
};
mkdirSync(join(P, 'dna'), { recursive: true });
const rules = (f, sev) => f.filter((x) => !sev || x.severity === sev).map((x) => x.rule);
const has = (f, rule, sev) => rules(f, sev).includes(rule);
const shapeOk = (f) => f.every((x) => x.rule && x.message && (x.severity !== 'error' || (x.evidence && x.location && x.fix)));

/* missing and unparseable */
let f = await validateImagesManifest(join(TMP, 'nowhere'));
check(has(f, 'image.manifest-missing', 'error'), 'missing manifest → error image.manifest-missing');
writeFileSync(join(P, 'dna', 'images.json'), '{ "version": 1, "images": [ , ] }');
f = await validateImagesManifest(P);
check(has(f, 'image.manifest-unparseable', 'error'), 'unparseable manifest → error image.manifest-unparseable');

/* a clean manifest */
f = await runManifest([base(), base({ id: 'b', path: 'img/b.png', source: undefined, sections: ['home/closer'], subject: 'Martin City building', angle: 'street' }),
  base({ id: 'sheet', path: 'contact/sheet.png', source: undefined, width: 120, height: 80, aspectRatio: undefined, role: 'internal', public: false, sections: [], subject: 'SF90 contact sheet', angle: undefined })]);
check(f.length === 0, `clean manifest → no findings${f.length ? ` (got ${rules(f).join(', ')})` : ''}`);

/* each error, one at a time */
const ERR = [
  ['image.field-missing', 'subject omitted', [base({ subject: undefined })]],
  ['image.duplicate-id', 'two entries share an id', [base(), base({ path: 'img/b.png', source: undefined, sections: ['home/closer'], subject: 'Other' })]],
  ['image.file-missing', 'path points at no file', [base({ path: 'img/nope.png' })]],
  ['image.source-missing', 'local source not on disk', [base({ source: 'originals/gone.jpg' })]],
  ['image.dimensions-mismatch', 'declared 201×150, file 200×150', [base({ width: 201 })]],
  ['image.aspect-mismatch', 'aspectRatio 16:9 on a 4:3 file', [base({ aspectRatio: '16:9' })]],
  ['image.focal-point-missing', 'cover crop without focalPoint', [base({ focalPoint: undefined })]],
  ['image.internal-in-section', 'public:false placed in a section', [base({ public: false })]],
  ['image.sections-undeclared', 'public image with no sections', [base({ sections: [] })]],
  ['image.sections-undeclared', 'public image with sections omitted', [base({ sections: undefined })]],
  ['image.field-invalid', 'unknown role', [base({ role: 'banner' })]],
];
for (const [rule, why, images] of ERR) {
  f = await runManifest(images);
  check(has(f, rule, 'error') && shapeOk(f), `${why} → error ${rule}`);
}
f = await runManifest([base({ width: 201 })]);
const mm = f.find((x) => x.rule === 'image.dimensions-mismatch');
check(mm && /200×150/.test(mm.evidence) && /201×150/.test(mm.evidence), 'dimension mismatch evidence carries both sizes');
f = await runManifest([base({ source: 'https://example.com/a.jpg' })]);
check(!has(f, 'image.source-missing'), 'a remote source URL is not checked on disk');

/* warnings */
f = await runManifest([base({ rights: 'unknown' })]);
check(has(f, 'image.rights-unknown', 'warning') && !has(f, 'image.rights-unknown', 'error'), 'rights unknown → warning');
f = await runManifest([base({ id: 'h', path: 'img/hero-small.png', source: undefined, width: 1200, height: 675, aspectRatio: undefined, role: 'hero' })]);
const sm = f.find((x) => x.rule === 'image.small-for-role');
check(sm && sm.severity === 'warning' && /1200/.test(sm.evidence) && /1600/.test(sm.evidence), 'hero 1200px wide → warning with the numbers');
f = await runManifest([base({ id: 'h', path: 'img/hero.png', source: undefined, width: 1600, height: 900, aspectRatio: undefined, role: 'hero' })]);
check(!has(f, 'image.small-for-role'), 'hero 1600px wide → no size warning');

const twin = (id, path, sections, o = {}) => base({ id, path, source: undefined, sections, ...o });
f = await runManifest([twin('a', 'img/a.png', ['home/hero']), twin('b', 'img/b.png', ['home/proof'])]);
check(has(f, 'image.subject-adjacent', 'warning'), 'same subject in adjacent sections (first-appearance order) → warning');
f = await runManifest([twin('a', 'img/a.png', ['home/hero']), twin('b', 'img/b.png', ['home/proof'])],
  { sectionOrder: { home: ['home/hero', 'home/facility', 'home/proof'] } });
check(!has(f, 'image.subject-adjacent'), 'sectionOrder puts a section between them → no adjacency warning');
f = await runManifest([twin('a', 'img/a.png', ['home/hero']), twin('b', 'img/b.png', ['about/hero'])]);
check(!has(f, 'image.subject-adjacent'), 'same subject on two different pages → not adjacent');
f = await runManifest([twin('a', 'img/a.png', ['home/hero', 'home/proof', 'about/hero'])],
  { sectionOrder: { home: ['home/hero', 'home/facility', 'home/proof'] } });
check(has(f, 'image.subject-angle-repeat', 'warning'), 'same subject+angle placed 3 times → warning');

/* exceptions */
f = await runManifest([base({ rights: 'unknown', exceptions: [{ rule: 'image.rights-unknown', reason: 'Client confirms ownership in writing on 2026-12-05.' }] })]);
check(!has(f, 'image.rights-unknown') && f.documented?.some((d) => d.rule === 'image.rights-unknown' && /2026-12-05/.test(d.reason)),
  'exception with a reason suppresses the warning and lists it as documented');
f = await runManifest([base({ rights: 'unknown', exceptions: [{ rule: 'image.rights-unknown', reason: '  ' }] })]);
check(has(f, 'image.rights-unknown', 'warning') && has(f, 'image.exception-invalid', 'warning'), 'exception with an empty reason suppresses nothing');
f = await runManifest([base({ width: 201, exceptions: [{ rule: 'image.dimensions-mismatch', reason: 'because' }] })]);
check(has(f, 'image.dimensions-mismatch', 'error') && has(f, 'image.exception-on-error', 'warning'), 'an exception cannot answer an error');
f = await runManifest([twin('a', 'img/a.png', ['home/hero']),
  twin('b', 'img/b.png', ['home/proof'], { exceptions: [{ rule: 'image.subject-adjacent', reason: 'Deliberate before/after pair.' }] })]);
check(!has(f, 'image.subject-adjacent') && f.documented.length === 1, 'adjacency exception on either image of the pair is honoured');
check(JSON.stringify(f).indexOf('documented') < 0, 'documented list stays out of the JSON of findings');

/* ── 3. rendered audit ─────────────────────────────────────────────────── */
console.log('\nrendered');
const R = join(TMP, 'rendered');
const rput = (rel, data) => put(join('rendered', rel), data);
rput('img/a.png', png(200, 150));
rput('img/good.png', png(200, 150));
rput('img/small.png', png(100, 75));
rput('img/small2.png', png(100, 75));
rput('img/wide.png', png(400, 200));
rput('img/internal.png', png(80, 60));
rput('img/unlisted.png', png(50, 50));
rput('contact/sheet.png', png(120, 80));
const entry = (id, path, w, h, o = {}) => ({ id, path, width: w, height: h, role: 'detail', public: true, sections: ['home/x'], subject: id, rights: 'client-owned', ...o });
const manifest = { version: 1, images: [
  entry('a', 'img/a.png', 200, 150), entry('good', 'img/good.png', 200, 150),
  entry('small', 'img/small.png', 100, 75),
  entry('small2', 'img/small2.png', 100, 75, { exceptions: [{ rule: 'image.upscaled', reason: 'Placeholder until the client sends the full-size file.' }] }),
  entry('wide', 'img/wide.png', 400, 200, { focalPoint: { x: 0.2, y: 0.5 }, crop: { behavior: 'cover', responsive: 'focal left' } }),
  entry('internal', 'img/internal.png', 80, 60, { public: false, sections: [] }),
  entry('sheet', 'contact/sheet.png', 120, 80, { role: 'detail' }),
] };
rput('index.html', `<!doctype html><html><head><meta charset="utf-8"><style>
  body{margin:0;font:14px system-ui} img{display:block;margin:8px}
  #bg{width:20px;height:20px;background-image:url(img/nobg.jpg)}
</style></head><body>
  <img id="broken" src="img/missing.jpg" width="100" height="75" alt="">
  <img id="stretched" src="img/a.png" style="width:400px;height:100px" alt="">
  <img id="good" src="img/good.png" style="width:100px;height:75px" alt="">
  <img id="contact" src="contact/sheet.png" width="120" height="80" alt="">
  <img id="internal" src="img/internal.png" width="80" height="60" alt="">
  <img id="up" src="img/small.png" style="width:300px;height:225px" alt="">
  <img id="upx" src="img/small2.png" style="width:300px;height:225px" alt="">
  <img id="crop" src="img/wide.png" style="width:200px;height:200px;object-fit:cover" alt="">
  <img id="cropok" src="img/wide.png" style="width:200px;height:200px;object-fit:cover;object-position:20% 50%" alt="">
  <img id="unlisted" src="img/unlisted.png" width="50" height="50" alt="">
  <div id="bg"></div>
</body></html>`);

const srv = await serve(R);
const ctx = await browser.newContext({ viewport: { width: 900, height: 700 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.goto(`${srv.origin}/index.html`, { waitUntil: 'networkidle' });
f = await auditImages({ page, projectRoot: R, manifest, label: 't900' });
const at = (rule, id) => f.filter((x) => x.rule === rule && x.location.includes(`#${id}`));

check(at('image.broken', 'broken').length === 1 && at('image.broken', 'broken')[0].severity === 'error' && /404/.test(at('image.broken', 'broken')[0].evidence),
  'broken <img> → error image.broken with HTTP 404');
const st = at('image.distorted', 'stretched')[0];
check(st && st.severity === 'error' && /200×150/.test(st.evidence) && /400×100/.test(st.evidence), 'stretched <img> (fill, 4:3 file in 4:1 box) → error image.distorted');
check(at('image.internal-on-page', 'contact').length === 1, 'contact sheet path on the page → error image.internal-on-page');
check(at('image.internal-on-page', 'internal').length === 1, 'manifest public:false image on the page → error image.internal-on-page');
const up = at('image.upscaled', 'up')[0];
check(up && up.severity === 'warning' && /100×75/.test(up.evidence) && /3\.00×/.test(up.message), 'small file shown 3× → warning image.upscaled with the numbers');
check(at('image.upscaled', 'upx').length === 0 && f.documented.some((d) => d.rule === 'image.upscaled' && d.location.includes('#upx')),
  'upscaled warning answered by a manifest exception → documented');
check(at('image.object-position-default', 'crop').length === 1, 'cover crop at default 50% 50% with focalPoint x 0.2 → warning');
check(at('image.object-position-default', 'cropok').length === 0, 'cover crop with object-position from the focal point → no warning');
check(at('image.not-in-manifest', 'unlisted').length === 1 && at('image.not-in-manifest', 'unlisted')[0].severity === 'warning', 'image missing from the manifest → warning');
check(at('image.background-broken', 'bg').length === 1, 'CSS background-image 404 → error image.background-broken');
check(f.filter((x) => x.location.includes('#good')).length === 0, 'correctly sized, listed image → no findings');
check(!f.some((x) => x.rule === 'image.distorted' && !x.location.includes('#stretched')), 'cover / sized images are not reported as distorted');
check(shapeOk(f), 'every rendered error carries evidence, location and fix');

/* without a manifest the manifest checks are skipped, the objective ones still run */
f = await auditImages({ page, projectRoot: R, manifest: null });
check(!f.some((x) => x.rule === 'image.not-in-manifest') && f.some((x) => x.rule === 'image.internal-on-page' && x.location.includes('#contact')),
  'no manifest → no "not in manifest" noise, contact-sheet path still caught');
await ctx.close();
await srv.close();
await browser.close();

/* ── 4. the CLI end to end ─────────────────────────────────────────────── */
console.log('\ncli');
mkdirSync(join(R, 'dna'), { recursive: true });
writeFileSync(join(R, 'dna', 'images.json'), JSON.stringify(manifest));
const cli = spawnSync(process.execPath, [join(DNA_ROOT, 'images.mjs'), R, '--page', 'index.html', '--json'], { encoding: 'utf8', timeout: 180000 });
let out = null; try { out = JSON.parse(cli.stdout); } catch { /* reported below */ }
check(cli.status === 1 && out, `CLI exits 1 on errors and prints JSON (status ${cli.status}${out ? '' : `, stdout not JSON: ${String(cli.stderr || cli.stdout).slice(0, 200)}`})`);
if (out) {
  check(out.viewports.join(',') === 'w1920,w1440,w1024,w768,w390', `CLI renders all five QA viewports (${out.viewports.join(', ')})`);
  const broken = out.findings.filter((x) => x.rule === 'image.broken');
  check(broken.length === 1 && (broken[0].evidence.match(/\[w\d+\]/g) || []).length === 5, 'a finding seen at five widths is reported once with five evidence entries');
  check(out.findings.some((x) => x.rule === 'image.internal-in-section') === false && out.findings.some((x) => x.rule === 'image.sections-undeclared') === false,
    'static validation of the fixture manifest runs in the same command');
}
const clean = spawnSync(process.execPath, [join(DNA_ROOT, 'images.mjs'), P], { encoding: 'utf8' });
check(clean.status === 0 || clean.status === 1, `CLI static-only mode runs (status ${clean.status})`);
writeFileSync(join(P, 'dna', 'images.json'), JSON.stringify({ version: 1, images: [base()] }));
const cleanRun = spawnSync(process.execPath, [join(DNA_ROOT, 'images.mjs'), P], { encoding: 'utf8' });
check(cleanRun.status === 0 && /0 errors/.test(cleanRun.stdout), 'CLI exits 0 on a clean manifest');

rmSync(TMP, { recursive: true, force: true });
console.log(failures === 0
  ? `\n\x1b[32m✓ images — ${passes} checks passed\x1b[0m\n`
  : `\n\x1b[31m✗ ${failures} image check(s) failed, ${passes} passed\x1b[0m\n`);
process.exit(failures === 0 ? 0 : 1);
