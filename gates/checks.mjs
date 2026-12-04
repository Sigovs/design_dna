/* Objective checks — the defects that need no taste to call.
 *
 * Part of Gate 1 and binding: an image that does not load, a same-origin file
 * that answers 4xx/5xx, a link to a page that is not there, an #anchor with no
 * target, an id used twice. None of these is a matter of opinion, so each one is
 * an `error` (lib/findings.mjs) and fails the run. The one judgement call — a
 * <form> with no reachable submit control — is a `warning`, because a form that
 * submits from script on Enter is legitimate.
 *
 *   recordRequests(page)                 attach BEFORE page.goto; keeps every
 *                                        response and failure for objectiveChecks
 *   objectiveChecks(page, { viewport, projectRoot, pageUrl }) -> findings[]
 *
 * Without a recorder the request check falls back to the Resource Timing buffer
 * (responseStatus), which sees statuses but not network-level failures and is
 * capped at the buffer size.
 */
import { existsSync, statSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { error, warning } from '../lib/findings.mjs';

/* resource types whose failure breaks what the visitor sees */
export const TRACKED_TYPES = new Set(['document', 'script', 'stylesheet', 'image', 'font', 'media']);
const ABORTED = /ERR_ABORTED/;

const recorders = new WeakMap();

export function recordRequests(page) {
  const events = [];
  page.on('response', (r) => {
    if (r.status() >= 400) events.push({ url: r.url(), type: r.request().resourceType(), status: r.status(), failure: null });
  });
  page.on('requestfailed', (r) => {
    events.push({ url: r.url(), type: r.resourceType(), status: null, failure: r.failure()?.errorText || 'failed' });
  });
  recorders.set(page, events);
  return events;
}

/* the network events objectiveChecks reports — run.mjs keeps every OTHER event in
   its console-error bucket, so nothing is reported twice and nothing is dropped */
export function isTracked(ev, origin) {
  let o;
  try { o = new URL(ev.url).origin; } catch { return false; }
  if (o !== origin || !TRACKED_TYPES.has(ev.type)) return false;
  return !(ev.failure && ABORTED.test(ev.failure));
}

const rel = (u, origin) => (u.startsWith(origin) ? u.slice(origin.length) || '/' : u);

/* a same-origin link target on disk: the file itself, or a directory's index.html
   (the gate server answers 404 for directories, a real host does not) */
function existsOnDisk(projectRoot, pathname) {
  let p;
  try { p = decodeURIComponent(pathname); } catch { p = pathname; }
  const file = join(projectRoot, normalize(p).replace(/^(\.\.[/\\])+/, ''));
  if (!existsSync(file)) return false;
  return statSync(file).isDirectory() ? existsSync(join(file, 'index.html')) : true;
}

/* HEAD through the local server, GET if HEAD is refused; one answer per URL per run */
const linkCache = new Map();
async function linkStatus(url, projectRoot) {
  if (linkCache.has(url)) return linkCache.get(url);
  let status = 0;
  try {
    let r = await fetch(url, { method: 'HEAD' });
    if (r.status === 405 || r.status === 501) r = await fetch(url);
    status = r.status;
  } catch { status = 0; }
  if (status >= 400 || status === 0) {
    if (existsOnDisk(projectRoot, new URL(url).pathname)) status = 200;
  }
  linkCache.set(url, status);
  return status;
}

/* ── what the rendered page says about itself ────────────────────────────── */
const SCAN = async () => {
  const sel = (el) => {
    if (el.id) return `${el.tagName.toLowerCase()}#${el.id}`;
    const parts = [];
    for (let e = el; e && e.nodeType === 1 && e !== document.documentElement && parts.length < 4; e = e.parentElement) {
      let s = e.tagName.toLowerCase();
      if (e.id) { parts.unshift(`${s}#${e.id}`); break; }
      const cls = typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/)[0] : '';
      const sib = e.parentElement ? [...e.parentElement.children].filter((c) => c.tagName === e.tagName) : [];
      s += cls + (sib.length > 1 ? `:nth-of-type(${sib.indexOf(e) + 1})` : '');
      parts.unshift(s);
    }
    return parts.join(' > ');
  };
  const text = (el) => (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);

  /* images: complete with no pixels, and refusing to decode */
  /* decode() on a lazy image that was never scrolled to may never settle, so it
     is raced against a timeout; an image still pending is unknown, not broken */
  const decoded = (img) => Promise.race([
    img.decode().then(() => 'ok', () => 'fail'),
    new Promise((r) => setTimeout(() => r('pending'), 3000)),
  ]);
  const images = [];
  for (const img of document.images) {
    const src = img.currentSrc || img.getAttribute('src') || '';
    if (!src) continue;
    if (img.complete && img.naturalWidth > 0) continue;
    const state = await decoded(img);
    if (state === 'fail' || (state === 'ok' && img.complete && img.naturalWidth === 0 && !/\.svg(\?|#|$)/i.test(src))) {
      images.push({ src, selector: sel(img), alt: img.getAttribute('alt') });
    }
  }

  /* links: same-origin hrefs, and in-page anchors */
  const here = location.href.split('#')[0];
  const links = [], anchors = [];
  for (const a of document.querySelectorAll('a[href], area[href]')) {
    const raw = a.getAttribute('href').trim();
    if (!raw || /^(mailto|tel|sms|javascript|data|blob):/i.test(raw)) continue;
    let u;
    try { u = new URL(raw, location.href); } catch { continue; }
    if (u.origin !== location.origin) continue;
    const base = u.href.split('#')[0];
    if (base === here || raw.startsWith('#')) {
      let frag = u.hash.slice(1);
      try { frag = decodeURIComponent(frag); } catch { /* keep raw */ }
      /* '#' and '#top' are defined by HTML; '#/…' and '#!…' are client routes */
      if (!frag || frag.toLowerCase() === 'top' || /^[/!]/.test(frag)) continue;
      const found = document.getElementById(frag) || document.getElementsByName(frag)[0];
      if (!found) anchors.push({ href: raw, frag, selector: sel(a), text: text(a) });
    } else {
      links.push({ href: raw, url: base, selector: sel(a), text: text(a) });
    }
  }

  /* duplicate ids */
  const ids = new Map();
  for (const el of document.querySelectorAll('[id]')) {
    const id = el.id;
    if (!id) continue;
    if (!ids.has(id)) ids.set(id, []);
    const cls = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/)[0] : '';
    ids.get(id).push(`${el.tagName.toLowerCase()}${cls}${el.parentElement && el.parentElement !== document.body ? ` in ${sel(el.parentElement)}` : ''}`);
  }
  const dupes = [...ids].filter(([, els]) => els.length > 1).map(([id, els]) => ({ id, count: els.length, els: els.slice(0, 4) }));

  /* forms whose submit has no reachable control */
  const forms = [];
  for (const f of document.forms) {
    const inside = [...f.querySelectorAll('button, input[type="submit" i], input[type="image" i]')]
      .filter((b) => b.form === f && (b.tagName === 'INPUT' || !b.hasAttribute('type') || b.getAttribute('type').toLowerCase() === 'submit'));
    const outside = f.id ? [...document.querySelectorAll(`button[form="${CSS.escape(f.id)}"], input[form="${CSS.escape(f.id)}"]`)]
      .filter((b) => b.tagName === 'INPUT' ? /^(submit|image)$/i.test(b.type) : (b.type || 'submit') === 'submit') : [];
    if (!inside.length && !outside.length) {
      forms.push({ selector: sel(f), fields: f.elements.length, action: f.getAttribute('action') || '' });
    }
  }
  return { images, links, anchors, dupes, forms, origin: location.origin };
};

export async function objectiveChecks(page, { viewport, projectRoot, pageUrl } = {}) {
  const vp = viewport?.label || (viewport ? `w${viewport.w}` : '');
  const at = (loc) => (vp ? `${loc} @ ${vp}` : loc);
  const out = [];
  const s = await page.evaluate(SCAN);
  const origin = s.origin;
  const pagePath = pageUrl ? rel(pageUrl, origin) : rel(page.url(), origin);

  for (const i of s.images) {
    out.push(error('image.failed-load', `an <img> did not load: ${rel(i.src, origin)}`, {
      evidence: `currentSrc ${i.src}; naturalWidth 0, decode() rejected`,
      location: at(`${pagePath} ${i.selector}`),
      fix: 'Fix the path or add the file (check case and the extension); if the image is optional, remove the element instead of shipping a broken one.',
    }));
  }

  /* failed same-origin requests */
  const brokenImgs = new Set(s.images.map((i) => i.src));
  const events = recorders.get(page) || await page.evaluate(() => performance.getEntriesByType('resource')
    .filter((e) => e.responseStatus >= 400)
    .map((e) => ({ url: e.name, type: ({ img: 'image', script: 'script', link: 'stylesheet', css: 'image', video: 'media', audio: 'media' })[e.initiatorType] || e.initiatorType, status: e.responseStatus, failure: null })));
  const seen = new Set();
  for (const ev of events) {
    if (!isTracked(ev, origin)) continue;
    if (ev.type === 'image' && brokenImgs.has(ev.url)) continue; /* already reported, with its element */
    const k = `${ev.url}|${ev.status}|${ev.failure}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(error('request.failed', `${ev.type} request failed: ${rel(ev.url, origin)}`, {
      evidence: ev.status ? `HTTP ${ev.status} for ${ev.url}` : `${ev.failure} for ${ev.url}`,
      location: at(pagePath),
      fix: `Add the missing ${ev.type} or correct the URL that references it (HTML, CSS url() or script).`,
    }));
  }

  for (const l of s.links) {
    const status = await linkStatus(l.url, projectRoot);
    if (status >= 200 && status < 400) continue;
    out.push(error('link.missing-target', `internal link points at a file that does not exist: ${l.href}`, {
      evidence: `${status ? `HTTP ${status}` : 'no response'} for ${l.url}, and no such file (or directory index.html) under the project root`,
      location: at(`${pagePath} ${l.selector}${l.text ? ` "${l.text}"` : ''}`),
      fix: 'Create the target page or point the link at a page that exists; mark a planned page as a visible placeholder rather than a dead link.',
    }));
  }

  for (const a of s.anchors) {
    out.push(error('link.missing-anchor', `in-page anchor ${a.href} has no element with id or name "${a.frag}"`, {
      evidence: `document.getElementById(${JSON.stringify(a.frag)}) and getElementsByName returned nothing after render`,
      location: at(`${pagePath} ${a.selector}${a.text ? ` "${a.text}"` : ''}`),
      fix: `Give the target section id="${a.frag}", or correct the href to an id that exists.`,
    }));
  }

  for (const d of s.dupes) {
    out.push(error('dom.duplicate-id', `id "${d.id}" is used ${d.count} times`, {
      evidence: `elements: ${d.els.join(' | ')}`,
      location: at(`${pagePath} [id="${d.id}"]`),
      fix: 'Make every id unique; labels, aria-* references, anchors and url(#…) resolve to the first match only.',
    }));
  }

  for (const f of s.forms) {
    out.push(warning('form.no-submit', 'a <form> has no reachable submit button', {
      evidence: `${f.fields} control(s), action="${f.action}", no button[type=submit], button without type, input[type=submit|image] or form-associated submit`,
      location: at(`${pagePath} ${f.selector}`),
      fix: 'Add a <button type="submit"> inside the form (or associate one with form="id"); a script-only submit loses Enter-to-submit and assistive-tech semantics.',
    }));
  }
  return out;
}

/* one finding per defect across viewports: the same broken link seen at five
   widths is one fix, so it is one finding, with the widths in its evidence */
export function mergeAcrossViewports(findings) {
  const by = new Map();
  for (const f of findings) {
    const loc = String(f.location || '').replace(/ @ \S+$/, '');
    const vp = (String(f.location || '').match(/ @ (\S+)$/) || [])[1] || f.viewport || '';
    const k = `${f.severity}|${f.rule}|${f.message}|${loc}`;
    if (!by.has(k)) by.set(k, { ...f, location: loc, viewports: [] });
    if (vp && !by.get(k).viewports.includes(vp)) by.get(k).viewports.push(vp);
  }
  return [...by.values()].map((f) => ({ ...f, evidence: f.viewports.length ? `${f.evidence} · seen at ${f.viewports.join(', ')}` : f.evidence }));
}
