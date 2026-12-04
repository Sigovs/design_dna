/* Rendered image audit — what the browser actually did with each picture.
 *
 * The static manifest check (lib/images.mjs) says what a file IS. This says what
 * the page DOES with it, measured on a loaded Playwright page:
 *
 *   ERRORS (objective)
 *     image.broken             an <img> that finished loading with naturalWidth 0 and
 *                              whose decode() rejects (a 404, a corrupt file)
 *     image.background-broken  a CSS background-image url() that fails to load
 *     image.distorted          object-fit: fill (the default) rendering a raster at an
 *                              aspect that differs from its natural one by > 3% — stretching
 *     image.internal-on-page   a page image that is a manifest entry with public:false
 *                              (or role "internal"), or whose path carries a contact-sheet
 *                              marker (/contact/, contact-sheet, /_internal/)
 *   WARNINGS (judgement, with the numbers)
 *     image.upscaled           shown at more device pixels than the file has (> 15%)
 *     image.object-position-default
 *                              a cover crop that cuts the frame, left at 50% 50%, while
 *                              the manifest's focalPoint is more than 0.1 away from centre
 *     image.not-in-manifest    a raster on the page the manifest does not describe
 *     image.not-loaded         still loading after the wait — nothing was verified
 *
 * A manifest image's `exceptions` answers its warnings exactly as in the static
 * check; answered warnings move to the array's non-enumerable `documented` list.
 *
 * Mapping a URL to a manifest path: the page is assumed served with the project
 * root at `rootUrl` (default: the page's origin + "/", which is how images.mjs
 * and gates/lib/server.mjs serve it). A URL outside rootUrl is "not in manifest".
 *
 * Limits: non-uniform CSS transforms (scaleX ≠ scaleY), canvas/WebGL textures,
 * <video> posters, image-set() and images inside shadow roots are not inspected.
 * SVG is never judged for distortion or upscaling — it has no fixed pixels.
 */
import { error, warning } from '../lib/findings.mjs';
import { entryForPath, exceptionsOf, isInternalPath, normalizeImagePath } from '../lib/images.mjs';

/* runs in the page */
async function COLLECT({ waitMs }) {
  const sel = (el) => {
    const parts = [];
    for (let n = el; n && n.nodeType === 1 && parts.length < 5; n = n.parentElement) {
      if (n.id) { parts.unshift(`#${CSS.escape(n.id)}`); break; }
      let s = n.localName;
      const cls = [...n.classList].slice(0, 2).map((c) => `.${CSS.escape(c)}`).join('');
      s += cls;
      const p = n.parentElement;
      if (p) {
        const same = [...p.children].filter((c) => c.localName === n.localName);
        if (same.length > 1) s += `:nth-of-type(${same.indexOf(n) + 1})`;
      }
      parts.unshift(s);
      if (n.localName === 'body') break;
    }
    return parts.join(' > ');
  };
  const sameOrigin = (u) => { try { return new URL(u).origin === location.origin; } catch { return false; } };
  const statusOf = async (u) => {
    if (!sameOrigin(u)) return null;
    try { return (await fetch(u, { cache: 'no-store' })).status; } catch { return null; }
  };
  const timeout = (ms) => new Promise((r) => setTimeout(r, ms));

  const imgs = [...document.images];
  for (const i of imgs) if (i.loading === 'lazy') i.loading = 'eager';
  await Promise.race([
    Promise.all(imgs.map((i) => (i.complete ? 0 : new Promise((r) => {
      i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true });
    })))),
    timeout(waitMs),
  ]);

  const out = [];
  for (const i of imgs) {
    const src = i.currentSrc || i.src || '';
    if (!src || !i.getAttribute('src') && !i.getAttribute('srcset') && !i.closest('picture')) continue;
    const cs = getComputedStyle(i);
    const px = (k) => parseFloat(cs[k]) || 0;
    const boxW = Math.max(0, i.clientWidth - px('paddingLeft') - px('paddingRight'));
    const boxH = Math.max(0, i.clientHeight - px('paddingTop') - px('paddingBottom'));
    let broken = false, why = '', status = null;
    if (i.complete && i.naturalWidth === 0) {
      try { await i.decode(); } catch (e) { broken = true; why = e && e.message || 'decode failed'; status = await statusOf(src); }
    }
    out.push({
      selector: sel(i), src, complete: i.complete, nw: i.naturalWidth, nh: i.naturalHeight, boxW, boxH,
      fit: cs.objectFit, pos: cs.objectPosition, broken, why, status,
      visible: boxW > 0 && boxH > 0 && cs.visibility !== 'hidden' && cs.display !== 'none',
      svg: /^data:image\/svg/i.test(src) || /\.svgz?(\?|#|$)/i.test(src),
    });
  }

  const bgs = new Map();
  for (const el of document.querySelectorAll('*')) {
    for (const pseudo of [null, '::before', '::after']) {
      const v = getComputedStyle(el, pseudo).backgroundImage;
      if (!v || v === 'none' || !v.includes('url(')) continue;
      for (const m of v.matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/g)) {
        let u; try { u = new URL(m[2], document.baseURI).href; } catch { continue; }
        if (!bgs.has(u)) bgs.set(u, sel(el) + (pseudo || ''));
      }
    }
  }
  const backgrounds = [];
  for (const [url, selector] of bgs) {
    if (/^data:/i.test(url)) { backgrounds.push({ url, selector, ok: true }); continue; }
    const ok = await Promise.race([
      new Promise((r) => { const im = new Image(); im.onload = () => r(true); im.onerror = () => r(false); im.src = url; }),
      timeout(waitMs).then(() => null),
    ]);
    backgrounds.push({ url, selector, ok, status: ok === false ? await statusOf(url) : null });
  }
  return { dpr: devicePixelRatio, href: location.href, imgs: out, backgrounds };
}

const pct = (x) => `${Math.round(x * 1000) / 10}%`;
const round = (x) => Math.round(x);

/* scale factor of the drawn image relative to its natural pixels, per object-fit */
function drawnScale({ fit, nw, nh, boxW, boxH }) {
  const sx = boxW / nw, sy = boxH / nh;
  switch (fit) {
    case 'cover': return Math.max(sx, sy);
    case 'contain': return Math.min(sx, sy);
    case 'none': return 1;
    case 'scale-down': return Math.min(1, Math.min(sx, sy));
    default: return Math.max(sx, sy);                     /* fill: the larger axis decides */
  }
}

/* Audit one loaded page. ASYNC. Returns findings[] with a non-enumerable
   `documented` list (warnings answered by a manifest exception).
     page        a Playwright Page, already navigated and settled
     projectRoot the project directory (used only for labels)
     manifest    the parsed dna/images.json object, or null (manifest checks skipped)
     rootUrl     URL at which the project root is served (default: page origin + "/")
     label       viewport label prefixed to evidence, e.g. "w1440"
     waitMs      how long to wait for pending images (default 8000) */
export async function auditImages({ page, projectRoot, manifest = null, rootUrl, label = '', waitMs = 8000 } = {}) {
  const data = await page.evaluate(COLLECT, { waitMs });
  const root = rootUrl || `${new URL(data.href).origin}/`;
  const pageLoc = (() => { try { return decodeURIComponent(new URL(data.href).pathname); } catch { return data.href; } })();
  const tag = label ? `[${label}] ` : '';
  const findings = [], documented = [];
  const toPath = (url) => {
    if (!url.startsWith(root)) return null;
    try { return normalizeImagePath(decodeURIComponent(url.slice(root.length).split(/[?#]/)[0])); } catch { return null; }
  };
  const warn = (entry, rule, message, o) => {
    const f = warning(rule, message, o);
    const reason = entry ? exceptionsOf(entry).get(rule) : null;
    if (reason) documented.push({ ...f, reason, exceptionOn: entry.id }); else findings.push(f);
  };
  const unlisted = new Map();
  const internalSeen = new Set();

  const checkInternal = (url, path, entry, where) => {
    const key = `${url}¦${where}`;
    if (internalSeen.has(key)) return;
    const byManifest = entry && (entry.public === false || entry.role === 'internal');
    const byPath = isInternalPath(path || (() => { try { return new URL(url).pathname; } catch { return url; } })());
    if (!byManifest && !byPath) return;
    internalSeen.add(key);
    findings.push(error('image.internal-on-page', 'Internal contact sheet / internal material on a public page.', {
      evidence: `${tag}${path != null ? path : url}${byManifest ? ` — manifest "${entry.id}" is public:false${entry.role === 'internal' ? ', role internal' : ''}` : ''}${byPath ? ' — path carries a contact-sheet/_internal marker' : ''}`,
      location: `${pageLoc} ${where}`, fix: 'Remove it from the page and show a public derivative; internal material stays out of every shipped page.' }));
  };
  const noteUnlisted = (url, path, where) => {
    if (!manifest || /^(data|blob):/i.test(url) || /\.svgz?(\?|#|$)/i.test(url)) return;
    if (path && entryForPath(manifest, path)) return;
    if (!unlisted.has(url)) unlisted.set(url, where);
  };

  for (const im of data.imgs) {
    const path = toPath(im.src);
    const entry = manifest && path ? entryForPath(manifest, path) : null;
    const where = `${pageLoc} ${im.selector}`;
    const shown = path != null ? path : im.src;           /* project path when the URL maps to one */
    checkInternal(im.src, path, entry, im.selector);

    if (im.broken) {
      findings.push(error('image.broken', 'Image failed to load.', {
        evidence: `${tag}${shown} — naturalWidth 0 after load${im.status ? `, HTTP ${im.status}` : ''}${im.why ? `, ${im.why}` : ''}`,
        location: where, fix: 'Fix the src/srcset path or restore the file.' }));
      continue;
    }
    noteUnlisted(im.src, path, im.selector);
    if (!im.complete) {
      findings.push(warning('image.not-loaded', 'Image was still loading when the audit ran; it was not verified.', {
        evidence: `${tag}${shown}`, location: where, fix: 'Re-run with a longer wait, or check why the image never loads (lazy loading inside a hidden container).' }));
      continue;
    }
    if (!im.visible || im.svg || !im.nw || !im.nh || im.boxW < 2 || im.boxH < 2) continue;

    const natural = im.nw / im.nh, box = im.boxW / im.boxH;
    const off = box / natural - 1;
    if (im.fit === 'fill' && Math.abs(off) > 0.03) {
      findings.push(error('image.distorted', `Image is stretched: rendered aspect differs from the file's by ${pct(Math.abs(off))}.`, {
        evidence: `${tag}${shown} natural ${im.nw}×${im.nh} (${natural.toFixed(3)}), box ${round(im.boxW)}×${round(im.boxH)} (${box.toFixed(3)}), object-fit: fill`,
        location: where, fix: 'Use object-fit: cover with an object-position from the focal point, or size the box to the file\'s aspect ratio.' }));
    }

    const s = drawnScale(im) * data.dpr;
    if (s > 1.15) {
      warn(entry, 'image.upscaled', `Image is shown at ${s.toFixed(2)}× its pixels (${pct(s - 1)} upscaled).`, {
        evidence: `${tag}${shown} natural ${im.nw}×${im.nh}, box ${round(im.boxW)}×${round(im.boxH)} @${data.dpr}x, object-fit ${im.fit} → needs ~${Math.ceil(im.nw * s)}×${Math.ceil(im.nh * s)}`,
        location: where, fix: `Supply a file at least ${Math.ceil(im.nw * s)}px wide (via srcset), or show it smaller.` });
    }

    const fp = entry?.focalPoint;
    if (im.fit === 'cover' && Math.abs(off) > 0.01 && fp && typeof fp.x === 'number' && typeof fp.y === 'number'
        && /^50% 50%$/.test(String(im.pos).trim()) && (Math.abs(fp.x - 0.5) > 0.1 || Math.abs(fp.y - 0.5) > 0.1)) {
      warn(entry, 'image.object-position-default', 'Cropped image ignores its focal point: object-position is the default centre.', {
        evidence: `${tag}${shown} object-fit cover, box ${box.toFixed(3)} vs file ${natural.toFixed(3)}, object-position 50% 50%, manifest focalPoint {x:${fp.x}, y:${fp.y}}`,
        location: where, fix: `Set object-position: ${Math.round(fp.x * 100)}% ${Math.round(fp.y * 100)}% (and re-check it at every breakpoint).` });
    }
  }

  for (const bg of data.backgrounds) {
    if (/^data:/i.test(bg.url)) continue;
    const path = toPath(bg.url);
    const entry = manifest && path ? entryForPath(manifest, path) : null;
    checkInternal(bg.url, path, entry, bg.selector);
    if (bg.ok === false) {
      findings.push(error('image.background-broken', 'CSS background image failed to load.', {
        evidence: `${tag}${path != null ? path : bg.url}${bg.status ? ` — HTTP ${bg.status}` : ''}`, location: `${pageLoc} ${bg.selector}`,
        fix: 'Fix the url() (CSS urls resolve against the stylesheet, not the page) or restore the file.' }));
      continue;
    }
    noteUnlisted(bg.url, path, bg.selector);
  }

  for (const [url, where] of unlisted) {
    findings.push(warning('image.not-in-manifest', 'Page image is not described in dna/images.json.', {
      evidence: `${tag}${toPath(url) ?? url}`, location: `${pageLoc} ${where}`, fix: 'Add an entry (path, source, role, sections, subject, rights, focalPoint) for it.' }));
  }

  Object.defineProperty(findings, 'documented', { value: documented, enumerable: false });
  return findings;
}
