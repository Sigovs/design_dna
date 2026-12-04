/* Section signatures — what each top-level section IS, measured from the render.
 *
 *   diagnoseSections(page, { viewport }) -> { signatures, pairs, findings }
 *
 * A DIAGNOSTIC, NOT A GATE. Two neighbours with the same layout, the same tone and
 * the same scale are evidence for a design review ("these two read alike"), never
 * a defect: repetition can be the rhythm the page was built on. So everything here
 * is a warning, worded neutrally, with the matching features listed. Nothing in
 * this file can produce an error.
 *
 * Per section it records, from rendered geometry and computed style (no class
 * names are read):
 *   layout      column count and slot formula — the x-projection of the section's
 *               content blocks, merged where they overlap (text over a photo is one
 *               column; text beside a photo is two)
 *   align       dominant text alignment, weighted by characters
 *   textExtent  [left, right] of the text blocks, as fractions of the viewport
 *   image       share of the section's area covered by media, and where it sits
 *               (left / right / center / full / none)
 *   tone        luminance of the rendered background: a screenshot crop of the
 *               section in view (median lightness), falling back to the computed
 *               background colour of the section or its nearest painted ancestor
 *   headingPx   the largest heading size (h1–h6, [role=heading]); largestTextPx too
 *   heightVh    height in viewport heights
 *   container   full-bleed (media or a painted box spans the viewport) or contained
 *               (with the content width share)
 *
 * SUPPRESSION. `data-diagnostic-ok="sections"` (a space-separated token list, so
 * `"sections motion"` works too) on a section records that its likeness to a
 * neighbour is intended. Pair warnings involving it and its share of a tone run
 * are dropped; it stays in the report with `suppressed: true`.
 *
 * Sections are, in priority order: `[data-section]` / `[data-gate-section]` when
 * the page declares them; otherwise the children of <main> (single wrappers are
 * unwrapped) plus any static <header>/<section>/<footer> directly in <body>.
 * Fixed and sticky chrome is never a section.
 */
import { warning } from '../lib/findings.mjs';

/* thresholds — reported with every finding so a reader can argue with them */
export const SIMILAR_AT = 0.8;   /* weighted feature agreement for a "similar composition" note */
export const TONE_RUN = 4;       /* consecutive sections in one lightness bucket */

const COLLECT = () => {
  const vw = innerWidth, vh = innerHeight;
  const R = (e) => e.getBoundingClientRect();
  const sy = scrollY;
  const pathOf = (el) => {
    if (!el || el.nodeType !== 1) return '';
    if (el.id) return `#${CSS.escape(el.id)}`;
    const parts = [];
    for (let e = el; e && e.nodeType === 1 && e !== document.documentElement; e = e.parentElement) {
      if (e.id) { parts.unshift(`#${CSS.escape(e.id)}`); break; }
      let s = e.tagName.toLowerCase();
      const cls = typeof e.className === 'string' && e.className.trim() ? e.className.trim().split(/\s+/)[0] : '';
      if (cls) s += `.${CSS.escape(cls)}`;
      const p = e.parentElement;
      if (p && e !== document.body) {
        const same = [...p.children].filter((c) => c.tagName === e.tagName);
        if (same.length > 1) s += `:nth-of-type(${same.indexOf(e) + 1})`;
      }
      parts.unshift(s);
      if (e === document.body) break;
    }
    return parts.join(' > ');
  };
  const shown = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    const r = R(el);
    return r.width > 0 && r.height > 0;
  };
  const chrome = (el) => { const p = getComputedStyle(el).position; return p === 'fixed' || p === 'sticky'; };
  const SKIP = /^(script|style|link|meta|noscript|template|svg|dialog)$/i;

  /* ── which elements are the sections ── */
  let list = [...document.querySelectorAll('[data-section],[data-gate-section]')];
  list = list.filter((e) => !list.some((o) => o !== e && o.contains(e)));
  let declared = list.length > 0;
  if (!declared) {
    const unwrap = (box) => {
      let kids = [...box.children].filter((c) => !SKIP.test(c.tagName) && shown(c) && !chrome(c) && R(c).height >= 40);
      /* one wrapper holding nearly everything: descend into it */
      while (kids.length === 1 && kids[0].children.length >= 2) {
        const only = kids[0];
        const next = [...only.children].filter((c) => !SKIP.test(c.tagName) && shown(c) && !chrome(c) && R(c).height >= 40);
        if (next.length < 2) break;
        kids = next;
      }
      return kids;
    };
    const main = document.querySelector('main');
    const out = [];
    for (const c of document.body.children) {
      if (SKIP.test(c.tagName) || !shown(c) || chrome(c)) continue;
      if (c === main || (main && c.contains(main))) {
        out.push(...unwrap(main));
      } else if (!main && R(c).height >= 40) {
        out.push(c);
      } else if (/^(header|footer|section|article|aside)$/i.test(c.tagName) && R(c).height >= 40) {
        out.push(c);
      }
    }
    if (!main && out.length === 1) list = unwrap(out[0]);
    else list = out;
  }
  list.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));

  /* ── per-section measurements ── */
  const MEDIA = 'img,video,canvas,picture,iframe,object,embed';
  const bgImage = (el) => { const b = getComputedStyle(el).backgroundImage; return b && b !== 'none' && /url\(/.test(b); };
  const ownText = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').replace(/\s+/g, ' ').trim();
  const paintedBg = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      const m = cs.backgroundColor.match(/rgba?\(([^)]+)\)/);
      if (m) {
        const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
        if (a > 0.5) return { r, g, b, from: e === el ? 'self' : pathOf(e) };
      }
    }
    return { r: 255, g: 255, b: 255, from: 'canvas default' };
  };

  return {
    vw, vh, declared,
    sections: list.map((s, index) => {
      const sr = R(s);
      const top = sr.top + sy;
      const area = Math.max(1, sr.width * sr.height);
      const all = [...s.querySelectorAll('*')].filter((e) => !SKIP.test(e.tagName) || e.tagName.toLowerCase() === 'svg');
      const media = [];
      const texts = [];
      for (const e of all) {
        if (e.closest('[aria-hidden="true"]') && !e.matches(MEDIA)) continue;
        const r = R(e);
        if (r.width < 2 || r.height < 2) continue;
        const cs = getComputedStyle(e);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        if (e.matches(MEDIA) || (e.tagName.toLowerCase() === 'svg' && r.width * r.height > area * 0.04) || bgImage(e)) {
          media.push(r);
          continue;
        }
        const t = ownText(e);
        if (t.length >= 2) texts.push({ e, r, t, cs });
      }
      if (bgImage(s)) media.push(sr);

      /* media share and position, by sampling a grid over the section */
      const N = 24;
      let hit = 0, cx = 0;
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const x = sr.left + (i + 0.5) * sr.width / N, y = sr.top + (j + 0.5) * sr.height / N;
        if (media.some((m) => x >= m.left && x <= m.right && y >= m.top && y <= m.bottom)) { hit++; cx += x; }
      }
      const imageShare = hit / (N * N);
      const imageCx = hit ? (cx / hit) / vw : null;
      const imagePosition = imageShare < 0.03 ? 'none' : imageShare >= 0.85 ? 'full'
        : imageCx < 0.4 ? 'left' : imageCx > 0.6 ? 'right' : 'center';

      /* text extent and alignment */
      let chars = 0; const alignW = {};
      let tl = Infinity, tr = -Infinity, headingPx = 0, largestTextPx = 0;
      for (const { e, r, t, cs } of texts) {
        tl = Math.min(tl, r.left); tr = Math.max(tr, r.right);
        let a = cs.textAlign;
        if (a === 'start' || a === 'left' || a === 'justify') a = 'left';
        else if (a === 'end' || a === 'right') a = 'right';
        alignW[a] = (alignW[a] || 0) + t.length; chars += t.length;
        const fs = parseFloat(cs.fontSize) || 0;
        largestTextPx = Math.max(largestTextPx, fs);
        const h = e.closest('h1,h2,h3,h4,h5,h6,[role="heading"]');
        if (h && s.contains(h)) headingPx = Math.max(headingPx, parseFloat(getComputedStyle(h).fontSize) || 0);
      }
      const align = chars ? Object.entries(alignW).sort((a, b) => b[1] - a[1])[0][0] : 'none';
      const textExtent = chars ? [+(Math.max(0, tl) / vw).toFixed(3), +(Math.min(vw, tr) / vw).toFixed(3)] : null;

      /* columns: x-projection of content blocks, overlaps merged */
      const blocks = [
        ...media.filter((m) => m.width * m.height >= area * 0.02).map((m) => ({ l: m.left, r: m.right, kind: 'media', a: m.width * m.height })),
        ...texts.map(({ r }) => ({ l: r.left, r: r.right, kind: 'text', a: r.width * r.height })),
      ].filter((b) => b.r > 0 && b.l < vw).sort((a, b) => a.l - b.l);
      const bands = [];
      for (const b of blocks) {
        const last = bands[bands.length - 1];
        if (last && b.l <= last.r + 8) { last.r = Math.max(last.r, b.r); last[b.kind] += b.a; }
        else bands.push({ l: b.l, r: b.r, media: b.kind === 'media' ? b.a : 0, text: b.kind === 'text' ? b.a : 0 });
      }
      const columns = bands.length;
      const span = bands.length ? bands[bands.length - 1].r - bands[0].l : 0;
      const formula = bands.map((b) => {
        const k = b.media && b.text ? (b.media > b.text * 3 ? 'media' : 'mixed') : b.media ? 'media' : 'text';
        return `${k}:${span ? ((b.r - b.l) / span).toFixed(1) : '1.0'}`;
      }).join('|') || 'empty';

      /* container treatment */
      const bleedMedia = media.some((m) => m.width >= vw * 0.95);
      const ownBg = getComputedStyle(s).backgroundColor;
      const paintedSelf = !/rgba\(0, 0, 0, 0\)|transparent/.test(ownBg) || bgImage(s);
      const container = (bleedMedia || (paintedSelf && sr.width >= vw * 0.95)) ? 'full-bleed' : 'contained';
      const contentWidth = bands.length ? +((Math.min(vw, bands[bands.length - 1].r) - Math.max(0, bands[0].l)) / vw).toFixed(3) : 0;

      const bg = paintedBg(s);
      return {
        index, selector: pathOf(s), tag: s.tagName.toLowerCase(),
        ok: (s.getAttribute('data-diagnostic-ok') || '').split(/\s+/).includes('sections'),
        top: Math.round(top), height: Math.round(sr.height), heightVh: +(sr.height / vh).toFixed(2),
        columns, formula, align, textExtent,
        imageShare: +imageShare.toFixed(3), imagePosition,
        headingPx: Math.round(headingPx * 10) / 10, largestTextPx: Math.round(largestTextPx * 10) / 10,
        container, contentWidth, cssBackground: bg,
      };
    }),
  };
};

/* median lightness of a PNG, decoded by the page's own canvas (no image library
   in the repo). Returns null when the page refuses data: images (CSP). */
const LIGHTNESS = async (b64) => {
  try {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const w = 64, h = Math.max(1, Math.round(64 * img.height / img.width));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data;
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const L = [];
    for (let i = 0; i < d.length; i += 4) {
      const Y = 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
      L.push(Y <= 216 / 24389 ? Y * 24389 / 27 : 116 * Math.cbrt(Y) - 16);
    }
    L.sort((a, b) => a - b);
    return L[Math.floor(L.length / 2)];
  } catch { return null; }
};

const lstarOf = ({ r, g, b }) => {
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const Y = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return Y <= 216 / 24389 ? Y * 24389 / 27 : 116 * Math.cbrt(Y) - 16;
};
/* CIE L* buckets — finer at the dark end, where dark-first pages make their steps */
export function toneBucket(L) {
  return L < 8 ? 'black' : L < 20 ? 'night' : L < 35 ? 'dark' : L < 60 ? 'mid' : L < 85 ? 'light' : 'white';
}
const imageBucket = (s) => (s < 0.03 ? 'none' : s < 0.3 ? 'accent' : s < 0.7 ? 'half' : 'dominant');
const near = (a, b, tol) => a != null && b != null && Math.abs(a - b) <= tol;
const rel = (a, b, tol) => a > 0 && b > 0 ? Math.abs(a - b) / Math.max(a, b) <= tol : a === b;

/* feature weights for the pair score; layout and tone say most about "reads alike" */
const FEATURES = [
  ['layout', 0.2, (a, b) => a.columns === b.columns && a.formula === b.formula],
  ['align', 0.1, (a, b) => a.align === b.align],
  ['textExtent', 0.1, (a, b) => (!a.textExtent && !b.textExtent) || (a.textExtent && b.textExtent && near(a.textExtent[0], b.textExtent[0], 0.05) && near(a.textExtent[1], b.textExtent[1], 0.05))],
  ['image', 0.15, (a, b) => imageBucket(a.imageShare) === imageBucket(b.imageShare) && a.imagePosition === b.imagePosition],
  ['tone', 0.15, (a, b) => a.tone === b.tone],
  ['headingSize', 0.1, (a, b) => rel(a.headingPx, b.headingPx, 0.1)],
  ['height', 0.1, (a, b) => rel(a.heightVh, b.heightVh, 0.15)],
  ['container', 0.1, (a, b) => a.container === b.container],
];

export async function diagnoseSections(page, { viewport } = {}) {
  const label = viewport?.label || (viewport?.w ? `w${viewport.w}` : 'viewport');
  const m = await page.evaluate(COLLECT);
  const startY = await page.evaluate(() => scrollY);

  /* tone from the render: bring each section into view and read a crop of it */
  const signatures = [];
  for (const s of m.sections) {
    let L = null, toneSource = 'computed background';
    try {
      const y = Math.max(0, s.top);
      await page.evaluate((yy) => scrollTo({ top: yy, behavior: 'instant' }), y);
      await page.waitForTimeout(60);
      const box = await page.evaluate((sel) => {
        const e = document.querySelector(sel); if (!e) return null;
        const r = e.getBoundingClientRect();
        const top = Math.max(0, r.top), bottom = Math.min(innerHeight, r.bottom);
        const left = Math.max(0, r.left), right = Math.min(innerWidth, r.right);
        return bottom - top >= 8 && right - left >= 8 ? { x: left, y: top, width: right - left, height: bottom - top } : null;
      }, s.selector);
      if (box) {
        const buf = await page.screenshot({ clip: box, animations: 'allow', timeout: 5000 });
        L = await page.evaluate(LIGHTNESS, buf.toString('base64'));
        if (L != null) toneSource = 'rendered crop (median L*)';
      }
    } catch { /* fall back to the computed background */ }
    if (L == null) L = lstarOf(s.cssBackground);
    signatures.push({ ...s, lightness: +L.toFixed(1), tone: toneBucket(L), toneSource });
  }
  await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), startY).catch(() => {});

  const where = (s) => `${label} · section ${s.index + 1}/${signatures.length} (${s.selector})`;
  const findings = [];
  const pairs = [];
  for (let i = 0; i + 1 < signatures.length; i++) {
    const a = signatures[i], b = signatures[i + 1];
    const matches = {}; let score = 0;
    for (const [k, w, eq] of FEATURES) { const hit = !!eq(a, b); matches[k] = hit; if (hit) score += w; }
    score = +score.toFixed(2);
    const suppressed = a.ok || b.ok;
    pairs.push({ a: a.index, b: b.index, score, matches, suppressed });
    if (score >= SIMILAR_AT && !suppressed) {
      const same = Object.keys(matches).filter((k) => matches[k]);
      findings.push(warning('sections.similar-neighbours',
        `Sections ${a.index + 1} and ${b.index + 1} have a similar composition (${Math.round(score * 100)}% of weighted features match).`, {
          evidence: `matching: ${same.join(', ')}; differing: ${Object.keys(matches).filter((k) => !matches[k]).join(', ') || 'none'}`
            + ` · layout ${a.formula} / ${b.formula} · tone ${a.tone} (L*${a.lightness}) / ${b.tone} (L*${b.lightness})`
            + ` · image ${a.imagePosition} ${Math.round(a.imageShare * 100)}% / ${b.imagePosition} ${Math.round(b.imageShare * 100)}%`
            + ` · heading ${a.headingPx}px / ${b.headingPx}px · height ${a.heightVh} / ${b.heightVh} vh · threshold ${SIMILAR_AT}`,
          location: `${where(a)} → ${where(b)}`,
          fix: 'For design review: if the likeness is the intended rhythm, mark one section data-diagnostic-ok="sections"; otherwise vary one of the matching features (layout, tone step, image placement, scale).',
        }));
    }
  }

  /* runs of one lightness bucket (marked sections keep the run going but do not count) */
  let start = 0;
  for (let i = 1; i <= signatures.length; i++) {
    if (i < signatures.length && signatures[i].tone === signatures[start].tone) continue;
    const run = signatures.slice(start, i);
    const counted = run.filter((s) => !s.ok).length;
    if (counted >= TONE_RUN) {
      findings.push(warning('sections.tone-run',
        `${run.length} consecutive sections share one background tone (${run[0].tone}).`, {
          evidence: `L* ${run.map((s) => s.lightness).join(', ')} · sections ${run[0].index + 1}–${run[run.length - 1].index + 1} · threshold ${TONE_RUN}`,
          location: `${where(run[0])} … ${where(run[run.length - 1])}`,
          fix: 'For design review: if one ground is the concept, mark a section data-diagnostic-ok="sections"; otherwise consider a tone step, image field or change of ground inside the run.',
        }));
    }
    start = i;
  }

  return { viewport: label, declared: m.declared, signatures, pairs, findings };
}
