/* The image manifest: what every picture on a page is, where it came from, and
 * where it is allowed to appear.
 *
 *   <project>/dna/images.json
 *   { version: 1,
 *     sectionOrder?: { "<page>": ["<page>/<section>", ...] },   // optional, see below
 *     images: [ { id, path, source?, originalFilename?, width, height, aspectRatio?,
 *                 role, public, sections, subject, angle?, focalPoint?, crop?, rights,
 *                 exceptions?: [{ rule, reason }] } ] }
 *
 * Why it exists: a contact sheet shipped on a public page, the same car appeared
 * in two adjacent chapters, a hero was cut from an 1100px file and a "focal point"
 * lived only in someone's memory. Each of those is a fact a file can carry and a
 * tool can check, so the manifest carries it and this module checks it.
 *
 * ERRORS are objective: the manifest is unreadable, a required field is absent,
 * an id repeats, a file is not where it says, the declared pixels are not the
 * file's pixels, a cover crop has no focal point, internal material is placed in
 * a section, a public image declares no usage. WARNINGS are judgement with the
 * numbers attached: unknown rights, a file small for its role, one subject in two
 * adjacent sections, one subject+angle used three or more times. A warning may be
 * answered by an `exceptions` entry ({ rule, reason } with a non-empty reason) on
 * the image; it then moves to the "documented exceptions" list instead of the
 * findings. Errors cannot be excepted.
 *
 * SECTION ORDER. Sections are "page/section-id" ("hero" with no slash belongs to
 * page "index"). Adjacency per page follows `sectionOrder[page]` when the manifest
 * declares it; any section it does not list, and every page it does not cover,
 * follows the order in which sections first appear while reading `images` top to
 * bottom (each image's `sections` array in order).
 *
 * Dimensions are read from the file headers with no dependency: PNG (IHDR), JPEG
 * (SOFn, with EXIF orientation 5–8 swapping width/height the way browsers display
 * it), GIF, WebP (VP8 / VP8L / VP8X), AVIF/HEIF (largest `ispe`). Anything else —
 * SVG included — is reported as unverified (warning), never as wrong.
 */
import { readFile, stat, open } from 'node:fs/promises';
import { join, resolve, isAbsolute, relative } from 'node:path';
import { error, warning } from './findings.mjs';

export const ROLES = Object.freeze(['hero', 'section', 'detail', 'gallery', 'background', 'vehicle', 'people', 'brand', 'internal']);
export const RIGHTS = Object.freeze(['client-owned', 'licensed', 'generated', 'stock', 'unknown']);
export const CROP_BEHAVIORS = Object.freeze(['cover', 'contain', 'none']);
/* every rule this module or the rendered audit can raise as an error — none can be excepted */
export const IMAGE_ERROR_RULES = Object.freeze([
  'image.manifest-missing', 'image.manifest-unparseable', 'image.field-missing', 'image.field-invalid',
  'image.duplicate-id', 'image.path-outside', 'image.file-missing', 'image.dimensions-mismatch',
  'image.aspect-mismatch', 'image.source-missing', 'image.focal-point-missing', 'image.internal-public',
  'image.internal-in-section', 'image.sections-undeclared',
  'image.broken', 'image.background-broken', 'image.distorted', 'image.internal-on-page',
]);
export const REQUIRED_FIELDS = Object.freeze(['id', 'path', 'width', 'height', 'role', 'public', 'subject', 'rights']);

/* minimum sensible pixel width per role (warning only); brand and internal have none */
export const ROLE_MIN_WIDTH = Object.freeze({
  hero: 1600, background: 1600, section: 1200, vehicle: 1200, gallery: 1000, detail: 800, people: 800,
});

/* path markers of internal material that must never reach a public page */
export const INTERNAL_PATH = /(^|\/)contact(\/|$)|contact[-_ ]?sheets?|(^|\/)_internal(\/|$)/i;
export const isInternalPath = (p) => INTERNAL_PATH.test(String(p || '').replace(/\\/g, '/'));

/* ── dimensions ──────────────────────────────────────────────────────────── */

/* Parse width/height from the first bytes of an image. Returns
   { format, width, height, orientation? } or { format: null } when unknown or
   truncated. Pure; exported so the test can feed it hand-made headers. */
export function readImageSize(buf) {
  if (!buf || buf.length < 12) return { format: null };
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
  /* PNG */
  if (b.length >= 24 && b.readUInt32BE(0) === 0x89504e47 && b.readUInt32BE(4) === 0x0d0a1a0a && b.toString('ascii', 12, 16) === 'IHDR') {
    return { format: 'png', width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  }
  /* GIF */
  const sig = b.toString('ascii', 0, 6);
  if (sig === 'GIF87a' || sig === 'GIF89a') return { format: 'gif', width: b.readUInt16LE(6), height: b.readUInt16LE(8) };
  /* JPEG */
  if (b[0] === 0xff && b[1] === 0xd8) return readJpeg(b);
  /* WebP */
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return readWebp(b);
  /* AVIF / HEIF (ISO BMFF with ftyp) */
  if (b.toString('ascii', 4, 8) === 'ftyp') return readBmff(b);
  return { format: null };
}

function readJpeg(b) {
  let i = 2, orientation = 1;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }                      /* fill byte */
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
    if (m === 0xd9 || m === 0xda) break;                    /* EOI / SOS before any SOF */
    const len = b.readUInt16BE(i + 2);
    if (m === 0xe1 && b.toString('ascii', i + 4, i + 10) === 'Exif\0\0') {
      const o = exifOrientation(b, i + 10, i + 2 + len);
      if (o) orientation = o;
    }
    /* SOF0..SOF15 except DHT (C4), JPG (C8), DAC (CC) */
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      if (i + 9 > b.length) return { format: null };
      const height = b.readUInt16BE(i + 5), width = b.readUInt16BE(i + 7);
      const swap = orientation >= 5 && orientation <= 8;
      return { format: 'jpeg', width: swap ? height : width, height: swap ? width : height, orientation, rawWidth: width, rawHeight: height };
    }
    i += 2 + len;
  }
  return { format: null };
}

function exifOrientation(b, tiff, end) {
  try {
    const le = b.toString('ascii', tiff, tiff + 2) === 'II';
    const u16 = (o) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o));
    const u32 = (o) => (le ? b.readUInt32LE(o) : b.readUInt32BE(o));
    const ifd = tiff + u32(tiff + 4);
    const n = u16(ifd);
    for (let k = 0; k < n; k++) {
      const e = ifd + 2 + k * 12;
      if (e + 12 > end) break;
      if (u16(e) === 0x0112) return u16(e + 8);
    }
  } catch { /* malformed EXIF: orientation stays 1 */ }
  return 0;
}

function readWebp(b) {
  const chunk = b.toString('ascii', 12, 16), d = 20;
  if (chunk === 'VP8 ' && b.length >= d + 10 && b[d + 3] === 0x9d && b[d + 4] === 0x01 && b[d + 5] === 0x2a) {
    return { format: 'webp', width: b.readUInt16LE(d + 6) & 0x3fff, height: b.readUInt16LE(d + 8) & 0x3fff };
  }
  if (chunk === 'VP8L' && b.length >= d + 5 && b[d] === 0x2f) {
    const bits = b.readUInt32LE(d + 1);
    return { format: 'webp', width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  if (chunk === 'VP8X' && b.length >= d + 10) {
    return { format: 'webp', width: b.readUIntLE(d + 4, 3) + 1, height: b.readUIntLE(d + 7, 3) + 1 };
  }
  return { format: null };
}

function readBmff(b) {
  const brand = b.toString('ascii', 8, 12);
  const format = /avi[fs]/.test(brand) ? 'avif' : 'heif';
  const found = [];
  const walk = (start, end, depth) => {
    let p = start;
    while (p + 8 <= end && depth < 6) {
      let size = b.readUInt32BE(p);
      const type = b.toString('ascii', p + 4, p + 8);
      let head = 8;
      if (size === 1) { if (p + 16 > end) return; size = Number(b.readBigUInt64BE(p + 8)); head = 16; }
      if (size === 0) size = end - p;
      if (size < head || p + size > end) return;
      if (type === 'meta') walk(p + head + 4, p + size, depth + 1);     /* full box */
      else if (type === 'iprp' || type === 'ipco') walk(p + head, p + size, depth + 1);
      else if (type === 'ispe' && size >= head + 12) found.push({ width: b.readUInt32BE(p + head + 4), height: b.readUInt32BE(p + head + 8) });
      p += size;
    }
  };
  walk(0, b.length, 0);
  if (!found.length) return { format: null };
  const best = found.sort((x, y) => y.width * y.height - x.width * x.height)[0];
  return { format, ...best };
}

/* Read a file's dimensions. Reads the first 256 KB, then the whole file only if
   a JPEG's SOF sits behind a large metadata block. */
export async function readImageSizeFromFile(file) {
  const fh = await open(file, 'r');
  try {
    const { size } = await fh.stat();
    const head = Buffer.alloc(Math.min(size, 256 * 1024));
    await fh.read(head, 0, head.length, 0);
    let r = readImageSize(head);
    if (!r.format && head.length < size && head[0] === 0xff && head[1] === 0xd8) r = readImageSize(await readFile(file));
    return r;
  } finally { await fh.close(); }
}

/* ── manifest helpers ────────────────────────────────────────────────────── */

export const defaultManifestPath = (projectRoot) => join(projectRoot, 'dna', 'images.json');

/* project-relative, forward slashes, no leading ./ or / */
export const normalizeImagePath = (p) => String(p || '').replace(/\\/g, '/').replace(/^(\.\/)+/, '').replace(/^\/+/, '');

const isRemote = (s) => /^[a-z][a-z0-9+.-]*:\/\//i.test(s) && !/^file:\/\//i.test(s);
const pageOf = (section) => (String(section).includes('/') ? String(section).split('/')[0] : 'index');
const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');

function parseAspect(a) {
  if (typeof a === 'number' && a > 0) return a;
  if (typeof a === 'string') {
    const m = a.trim().match(/^(\d+(?:\.\d+)?)\s*[:/x×]\s*(\d+(?:\.\d+)?)$/i);
    if (m && +m[2] > 0) return +m[1] / +m[2];
    if (/^\d+(\.\d+)?$/.test(a.trim())) return +a;
  }
  return null;
}

/* The exception list of one image, as a map rule → reason (non-empty reasons only). */
export function exceptionsOf(img) {
  const out = new Map();
  for (const e of (Array.isArray(img?.exceptions) ? img.exceptions : [])) {
    if (e && typeof e.rule === 'string' && typeof e.reason === 'string' && e.reason.trim()) out.set(e.rule, e.reason.trim());
  }
  return out;
}

/* Load and parse the manifest. Returns { manifest, findings } — manifest null on failure. */
export async function loadImagesManifest(projectRoot, manifestPath = defaultManifestPath(projectRoot)) {
  const where = relative(projectRoot, manifestPath).replace(/\\/g, '/') || manifestPath;
  let text;
  try { text = await readFile(manifestPath, 'utf8'); } catch {
    return { manifest: null, findings: [error('image.manifest-missing', 'The image manifest does not exist.', {
      evidence: `no file at ${manifestPath}`, location: where,
      fix: 'Create dna/images.json ({ "version": 1, "images": [...] }) listing every image the pages use.' })] };
  }
  let manifest;
  try { manifest = JSON.parse(text.replace(/^﻿/, '')); } catch (e) {
    return { manifest: null, findings: [error('image.manifest-unparseable', 'The image manifest is not valid JSON.', {
      evidence: e.message, location: where, fix: 'Fix the JSON syntax (a trailing comma or an unquoted key is the usual cause).' })] };
  }
  if (!manifest || typeof manifest !== 'object' || !Array.isArray(manifest.images)) {
    return { manifest: null, findings: [error('image.manifest-unparseable', 'The image manifest has no "images" array.', {
      evidence: `top-level keys: ${manifest && typeof manifest === 'object' ? Object.keys(manifest).join(', ') || '(none)' : typeof manifest}`,
      location: where, fix: 'Use the shape { "version": 1, "images": [ ... ] }.' })] };
  }
  return { manifest, findings: [] };
}

/* Map a project-relative path to its manifest entry (or undefined). */
export function entryForPath(manifest, projectRelativePath) {
  const p = normalizeImagePath(projectRelativePath);
  return (manifest?.images || []).find((img) => normalizeImagePath(img?.path) === p);
}

/* ── validation ──────────────────────────────────────────────────────────── */

/* Full result: { manifest, findings, documented } where `documented` lists the
   warnings an image's `exceptions` answered: { ...warningFinding, reason }. */
export async function checkImagesManifest(projectRoot, manifestPath = defaultManifestPath(projectRoot)) {
  projectRoot = resolve(projectRoot);
  const { manifest, findings } = await loadImagesManifest(projectRoot, manifestPath);
  const documented = [];
  if (!manifest) return { manifest, findings, documented };
  const where = relative(projectRoot, manifestPath).replace(/\\/g, '/') || manifestPath;
  const loc = (img, i) => `${where} images[${i}]${img && img.id ? ` (id "${img.id}")` : ''}`;
  const images = manifest.images;

  /* a warning that an image's exception may answer */
  const warn = (imgs, rule, message, o) => {
    const f = warning(rule, message, o);
    for (const img of [].concat(imgs)) {
      const reason = exceptionsOf(img).get(rule);
      if (reason) { documented.push({ ...f, reason, exceptionOn: img.id }); return; }
    }
    findings.push(f);
  };

  if (manifest.version !== 1) {
    findings.push(warning('image.manifest-version', `Manifest version is ${JSON.stringify(manifest.version)}, this checker reads version 1.`, {
      evidence: `version: ${JSON.stringify(manifest.version)}`, location: where, fix: 'Set "version": 1, or update lib/images.mjs for the new shape.' }));
  }

  const seenIds = new Map(), seenPaths = new Map();
  const err = (rule, message, o) => findings.push(error(rule, message, o));

  for (let i = 0; i < images.length; i++) {
    const img = images[i];
    const at = loc(img, i);
    if (!img || typeof img !== 'object' || Array.isArray(img)) {
      err('image.field-missing', `images[${i}] is not an object.`, { evidence: JSON.stringify(img), location: at, fix: 'Each entry must be an object with the manifest fields.' });
      continue;
    }

    /* required fields */
    for (const k of REQUIRED_FIELDS) {
      const v = img[k];
      if (v === undefined || v === null || (typeof v === 'string' && !v.trim())) {
        err('image.field-missing', `Required field "${k}" is missing.`, { evidence: `keys present: ${Object.keys(img).join(', ')}`, location: at, fix: `Add "${k}" to the entry.` });
      }
    }
    for (const k of ['width', 'height']) {
      if (img[k] != null && !(Number.isInteger(img[k]) && img[k] > 0)) {
        err('image.field-invalid', `"${k}" must be a positive integer.`, { evidence: `${k}: ${JSON.stringify(img[k])}`, location: at, fix: `Declare the file's real ${k} in pixels.` });
      }
    }
    if (img.public != null && typeof img.public !== 'boolean') {
      err('image.field-invalid', '"public" must be true or false.', { evidence: `public: ${JSON.stringify(img.public)}`, location: at, fix: 'Use a boolean; internal material such as contact sheets is false.' });
    }
    if (img.role != null && !ROLES.includes(img.role)) {
      err('image.field-invalid', `Unknown role "${img.role}".`, { evidence: `role: ${JSON.stringify(img.role)}`, location: at, fix: `Use one of: ${ROLES.join(', ')}.` });
    }
    if (img.rights != null && !RIGHTS.includes(img.rights)) {
      err('image.field-invalid', `Unknown rights value "${img.rights}".`, { evidence: `rights: ${JSON.stringify(img.rights)}`, location: at, fix: `Use one of: ${RIGHTS.join(', ')}.` });
    }
    if (img.sections != null && !(Array.isArray(img.sections) && img.sections.every((s) => typeof s === 'string' && s.trim()))) {
      err('image.field-invalid', '"sections" must be an array of "page/section-id" strings.', { evidence: `sections: ${JSON.stringify(img.sections)}`, location: at, fix: 'List each placement as "page/section-id".' });
    }
    if (img.focalPoint != null) {
      const { x, y } = img.focalPoint || {};
      if (!(typeof x === 'number' && typeof y === 'number' && x >= 0 && x <= 1 && y >= 0 && y <= 1)) {
        err('image.field-invalid', 'focalPoint must be { x, y } with both in 0..1.', { evidence: `focalPoint: ${JSON.stringify(img.focalPoint)}`, location: at, fix: 'Give the subject\'s centre as fractions of width and height, e.g. { "x": 0.42, "y": 0.6 }.' });
      }
    }
    if (img.crop != null && (typeof img.crop !== 'object' || !CROP_BEHAVIORS.includes(img.crop.behavior))) {
      err('image.field-invalid', `crop.behavior must be one of ${CROP_BEHAVIORS.join(', ')}.`, { evidence: `crop: ${JSON.stringify(img.crop)}`, location: at, fix: 'Declare how the frame is fitted: { "behavior": "cover", "responsive": "..." }.' });
    }
    if (img.exceptions != null) {
      for (const e of Array.isArray(img.exceptions) ? img.exceptions : [img.exceptions]) {
        if (!e || typeof e.rule !== 'string' || typeof e.reason !== 'string' || !e.reason.trim()) {
          findings.push(warning('image.exception-invalid', 'An exception without a rule and a non-empty reason documents nothing and suppresses nothing.', {
            evidence: JSON.stringify(e), location: at, fix: 'Write { "rule": "image.<rule>", "reason": "why this case is right" }.' }));
        }
      }
    }

    /* duplicates */
    if (img.id) {
      if (seenIds.has(img.id)) err('image.duplicate-id', `Id "${img.id}" is used twice.`, { evidence: `images[${seenIds.get(img.id)}] and images[${i}]`, location: at, fix: 'Give every entry a unique id.' });
      else seenIds.set(img.id, i);
    }
    const p = normalizeImagePath(img.path);
    if (p) {
      if (seenPaths.has(p)) findings.push(warning('image.duplicate-path', `Path "${p}" is described by two entries.`, { evidence: `images[${seenPaths.get(p)}] and images[${i}]`, location: at, fix: 'Merge the entries; list every placement in one entry\'s sections.' }));
      else seenPaths.set(p, i);
    }

    /* the file the page uses */
    let actual = null;
    if (p) {
      const file = resolve(projectRoot, p);
      const rel = relative(projectRoot, file);
      if (rel.startsWith('..') || isAbsolute(rel)) {
        err('image.path-outside', `"path" points outside the project.`, { evidence: `path: ${img.path} → ${file}`, location: at, fix: 'Copy the derivative into the project and point "path" at it; keep the original in "source".' });
      } else {
        let exists = false;
        try { exists = (await stat(file)).isFile(); } catch { /* missing */ }
        if (!exists) {
          err('image.file-missing', `The file at "path" does not exist.`, { evidence: `no file at ${file}`, location: at, fix: 'Fix the path or add the file the page uses.' });
        } else {
          try { actual = await readImageSizeFromFile(file); } catch (e) { actual = { format: null, why: e.message }; }
          if (!actual.format) {
            findings.push(warning('image.dimensions-unverified', 'The file format is not one this checker can read, so its dimensions were not verified.', {
              evidence: `${p}${actual.why ? ` (${actual.why})` : ''}; readable: PNG, JPEG, GIF, WebP, AVIF/HEIF`, location: at,
              fix: 'Check width/height by hand, or export a raster derivative.' }));
            actual = null;
          } else if (Number.isInteger(img.width) && Number.isInteger(img.height) && (img.width !== actual.width || img.height !== actual.height)) {
            err('image.dimensions-mismatch', `Declared ${img.width}×${img.height} but the file is ${actual.width}×${actual.height}.`, {
              evidence: `${actual.format} ${p}: ${actual.width}×${actual.height}${actual.orientation > 4 ? ` (EXIF orientation ${actual.orientation}; stored ${actual.rawWidth}×${actual.rawHeight})` : ''}; manifest: ${img.width}×${img.height}`,
              location: at, fix: `Set "width": ${actual.width}, "height": ${actual.height} — or re-export the file if the manifest is right.` });
          }
        }
      }
    }

    /* declared aspect ratio against declared/actual pixels */
    const w = actual?.width ?? img.width, h = actual?.height ?? img.height;
    if (img.aspectRatio != null && Number.isFinite(w / h) && w > 0 && h > 0) {
      const ar = parseAspect(img.aspectRatio);
      if (ar == null) {
        err('image.field-invalid', '"aspectRatio" is not a number or "w:h".', { evidence: `aspectRatio: ${JSON.stringify(img.aspectRatio)}`, location: at, fix: `Use ${(w / h).toFixed(4)} or "${w}:${h}".` });
      } else if (Math.abs(ar / (w / h) - 1) > 0.01) {
        err('image.aspect-mismatch', `Declared aspect ratio ${JSON.stringify(img.aspectRatio)} does not match ${w}×${h}.`, {
          evidence: `declared ${ar.toFixed(4)}, pixels ${(w / h).toFixed(4)}`, location: at, fix: `Set "aspectRatio": ${(w / h).toFixed(4)}.` });
      }
    }

    /* source */
    if (typeof img.source === 'string' && img.source.trim() && !isRemote(img.source)) {
      const src = img.source.replace(/^file:\/\//i, '');
      const file = isAbsolute(src) ? src : resolve(projectRoot, src);
      let exists = false;
      try { exists = (await stat(file)).isFile(); } catch { /* missing */ }
      if (!exists) err('image.source-missing', 'The declared source file does not exist on disk.', { evidence: `no file at ${file}`, location: at, fix: 'Point "source" at the original, or leave it out if the original is not on this machine.' });
    }

    /* crop */
    if (img.crop?.behavior === 'cover' && img.focalPoint == null) {
      err('image.focal-point-missing', 'A cover crop without a focal point leaves the crop to the default centre.', {
        evidence: 'crop.behavior: "cover", focalPoint: (none)', location: at, fix: 'Add "focalPoint": { "x": ..., "y": ... } and set object-position from it.' });
    }

    /* usage */
    const sections = Array.isArray(img.sections) ? img.sections : [];
    const internal = img.public === false || img.role === 'internal';
    if (img.role === 'internal' && img.public === true) {
      err('image.internal-public', 'Role "internal" is declared public.', { evidence: 'role: "internal", public: true', location: at, fix: 'Set "public": false — internal material never ships.' });
    }
    if (internal && sections.length) {
      err('image.internal-in-section', 'Internal material (public:false) is placed in a public section.', {
        evidence: `sections: ${sections.join(', ')}`, location: at, fix: 'Remove it from the sections and from the page; show a public derivative instead.' });
    }
    /* internal material is the one case where no sections is correct */
    if (!internal && !sections.length) {
      err('image.sections-undeclared', 'The image declares no sections, so its usage is undeclared.', {
        evidence: `sections: ${JSON.stringify(img.sections)}`, location: at, fix: 'List every placement as "page/section-id", or set "public": false if it is internal.' });
    }

    /* judgement */
    if (img.rights === 'unknown') {
      warn(img, 'image.rights-unknown', 'Rights are unknown.', { evidence: 'rights: "unknown"', location: at, fix: 'Confirm ownership or licence with the client before launch.' });
    }
    const min = ROLE_MIN_WIDTH[img.role];
    if (min && Number.isFinite(w) && w < min) {
      warn(img, 'image.small-for-role', `${w}px wide is small for a ${img.role} image (sensible minimum ${min}px).`, {
        evidence: `${w}×${h}${actual ? ' (read from file)' : ' (declared)'}; ${img.role} minimum ${min}px`, location: at,
        fix: `Supply a source at least ${min}px wide, or give the image a smaller role/placement.` });
    }
  }

  /* adjacency per page */
  const order = new Map();                                 /* page → [section ids] */
  const declared = manifest.sectionOrder && typeof manifest.sectionOrder === 'object' ? manifest.sectionOrder : {};
  for (const [page, list] of Object.entries(declared)) if (Array.isArray(list)) order.set(page, list.map(String));
  for (const img of images) for (const s of (Array.isArray(img?.sections) ? img.sections : [])) {
    const page = pageOf(s);
    if (!order.has(page)) order.set(page, []);
    if (!order.get(page).includes(s)) order.get(page).push(s);
  }
  const bySection = new Map();
  for (const img of images) for (const s of (Array.isArray(img?.sections) ? img.sections : [])) {
    if (img.public === false) continue;
    if (!bySection.has(s)) bySection.set(s, []);
    bySection.get(s).push(img);
  }
  for (const [page, list] of order) {
    for (let k = 0; k + 1 < list.length; k++) {
      const a = bySection.get(list[k]) || [], b = bySection.get(list[k + 1]) || [];
      for (const x of a) for (const y of b) {
        if (x === y || !norm(x.subject) || norm(x.subject) !== norm(y.subject)) continue;
        warn([x, y], 'image.subject-adjacent', `The same subject appears in adjacent sections of page "${page}".`, {
          evidence: `"${x.subject}": ${x.id} in ${list[k]}, ${y.id} in ${list[k + 1]}`,
          location: `${where} sections ${list[k]} → ${list[k + 1]}`,
          fix: 'Use a different subject in one of the two sections, or move one placement further away.' });
      }
      /* one image placed in two adjacent sections is the same repeat */
      for (const x of a) if (b.includes(x) && norm(x.subject)) {
        warn(x, 'image.subject-adjacent', `The same image appears in adjacent sections of page "${page}".`, {
          evidence: `"${x.subject}": ${x.id} in ${list[k]} and ${list[k + 1]}`,
          location: `${where} sections ${list[k]} → ${list[k + 1]}`, fix: 'Use a different image in one of the two sections.' });
      }
    }
  }

  /* subject + angle repetition */
  const uses = new Map();
  for (const img of images) {
    if (!img || img.public === false || !norm(img.subject) || !norm(img.angle)) continue;
    const key = `${norm(img.subject)}¦${norm(img.angle)}`;
    if (!uses.has(key)) uses.set(key, { imgs: [], placements: [] });
    const u = uses.get(key);
    u.imgs.push(img);
    for (const s of (Array.isArray(img.sections) ? img.sections : [])) u.placements.push(`${img.id}@${s}`);
  }
  for (const { imgs, placements } of uses.values()) {
    if (placements.length >= 3) {
      warn(imgs, 'image.subject-angle-repeat', `"${imgs[0].subject}" from "${imgs[0].angle}" is used ${placements.length} times.`, {
        evidence: placements.join(', '), location: `${where} ${imgs.map((i) => `id "${i.id}"`).join(', ')}`,
        fix: 'Vary the angle or the subject; three identical views read as a shortage of photography.' });
    }
  }

  /* an exception cannot answer an error */
  for (let i = 0; i < images.length; i++) {
    for (const rule of exceptionsOf(images[i]).keys()) {
      if (IMAGE_ERROR_RULES.includes(rule)) {
        findings.push(warning('image.exception-on-error', `An exception names "${rule}", which is an error rule; errors cannot be excepted.`, {
          evidence: `exceptions: ${JSON.stringify(images[i].exceptions)}`, location: loc(images[i], i), fix: 'Fix the underlying problem and remove the exception.' }));
      }
    }
  }

  return { manifest, findings, documented };
}

/* The validator other tools import. ASYNC — always `await` it.
   Returns findings[] (lib/findings.mjs shape). Warnings answered by a documented
   exception are not in the array; they are on its `documented` property
   (non-enumerable, so JSON output and spreading are unaffected). */
export async function validateImagesManifest(projectRoot, manifestPath = join(projectRoot, 'dna', 'images.json')) {
  const { findings, documented } = await checkImagesManifest(projectRoot, manifestPath);
  Object.defineProperty(findings, 'documented', { value: documented, enumerable: false });
  return findings;
}
