#!/usr/bin/env node
/* Regression tests for the vendored colour-measurement scripts
 * (external/zanwei-design-dna — reference tooling, binds nothing).
 *
 *   npm run test:colors
 *
 * Needs sharp, which lives only in external/zanwei-design-dna/node_modules:
 *   (cd external/zanwei-design-dna && npm install)
 *
 * What is defended here, on top of the upstream suite:
 *   1. determinism — the same file measured twice gives byte-identical JSON,
 *      so a ledger row can cite a measurement and anyone can reproduce it;
 *   2. known colours — a solid #EB0014 and a solid #1C1D1D come back within
 *      CIE76 ΔE 2.5 of themselves;
 *   3. verify.mjs is INFORMATIONAL — it passes an identical pair, and its
 *      thresholds are coarse: an accent shifted by ΔE ~12.6 on 20% of the
 *      frame still PASSES (the shift is only visible in the per-entry deltaE),
 *      and only fails once the shifted area or the shift is large. Exit 2 is a
 *      reading, not a build failure, unless a project explicitly opts in.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const VENDOR = join(ROOT, 'external', 'zanwei-design-dna');
const MEASURE = join(VENDOR, 'scripts', 'measure-colors.mjs');
const VERIFY = join(VENDOR, 'scripts', 'verify.mjs');

let sharp;
try {
  sharp = createRequire(join(VENDOR, 'package.json'))('sharp');
} catch {
  console.error('sharp is not installed: run `npm install` inside external/zanwei-design-dna');
  process.exit(1);
}
const { deltaE, parseHex } = await import(pathToFileURL(join(VENDOR, 'scripts', 'color-math.mjs')).href);

let failures = 0;
const ok = (s) => console.log(`\x1b[32m✓\x1b[0m ${s}`);
const bad = (s) => { console.log(`\x1b[31m✗\x1b[0m ${s}`); failures++; };
const check = (cond, msg) => (cond ? ok(msg) : bad(msg));

const dir = mkdtempSync(join(tmpdir(), 'dna-colors-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));

const rgb = (h) => parseHex(h.toLowerCase());
async function write(file, width, height, pixelAt, fmt = 'png') {
  const data = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const c = pixelAt(x, y), o = (y * width + x) * 3;
    data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2];
  }
  const img = sharp(data, { raw: { width, height, channels: 3 } });
  await (fmt === 'jpeg' ? img.jpeg({ quality: 90 }) : img.png()).toFile(file);
  return file;
}
const measureRaw = (file, k = []) => execFileSync(process.execPath, [MEASURE, file, ...k], { encoding: 'utf8' });
const nearest = (palette, h) => palette
  .map((p) => ({ ...p, d: deltaE(rgb(p.hex), rgb(h)) }))
  .sort((a, b) => a.d - b.d)[0];
function verify(implFile, ref) {
  const spec = join(dir, `spec-${Math.random().toString(36).slice(2)}.json`);
  writeFileSync(spec, typeof ref === 'string' ? ref : JSON.stringify(ref));
  const r = spawnSync(process.execPath, [VERIFY, implFile, spec], { encoding: 'utf8' });
  return { code: r.status, report: JSON.parse(r.stdout), line: r.stderr.trim() };
}

/* ── 1. determinism ───────────────────────────────────────────────────────── */
// A noisy image (fixed LCG seed) so k-means has real work and ties to break.
let seed = 12345;
const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32);
const noisy = await write(join(dir, 'noisy.png'), 640, 360, (x, y) => {
  const base = x < 420 ? [28, 29, 29] : y < 180 ? [235, 0, 20] : [244, 241, 236];
  return base.map((v) => Math.max(0, Math.min(255, Math.round(v + (rnd() - 0.5) * 24))));
});
const a = measureRaw(noisy), b = measureRaw(noisy);
check(a === b, `same input measured twice → byte-identical JSON (${a.length} bytes)`);
const a6 = measureRaw(noisy, ['--k', '6']), b6 = measureRaw(noisy, ['--k', '6']);
check(a6 === b6, 'same input, --k 6, measured twice → byte-identical JSON');

/* ── 2. known colours ─────────────────────────────────────────────────────── */
const KNOWN = ['#EB0014', '#1C1D1D'];
const blocks = (x) => (x < 200 ? rgb(KNOWN[0]) : rgb(KNOWN[1]));
for (const fmt of ['png', 'jpeg']) {
  const file = await write(join(dir, `known.${fmt === 'png' ? 'png' : 'jpg'}`), 400, 200, blocks, fmt);
  const m = JSON.parse(measureRaw(file));
  for (const h of KNOWN) {
    const n = nearest(m.palette, h);
    check(n.d <= 2.5, `${fmt}: ${h} measured as ${n.hex}, ΔE ${n.d.toFixed(2)} ≤ 2.5 (coverage ${n.coverage})`);
  }
}

/* ── 3. verify.mjs — informational comparison ─────────────────────────────── */
const GROUND = '#1C1D1D', ACCENT = '#EB0014';
const scene = (accent, share) => (x) => (x < 400 * (1 - share) ? rgb(GROUND) : rgb(accent));
const ref20 = await write(join(dir, 'ref20.png'), 400, 200, scene(ACCENT, 0.2));
const ref20json = measureRaw(ref20);

let v = verify(ref20, ref20json);
check(v.code === 0 && v.report.pass === true, `identical pair → exit ${v.code} (${v.line})`);

const SHIFT = '#D0001A';
const dShift = deltaE(rgb(ACCENT), rgb(SHIFT));
check(dShift > 10, `test shift ${ACCENT} → ${SHIFT} is CIE76 ΔE ${dShift.toFixed(2)}`);

const shift20 = await write(join(dir, 'shift20.png'), 400, 200, scene(SHIFT, 0.2));
v = verify(shift20, ref20json);
const accentEntry = v.report.entries.find((e) => e.specHex === ACCENT.toLowerCase());
check(v.code === 0,
  `accent shifted ΔE ${dShift.toFixed(1)} on 20% of frame → exit ${v.code}: thresholds let it PASS (${v.line})`);
check(accentEntry && Math.abs(accentEntry.deltaE - dShift) < 0.05,
  `…but the per-entry reading shows it: accent entry deltaE ${accentEntry?.deltaE} — read entries, not the verdict`);

const ref50 = await write(join(dir, 'ref50.png'), 400, 200, scene(ACCENT, 0.5));
const shift50 = await write(join(dir, 'shift50.png'), 400, 200, scene(SHIFT, 0.5));
v = verify(shift50, measureRaw(ref50));
check(v.code === 2 && v.report.pass === false, `accent shifted ΔE ${dShift.toFixed(1)} on 50% of frame → exit ${v.code} (${v.line})`);

const BIG = '#C8102E';
const shiftBig = await write(join(dir, 'shiftBig.png'), 400, 200, scene(BIG, 0.2));
v = verify(shiftBig, ref20json);
check(v.code === 2 && v.report.pass === false,
  `accent shifted ΔE ${deltaE(rgb(ACCENT), rgb(BIG)).toFixed(1)} on 20% of frame → exit ${v.code} (${v.line})`);

console.log(failures ? `\n${failures} failing` : '\nall colour checks pass');
process.exit(failures ? 1 : 0);
