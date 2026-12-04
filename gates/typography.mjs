/* Typography — the objective floors as errors, the type system as a report.
 *
 *   diagnoseTypography(page, { viewport }) -> { ranks, findings }
 *
 * ERRORS (objective readability / document structure; each with evidence,
 * location and fix):
 *   type.functional-min-size  functional text (p, li, a, button, label, input,
 *                             select, textarea, td, th, dd, figcaption) rendered
 *                             below 14px — DNA14 / I7. One finding per size.
 *                             Gate 1's `smallestTypePx` (gates/run.mjs) only
 *                             MEASURES the smallest size over a different tag set
 *                             and enforces nothing unless a commitment names it;
 *                             this is the single enforcing source.
 *   type.line-height          body paragraphs (<= 24px, wrapping to 2+ lines) set
 *                             tighter than 1.2 × their font size. `normal` is not
 *                             flagged: its value depends on the font.
 *   type.h1-count             more than one h1 in the rendered document.
 *
 * WARNINGS (diagnostics for a human review, never failing):
 *   type.h1-missing           no h1 (a page may title itself another way)
 *   type.heading-skip         a heading level jumps by more than one (h2 → h4)
 *   type.line-length          paragraph measure > 90ch or < 30ch, measured from the
 *                             widest rendered line and the font's own average
 *                             character width (DNA15 asks for 60–75)
 *   type.h2-inconsistent      h2 rendered at different sizes at one viewport
 *
 * `ranks` are the distinct rendered size/weight clusters, largest first, with the
 * ratio to the next rank and to body (the cluster carrying the most characters).
 * Reported only: no scale ratio and no H1/body ratio is enforced.
 *
 * Hidden text (display:none, visibility:hidden, aria-hidden, [hidden], visually-
 * hidden 1px clips) is not measured. `data-diagnostic-ok="typography"` on an
 * element or ancestor excludes it from the warnings, never from the errors.
 */
import { error, warning } from '../lib/findings.mjs';

export const MIN_FUNCTIONAL_PX = 14;   /* DNA14 · I7 */
export const MIN_LINE_HEIGHT = 1.2;
export const MEASURE = { max: 90, min: 30 };

const COLLECT = (MIN) => {
  const pathOf = (el) => {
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
  const okFor = (el) => !!el.closest('[data-diagnostic-ok~="typography"]');
  const hidden = (el) => {
    if (el.closest('[aria-hidden="true"],[hidden],template')) return true;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return true;
    if (el.checkVisibility && !el.checkVisibility()) return true;
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) return true;           /* sr-only */
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const c = getComputedStyle(e);
      if (/rect\(0(px)?,? 0(px)?,? 0(px)?,? 0(px)?\)/.test(c.clip) || c.clipPath === 'inset(50%)') return true;
    }
    return false;
  };
  const ownText = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').replace(/\s+/g, ' ').trim();
  const sample = (el) => (el.textContent || el.value || el.placeholder || '').replace(/\s+/g, ' ').trim().slice(0, 40);

  /* ── functional text below the floor ── */
  const FUNC = 'p,li,a,button,label,input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]),select,textarea,td,th,dd,figcaption';
  const small = [];
  for (const el of document.querySelectorAll(FUNC)) {
    if (hidden(el)) continue;
    const isField = /^(input|select|textarea)$/i.test(el.tagName);
    const text = isField ? (el.value || el.placeholder || (el.tagName === 'SELECT' ? sample(el) : '')) : (el.textContent || '').trim();
    if (!text) continue;
    /* the element's own size governs only text it sets itself: an <a> whose words
       are all inside a larger <span> is measured at the span */
    if (!isField && !ownText(el) && el.children.length) {
      const desc = [...el.querySelectorAll('*')].filter((d) => ownText(d) && !hidden(d));
      if (desc.length && desc.every((d) => !d.matches(FUNC))) {
        const fs = Math.min(...desc.map((d) => parseFloat(getComputedStyle(d).fontSize)));
        if (fs < MIN) small.push({ px: fs, tag: el.tagName.toLowerCase(), sel: pathOf(el), text: sample(el) });
        continue;
      }
      if (desc.length) continue;
    }
    const fs = parseFloat(getComputedStyle(el).fontSize);
    if (fs < MIN) small.push({ px: fs, tag: el.tagName.toLowerCase(), sel: pathOf(el), text: sample(el) });
  }

  /* ── paragraphs: line height and measure ── */
  const canvas = document.createElement('canvas').getContext('2d');
  const paras = [];
  for (const p of document.querySelectorAll('p')) {
    if (hidden(p)) continue;
    const text = (p.textContent || '').replace(/\s+/g, ' ').trim();
    if (text.length < 40) continue;
    const cs = getComputedStyle(p);
    const fs = parseFloat(cs.fontSize);
    const range = document.createRange(); range.selectNodeContents(p);
    const lines = new Map();
    for (const r of range.getClientRects()) {
      if (r.width < 1) continue;
      const k = Math.round(r.top);
      const prev = lines.get(k);
      lines.set(k, prev ? { l: Math.min(prev.l, r.left), r: Math.max(prev.r, r.right) } : { l: r.left, r: r.right });
    }
    /* rects on one baseline within a few px are one line */
    const tops = [...lines.keys()].sort((a, b) => a - b);
    const merged = [];
    for (const t of tops) {
      const last = merged[merged.length - 1];
      if (last && t - last.t < fs * 0.6) { last.l = Math.min(last.l, lines.get(t).l); last.r = Math.max(last.r, lines.get(t).r); }
      else merged.push({ t, ...lines.get(t) });
    }
    const widest = Math.max(0, ...merged.map((x) => x.r - x.l));
    canvas.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const avg = canvas.measureText(text).width / text.length || fs * 0.5;
    const lh = cs.lineHeight === 'normal' ? null : parseFloat(cs.lineHeight);
    paras.push({
      sel: pathOf(p), text: text.slice(0, 40), chars: text.length, fs, lh, lines: merged.length,
      ch: +(widest / avg).toFixed(1), widest: Math.round(widest), ok: okFor(p),
    });
  }

  /* ── headings ── */
  const heads = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"][aria-level]')]
    .filter((h) => !h.closest('[aria-hidden="true"],[hidden],template') && getComputedStyle(h).display !== 'none' && getComputedStyle(h).visibility !== 'hidden')
    .map((h) => {
      const level = /^h[1-6]$/i.test(h.tagName) ? +h.tagName[1] : +h.getAttribute('aria-level');
      const sec = h.closest('section,article,header,footer,[data-section],main > *');
      return { level, sel: pathOf(h), text: sample(h), px: parseFloat(getComputedStyle(h).fontSize), section: sec ? pathOf(sec) : '', ok: okFor(h) };
    });

  /* ── ranks: every visible run of text, by size and weight ── */
  const runs = new Map();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n.textContent.replace(/\s+/g, ' ').trim();
    if (!t) continue;
    const el = n.parentElement;
    if (!el || /^(script|style|noscript|template|option)$/i.test(el.tagName) || hidden(el)) continue;
    const cs = getComputedStyle(el);
    const px = Math.round(parseFloat(cs.fontSize) * 2) / 2, w = +cs.fontWeight || 400;
    const k = `${px}|${w}`;
    const r = runs.get(k) || { px, weight: w, chars: 0, count: 0, sample: t.slice(0, 32), family: cs.fontFamily.split(',')[0].replace(/["']/g, '').trim() };
    r.chars += t.length; r.count++;
    runs.set(k, r);
  }
  return { small, paras, heads, runs: [...runs.values()] };
};

export async function diagnoseTypography(page, { viewport } = {}) {
  const label = viewport?.label || (viewport?.w ? `w${viewport.w}` : 'viewport');
  const m = await page.evaluate(COLLECT, MIN_FUNCTIONAL_PX);
  const at = (s) => `${label} · ${s}`;
  const findings = [];

  /* functional size floor — one error per rendered size */
  const bySize = new Map();
  for (const s of m.small) { const k = s.px; if (!bySize.has(k)) bySize.set(k, []); bySize.get(k).push(s); }
  for (const [px, list] of [...bySize].sort((a, b) => a[0] - b[0])) {
    const tags = [...new Set(list.map((s) => s.tag))].join(', ');
    findings.push(error('type.functional-min-size',
      `${list.length} functional text element(s) (${tags}) render at ${px}px, below the ${MIN_FUNCTIONAL_PX}px floor.`, {
        evidence: list.slice(0, 6).map((s) => `${s.sel} "${s.text}"`).join(' · ') + (list.length > 6 ? ` · +${list.length - 6} more` : ''),
        location: at(list[0].sel),
        fix: `Set these to at least ${MIN_FUNCTIONAL_PX}px (DNA14 / I7); a label that must read smaller is not functional text and belongs in a non-functional element.`,
      }));
  }

  /* body paragraph line-height */
  for (const p of m.paras) {
    if (p.lh == null || p.fs > 24 || p.lines < 2) continue;
    const ratio = p.lh / p.fs;
    if (ratio < MIN_LINE_HEIGHT - 0.005) {
      findings.push(error('type.line-height',
        `Body paragraph set at line-height ${ratio.toFixed(2)}× its ${p.fs}px size (below ${MIN_LINE_HEIGHT}×).`, {
          evidence: `font-size ${p.fs}px, line-height ${p.lh}px, ${p.lines} lines, "${p.text}"`,
          location: at(p.sel),
          fix: `Raise line-height to at least ${MIN_LINE_HEIGHT} (body copy usually reads best at 1.4–1.6).`,
        }));
    }
  }

  /* h1 */
  const h1 = m.heads.filter((h) => h.level === 1);
  if (h1.length > 1) {
    findings.push(error('type.h1-count', `${h1.length} h1 elements are rendered; a document has one.`, {
      evidence: h1.map((h) => `${h.sel} "${h.text}" ${h.px}px`).join(' · '),
      location: at(h1[1].sel),
      fix: 'Keep one h1 for the page title and demote the others to h2 (style is independent of level).',
    }));
  } else if (h1.length === 0) {
    findings.push(warning('type.h1-missing', 'No h1 is rendered.', {
      evidence: `headings: ${m.heads.slice(0, 6).map((h) => `h${h.level} "${h.text}"`).join(' · ') || 'none'}`,
      location: at('document'),
      fix: 'Give the page one h1 (it may be visually styled as anything, or visually hidden).',
    }));
  }

  /* skipped levels */
  for (let i = 1; i < m.heads.length; i++) {
    const prev = m.heads[i - 1], h = m.heads[i];
    if (h.level > prev.level + 1 && !h.ok) {
      findings.push(warning('type.heading-skip', `Heading level jumps from h${prev.level} to h${h.level}.`, {
        evidence: `h${prev.level} "${prev.text}" → h${h.level} "${h.text}"`,
        location: at(h.sel),
        fix: `Use h${prev.level + 1} here, or restore the missing level; set the look with CSS, not the level.`,
      }));
    }
  }

  /* measure */
  for (const p of m.paras) {
    if (p.ok || p.lines < 2) continue;
    if (p.ch > MEASURE.max || (p.ch < MEASURE.min && p.chars >= 120 && p.lines >= 3)) {
      findings.push(warning('type.line-length',
        `Paragraph measure is about ${Math.round(p.ch)} characters per line (${p.ch > MEASURE.max ? `over ${MEASURE.max}` : `under ${MEASURE.min}`}).`, {
          evidence: `widest line ${p.widest}px at ${p.fs}px type ≈ ${p.ch}ch, ${p.lines} lines, "${p.text}" · DNA15 asks for 60–75`,
          location: at(p.sel),
          fix: p.ch > MEASURE.max ? 'Constrain the text column (e.g. max-width: 65ch).' : 'Widen the column or lower the size so lines are not broken every few words.',
        }));
    }
  }

  /* h2 consistency */
  const h2 = m.heads.filter((h) => h.level === 2 && !h.ok);
  const sizes = new Map();
  for (const h of h2) {
    const k = [...sizes.keys()].find((s) => Math.abs(s - h.px) <= 1) ?? h.px;
    if (!sizes.has(k)) sizes.set(k, []);
    sizes.get(k).push(h);
  }
  if (sizes.size > 1) {
    const groups = [...sizes].sort((a, b) => b[1].length - a[1].length);
    findings.push(warning('type.h2-inconsistent', `h2 renders at ${sizes.size} different sizes at this viewport.`, {
      evidence: groups.map(([px, list]) => `${px}px ×${list.length} (${list.slice(0, 3).map((h) => `"${h.text}"`).join(', ')})`).join(' · '),
      location: at(groups[groups.length - 1][1][0].sel),
      fix: 'For design review: if the difference is deliberate (a display h2 in one chapter), mark it data-diagnostic-ok="typography"; otherwise use one h2 style.',
    }));
  }

  /* ranks — cluster sizes within 4%, weights kept apart */
  const runs = [...m.runs].sort((a, b) => b.px - a.px || b.weight - a.weight);
  const ranks = [];
  for (const r of runs) {
    const hit = ranks.find((k) => k.weight === r.weight && Math.abs(k.px - r.px) / k.px <= 0.04);
    if (hit) { hit.chars += r.chars; hit.count += r.count; hit.sizes.push(r.px); }
    else ranks.push({ px: r.px, weight: r.weight, family: r.family, chars: r.chars, count: r.count, sample: r.sample, sizes: [r.px] });
  }
  const totalChars = ranks.reduce((s, k) => s + k.chars, 0) || 1;
  const body = [...ranks].sort((a, b) => b.chars - a.chars)[0];
  ranks.forEach((k, i) => {
    k.share = +(k.chars / totalChars).toFixed(3);
    k.ratioToNext = ranks[i + 1] ? +(k.px / ranks[i + 1].px).toFixed(2) : null;
    k.ratioToBody = body ? +(k.px / body.px).toFixed(2) : null;
    k.isBody = k === body;
  });

  return { viewport: label, ranks, findings, measured: { paragraphs: m.paras.length, headings: m.heads.length, h1: h1.length } };
}
