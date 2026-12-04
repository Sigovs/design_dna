/* Motion — what moves on the page, reported; what motion breaks, flagged.
 *
 *   diagnoseMotion({ browser, url, viewport }) -> { summary, findings }
 *
 * Opens the page in its own context (motion allowed), scrolls it top to bottom in
 * wheel steps (so Lenis-style smooth scrollers are driven the way a visitor drives
 * them), waits for animations to settle, then reads what happened.
 *
 * SUMMARY — reported, never judged:
 *   types        counts by kind: css-animation, css-transition, waapi,
 *                scroll-driven (animation-timeline), gsap-tween, scroll-trigger, loop
 *   durations    histogram, ms buckets
 *   easings      histogram
 *   scrollLinked ScrollTrigger instances (trigger, scrub, pin, toggleActions) and
 *                CSS scroll/view timelines
 *   entrances    count per entrance signature (e.g. opacity+translateY) and the
 *                share of the most common one
 *   performance  long tasks and layout shift observed during the scroll
 *
 * ERRORS (objective):
 *   motion.hidden-content        text-bearing content still invisible after the
 *                                whole page was scrolled and settled — opacity
 *                                < 0.05, visibility hidden, a fully clipped
 *                                clip-path, or scale(0) — where the hidden state
 *                                is owned by an animation, a transition or an
 *                                inline style (the signature of a reveal that
 *                                never fired). Each candidate is scrolled into view
 *                                again and re-checked after 1.5 s before it is
 *                                reported. Excluded: aria-hidden, [hidden], inert,
 *                                closed <details>/<dialog>/popover, tab panels,
 *                                carousel slides, off-canvas (outside the document
 *                                horizontally), a crossfade layer that overlaps a
 *                                visible sibling, data-diagnostic-ok="motion".
 *   motion.scrolltrigger-leak    a ScrollTrigger whose trigger (or pin) element is
 *                                no longer in the document.
 *
 * WARNINGS (diagnostics for a human review):
 *   motion.layout-property       width/height/top/left/right/bottom/margin/padding
 *                                animated while the page scrolls (layout thrash
 *                                risk), with property and selector
 *   motion.entrance-repetition   more than half of the entrances share one
 *                                signature (reported with the number; consistency
 *                                may be the system, so it is never an error)
 *   motion.hover-no-feedback     an interactive element whose hover changes no
 *                                computed style at all on itself, its parent, its
 *                                descendants or their ::before/::after (sample of up
 *                                to 40). Elements that differ from each other are
 *                                not a finding; only "no feedback at all" is.
 *   motion.long-tasks            long tasks while scrolling (count, longest, total)
 *   motion.layout-shift          cumulative layout shift while scrolling > 0.1
 *
 * a11y.mjs owns keyboard, targets and reduced-motion parity; none of that is
 * repeated here.
 */
import { error, warning } from '../lib/findings.mjs';

export const HOVER_SAMPLE = 40;
export const REPETITION_SHARE = 0.5;
export const MIN_ENTRANCES_FOR_SHARE = 4;
export const CLS_LIMIT = 0.1;

/* Installed before any page script runs. Collects the events and the animation
   records that would otherwise be gone by the time anyone looks. */
const INIT = () => {
  const D = (window.__motionDiag = {
    phase: 'load', events: [], records: new Map(), longtasks: [], shifts: [], gsapSeen: new WeakSet(), gsap: [],
  });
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
  D.pathOf = pathOf;
  const secs = (v) => { const s = String(v).split(',')[0].trim(); return (parseFloat(s) || 0) * (s.endsWith('ms') ? 1 : 1000); };
  const on = (type) => document.addEventListener(type, (e) => {
    try {
      const t = e.target;
      if (!t || t.nodeType !== 1) return;
      const cs = getComputedStyle(t);
      const props = String(cs.transitionProperty).split(',').map((s) => s.trim());
      const i = Math.max(0, props.indexOf(e.propertyName));
      const pick = (v) => { const a = String(v).split(/,(?![^(]*\))/).map((s) => s.trim()); return a[i % a.length]; };
      D.events.push({
        type, phase: D.phase, target: pathOf(t), pseudo: e.pseudoElement || '',
        prop: e.propertyName || null, name: e.animationName || null,
        duration: type.startsWith('transition') ? secs(pick(cs.transitionDuration)) : secs(cs.animationDuration),
        easing: type.startsWith('transition') ? pick(cs.transitionTimingFunction) : String(cs.animationTimingFunction).split(',')[0],
      });
    } catch { /* never break the page */ }
  }, true);
  on('transitionrun'); on('animationstart');
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) D.longtasks.push({ phase: D.phase, start: e.startTime, duration: e.duration }); })
      .observe({ type: 'longtask', buffered: true });
  } catch { /* unsupported */ }
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) {
        if (e.hadRecentInput) continue;
        D.shifts.push({ phase: D.phase, value: e.value, sources: (e.sources || []).slice(0, 3).map((s) => pathOf(s.node)).filter(Boolean) });
      }
    }).observe({ type: 'layout-shift', buffered: true });
  } catch { /* unsupported */ }
};

/* Reads every live Animation and every GSAP tween into the page-side records. */
const POLL = () => {
  const D = window.__motionDiag;
  if (!D) return 0;
  const fam = (prop, kfs) => {
    if (prop === 'opacity') return ['opacity'];
    if (prop === 'clipPath' || prop === 'clip-path') return ['clip-path'];
    if (prop === 'filter') return ['filter'];
    if (prop === 'scale') return ['scale'];
    if (prop === 'rotate') return ['rotate'];
    if (prop === 'translate') {
      const v = kfs.map((k) => String(k.translate || '0 0').split(/\s+/).map(parseFloat));
      const dx = Math.abs((v[0][0] || 0) - (v[v.length - 1][0] || 0)), dy = Math.abs((v[0][1] || 0) - (v[v.length - 1][1] || 0));
      return [dy > dx ? 'translateY' : 'translateX'];
    }
    if (prop === 'transform') {
      try {
        const a = new DOMMatrix(kfs[0].transform === 'none' ? undefined : kfs[0].transform);
        const b = new DOMMatrix(kfs[kfs.length - 1].transform === 'none' ? undefined : kfs[kfs.length - 1].transform);
        const out = [];
        const dx = Math.abs(a.m41 - b.m41), dy = Math.abs(a.m42 - b.m42);
        if (dy > 0.5 && dy >= dx) out.push('translateY'); else if (dx > 0.5) out.push('translateX');
        if (Math.abs(Math.hypot(a.a, a.b) - Math.hypot(b.a, b.b)) > 0.005) out.push('scale');
        if (Math.abs(Math.atan2(a.b, a.a) - Math.atan2(b.b, b.a)) > 0.01) out.push('rotate');
        return out.length ? out : ['transform'];
      } catch { return ['transform']; }
    }
    return [prop.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())];
  };
  let n = 0;
  for (const a of document.getAnimations()) {
    try {
      const eff = a.effect;
      if (!eff || !eff.target) continue;
      const kind = a.constructor.name === 'CSSAnimation' ? 'css-animation' : a.constructor.name === 'CSSTransition' ? 'css-transition' : 'waapi';
      const tl = a.timeline && a.timeline.constructor ? a.timeline.constructor.name : 'DocumentTimeline';
      const scroll = /Scroll|View/.test(tl);
      const timing = eff.getTiming();
      const kfs = eff.getKeyframes();
      const props = [...new Set(kfs.flatMap((k) => Object.keys(k).filter((p) => !['offset', 'computedOffset', 'easing', 'composite'].includes(p))))];
      const easing = timing.easing && timing.easing !== 'linear' ? timing.easing : (kfs[0] && kfs[0].easing) || 'linear';
      const name = a.animationName || a.transitionProperty || a.id || '';
      const target = D.pathOf(eff.target) + (eff.pseudoElement || '');
      const key = `${kind}|${target}|${name}|${props.join(',')}`;
      if (D.records.has(key)) continue;
      const families = [...new Set(props.flatMap((p) => fam(p, kfs)))].sort();
      const first = kfs[0] || {}, last = kfs[kfs.length - 1] || {};
      const opUp = 'opacity' in first && parseFloat(first.opacity) < parseFloat(last.opacity);
      const toRest = (('transform' in last) && (last.transform === 'none' || /^matrix\(1, 0, 0, 1, 0, 0\)$/.test(last.transform)))
        || (('clipPath' in last) && /none|inset\(0(px|%)?\)/.test(String(last.clipPath)))
        || (('translate' in last) && /^(none|0px( 0px)?)$/.test(String(last.translate)));
      const loop = timing.iterations === Infinity;
      D.records.set(key, {
        kind: scroll ? 'scroll-driven' : kind, source: kind, timeline: tl, target, name, props, families,
        duration: typeof timing.duration === 'number' ? Math.round(timing.duration) : null,
        delay: Math.round(timing.delay || 0), easing, iterations: loop ? 'infinite' : timing.iterations,
        entrance: !loop && !scroll && (opUp || toRest), loop, phase: D.phase,
      });
      n++;
    } catch { /* an animation we cannot read is skipped, not fatal */ }
  }
  const g = window.gsap;
  if (g && g.globalTimeline && g.globalTimeline.getChildren) {
    const SPECIAL = new Set(['duration', 'ease', 'delay', 'stagger', 'scrollTrigger', 'overwrite', 'repeat', 'repeatDelay', 'yoyo', 'paused', 'immediateRender', 'lazy', 'id', 'data', 'runBackwards', 'startAt', 'inherit', 'callbackScope', 'onComplete', 'onStart', 'onUpdate', 'onRepeat', 'onReverseComplete', 'onInterrupt', 'keyframes', 'reversed', 'smoothChildTiming', 'defaults', 'autoRemoveChildren']);
    const GF = { y: 'translateY', yPercent: 'translateY', x: 'translateX', xPercent: 'translateX', opacity: 'opacity', autoAlpha: 'opacity', scale: 'scale', scaleX: 'scale', scaleY: 'scale', rotation: 'rotate', rotate: 'rotate', clipPath: 'clip-path', filter: 'filter' };
    for (const t of g.globalTimeline.getChildren(true, true, false)) {
      try {
        if (D.gsapSeen.has(t)) continue;
        D.gsapSeen.add(t);
        const v = t.vars || {};
        const props = Object.keys(v).filter((k) => !SPECIAL.has(k) && !/^on[A-Z]/.test(k));
        const targets = (t.targets ? t.targets() : []).filter((x) => x && x.nodeType === 1);
        const st = v.scrollTrigger;
        const from = !!v.runBackwards || !!v.startAt;
        const entrance = from && props.some((p) => ['opacity', 'autoAlpha', 'y', 'yPercent', 'x', 'xPercent', 'clipPath', 'scale'].includes(p));
        D.gsap.push({
          kind: 'gsap-tween', target: targets.slice(0, 3).map(D.pathOf).join(', '), targetCount: targets.length,
          props, families: [...new Set(props.map((p) => GF[p] || p))].sort(),
          duration: Math.round((t.duration ? t.duration() : 0) * 1000), delay: Math.round((v.delay || 0) * 1000),
          easing: typeof v.ease === 'string' ? v.ease : v.ease ? 'custom' : 'power1.out (default)',
          scrollTrigger: !!st, scrub: st && typeof st === 'object' ? st.scrub ?? false : false,
          entrance, loop: v.repeat === -1, phase: D.phase,
        });
        n++;
      } catch { /* skip */ }
    }
  }
  return n;
};

/* Is this element hidden, and is the hidden state owned by motion? */
const HIDDEN_SCAN = (opts) => {
  const D = window.__motionDiag;
  const pathOf = D ? D.pathOf : (e) => e.tagName.toLowerCase();
  const vw = innerWidth, vh = innerHeight;
  const docW = document.documentElement.scrollWidth;
  const ownText = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').replace(/\s+/g, ' ').trim();
  const excluded = (el) => el.closest('[aria-hidden="true"],[hidden],[inert],template,details:not([open]) > :not(summary),dialog:not([open]),[role="tabpanel"],[aria-roledescription="slide"],.swiper-slide,.splide__slide,.slick-slide,[data-diagnostic-ok~="motion"]')
    || (el.closest('[popover]') && !el.closest('[popover]').matches(':popover-open'));
  const clipped = (cp) => {
    if (!cp || cp === 'none') return false;
    const m = cp.match(/^inset\(([^)]*)\)/);
    if (m) {
      const v = m[1].split(/\s+round\s+/)[0].trim().split(/\s+/).map((s) => (s.endsWith('%') ? parseFloat(s) : null));
      const [t, r = t, b = t, l = r] = v;
      return (t != null && b != null && t + b >= 100) || (l != null && r != null && l + r >= 100);
    }
    if (/^circle\(0(px|%)?[ )]/.test(cp) || /^ellipse\(0(px|%)? /.test(cp)) return true;
    const p = cp.match(/^polygon\(([^)]*)\)/);
    if (p) {
      const pts = p[1].split(',').map((s) => s.trim().split(/\s+/).map(parseFloat));
      let a = 0;
      for (let i = 0; i < pts.length; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length]; a += x1 * y2 - x2 * y1; }
      return Math.abs(a) < 1e-6;
    }
    return false;
  };
  /* who owns a hidden state: a running animation, a CSS animation, a GSAP tween,
     an inline style, or a transition waiting for a class that never arrived */
  const ownerOf = (e, cs) => {
    const inline = e.getAttribute('style') || '';
    const anims = e.getAnimations ? e.getAnimations() : [];
    const tp = String(cs.transitionProperty);
    const tdur = String(cs.transitionDuration).split(',').some((d) => parseFloat(d) > 0);
    const trans = tdur && /opacity|visibility|clip-path|transform|translate|scale|all/.test(tp);
    const anim = cs.animationName && cs.animationName !== 'none';
    const inl = /opacity|visibility|clip-path|transform|translate|scale/.test(inline);
    const tweens = window.gsap && window.gsap.getTweensOf ? window.gsap.getTweensOf(e) : [];
    const scrubbed = anims.some((a) => /Scroll|View/.test(a.timeline && a.timeline.constructor ? a.timeline.constructor.name : ''))
      || tweens.some((t) => t.scrollTrigger && t.scrollTrigger.vars && t.scrollTrigger.vars.scrub)
      || !!e.closest('.pin-spacer');
    const owner = anims.length ? 'running animation' : anim ? `animation ${cs.animationName}` : tweens.length ? 'gsap tween'
      : inl ? 'inline style' : trans ? `transition ${tp}` : null;
    return { owner, scrubbed };
  };
  /* walk up: the element (self or ancestor) that hides this text */
  const hider = (el) => {
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const cs = getComputedStyle(e);
      let why = null;
      if (parseFloat(cs.opacity) < 0.05) why = `opacity ${cs.opacity}`;
      else if (clipped(cs.clipPath)) why = `clip-path ${cs.clipPath}`;
      else if (cs.transform && cs.transform !== 'none') {
        try { const m = new DOMMatrix(cs.transform); if (Math.hypot(m.a, m.b) < 0.01 || Math.hypot(m.c, m.d) < 0.01) why = `transform ${cs.transform}`; } catch { /* ignore */ }
      }
      if (why) return { e, why, ...ownerOf(e, cs) };
    }
    /* visibility inherits: the element that set it is the highest hidden one */
    if (getComputedStyle(el).visibility === 'hidden') {
      let e = el;
      while (e.parentElement && e.parentElement !== document.documentElement && getComputedStyle(e.parentElement).visibility === 'hidden') e = e.parentElement;
      return { e, why: 'visibility hidden', ...ownerOf(e, getComputedStyle(e)) };
    }
    return null;
  };
  const out = new Map();
  const visibleNow = [];
  for (const el of document.body.querySelectorAll('*')) {
    if (/^(script|style|noscript|template|svg|option)$/i.test(el.tagName)) continue;
    const t = ownText(el);
    if (t.length < 2) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none') continue;
    const inView = r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
    const h = hider(el);
    if (!h) { if (inView) visibleNow.push(pathOf(el)); continue; }
    if (opts.onlyCheck) continue;
    if (!h.owner || excluded(el)) continue;
    /* menus, tooltips and listboxes are hidden until asked for */
    if (el.closest('nav,[role="menu"],[role="menubar"],[role="tooltip"],[role="listbox"]')) continue;
    /* off-canvas: outside the document horizontally */
    if (r.right <= 0 || r.left >= docW) continue;
    /* crossfade stack: a visible sibling occupies the same box */
    const hr = h.e.getBoundingClientRect();
    const sib = h.e.parentElement ? [...h.e.parentElement.children].find((s) => {
      if (s === h.e) return false;
      const sr = s.getBoundingClientRect();
      const ix = Math.max(0, Math.min(sr.right, hr.right) - Math.max(sr.left, hr.left));
      const iy = Math.max(0, Math.min(sr.bottom, hr.bottom) - Math.max(sr.top, hr.top));
      return ix * iy > 0.6 * hr.width * hr.height && parseFloat(getComputedStyle(s).opacity) > 0.5 && getComputedStyle(s).visibility !== 'hidden';
    }) : null;
    if (sib) continue;
    const key = pathOf(h.e);
    const rec = out.get(key) || { hider: key, why: h.why, owner: h.owner, scrubbed: h.scrubbed, texts: [], paths: [], top: Math.round(hr.top + scrollY), height: Math.round(hr.height) };
    if (rec.texts.length < 3) rec.texts.push(t.slice(0, 40));
    if (rec.paths.length < 40) rec.paths.push(pathOf(el));
    out.set(key, rec);
  }
  return { hidden: [...out.values()], visibleNow };
};

const HOVER_PROPS = ['color', 'background-color', 'background-image', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
  'box-shadow', 'transform', 'translate', 'scale', 'opacity', 'text-decoration-line', 'text-decoration-color', 'text-underline-offset',
  'outline-style', 'outline-color', 'outline-width', 'filter', 'width', 'letter-spacing', 'fill', 'stroke', 'gap', 'padding-left', 'padding-right'];

const HOVER_SNAP = ([idx, PROPS]) => {
  const el = document.querySelector(`[data-motion-diag-hover="${idx}"]`);
  if (!el) return null;
  const nodes = [el, ...(el.parentElement ? [el.parentElement] : []), ...[...el.querySelectorAll('*')].slice(0, 30)];
  const out = [];
  for (const n of nodes) for (const pseudo of [null, '::before', '::after']) {
    const cs = getComputedStyle(n, pseudo);
    if (pseudo && (cs.content === 'none' || cs.content === 'normal')) { out.push(''); continue; }
    out.push(PROPS.map((p) => cs.getPropertyValue(p)).join('|'));
  }
  /* geometry too: a hover that moves an icon or opens a gap changes no colour */
  for (const n of nodes) { const r = n.getBoundingClientRect(); out.push([r.left, r.top, r.width, r.height].map((v) => Math.round(v)).join(',')); }
  const anims = [el, ...el.querySelectorAll('*')].reduce((s, n) => s + n.getAnimations().length, 0);
  return { sig: out, anims };
};

const ms = (v) => (v == null ? 'n/a' : `${v}ms`);
const bucketMs = (d) => (d == null ? 'unknown' : d < 150 ? '<150' : d < 300 ? '150–300' : d < 600 ? '300–600' : d < 1000 ? '600–1000' : d < 2000 ? '1000–2000' : '≥2000');
const LAYOUT = /^(width|height|min-width|min-height|max-width|max-height|top|left|right|bottom|inset|margin|margin-(top|right|bottom|left)|padding|padding-(top|right|bottom|left)|marginTop|marginBottom|marginLeft|marginRight|paddingTop|paddingBottom|paddingLeft|paddingRight|minHeight|maxHeight|minWidth|maxWidth)$/;

export async function diagnoseMotion({ browser, url, viewport = { label: 'w1440', w: 1440, h: 900 }, settleMs = 3000 } = {}) {
  const label = viewport.label || `w${viewport.w}`;
  const at = (s) => `${label} · ${s}`;
  const ctx = await browser.newContext({ viewport: { width: viewport.w, height: viewport.h }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  const findings = [];
  try {
    await page.addInitScript(INIT);
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    await page.evaluate(POLL);

    /* ── scroll through in wheel steps, polling as we go ── */
    await page.evaluate(() => { window.__motionDiag && (window.__motionDiag.phase = 'scroll'); });
    await page.mouse.move(viewport.w / 2, viewport.h / 2);
    const step = Math.round(viewport.h * 0.6);
    const seenVisible = new Set();
    let stuck = 0, lastY = -1;
    for (let i = 0; i < 400; i++) {
      await page.mouse.wheel(0, step);
      await page.waitForTimeout(140);
      await page.evaluate(POLL);
      const { visibleNow } = await page.evaluate(HIDDEN_SCAN, { onlyCheck: true });
      visibleNow.forEach((p) => seenVisible.add(p));
      const { y, max } = await page.evaluate(() => ({ y: scrollY, max: document.documentElement.scrollHeight - innerHeight }));
      if (y >= max - 2) { if (++stuck >= 3) break; } else if (Math.abs(y - lastY) < 1) {
        /* wheel did nothing (overflow container or blocked wheel): fall back to scrollTo */
        await page.evaluate((s) => scrollBy(0, s), step);
        if (++stuck >= 6) break;
      } else stuck = 0;
      lastY = y;
    }
    await page.evaluate(() => { window.__motionDiag && (window.__motionDiag.phase = 'settle'); });

    /* ── settle: wait for finite, time-based animations to finish ── */
    for (let waited = 0; waited < settleMs; waited += 250) {
      await page.evaluate(POLL);
      const running = await page.evaluate(() => document.getAnimations().filter((a) => {
        const t = a.effect && a.effect.getTiming();
        const tl = a.timeline && a.timeline.constructor ? a.timeline.constructor.name : '';
        return a.playState === 'running' && t && t.iterations !== Infinity && !/Scroll|View/.test(tl);
      }).length);
      if (!running && waited >= 500) break;
      await page.waitForTimeout(250);
    }
    await page.evaluate(POLL);

    /* ── content left hidden ── */
    const scan = await page.evaluate(HIDDEN_SCAN, { onlyCheck: false });
    /* a container any of whose text was seen visible in view at some step was
       revealed and later hidden again on purpose (reverse-on-leave, a scrubbed
       caption): not a reveal that never fired */
    const suspects = scan.hidden.filter((h) => !h.paths.some((p) => seenVisible.has(p)));
    const confirmed = [], hoverOnly = [];
    for (const h of suspects.slice(0, 30)) {
      await page.evaluate((y) => scrollTo({ top: Math.max(0, y - innerHeight / 3), behavior: 'instant' }), h.top);
      await page.waitForTimeout(1500);
      let again = await page.evaluate(HIDDEN_SCAN, { onlyCheck: false });
      if (!again.hidden.some((x) => x.hider === h.hider)) continue;
      /* revealed by hovering its container? then it is hover-only content, not lost content */
      const pt = await page.evaluate((sel) => {
        const e = document.querySelector(sel); const p = e && (e.closest('a,button,[role="button"],li,article,figure') || e.parentElement);
        if (!p) return null; const r = p.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, innerHeight / 2) };
      }, h.hider).catch(() => null);
      if (pt) {
        await page.mouse.move(pt.x, pt.y, { steps: 2 });
        await page.waitForTimeout(450);
        again = await page.evaluate(HIDDEN_SCAN, { onlyCheck: false });
        await page.mouse.move(1, 1);
        if (!again.hidden.some((x) => x.hider === h.hider)) { hoverOnly.push(h); continue; }
      }
      confirmed.push(h);
    }
    for (const h of confirmed) {
      const evidence = `${h.why}; owner: ${h.owner}; text: ${h.texts.map((t) => `"${t}"`).join(', ')}; never seen visible at any scroll step; re-checked in view after 1.5s and on hover`;
      if (h.scrubbed) {
        /* a scroll-scrubbed or pinned element may be visible only between two sampled
           scroll positions; the sampling cannot prove it is lost */
        findings.push(warning('motion.hidden-content-scrubbed',
          `Scroll-linked text was never seen visible at any sampled scroll position (${h.why}).`, {
            evidence: `${evidence}; scroll-linked (scrub / pin / scroll timeline), sampled every 0.6 viewport heights`,
            location: at(h.hider),
            fix: 'Check by hand that this text reaches full visibility for a readable stretch of the scroll; if it only flashes past, widen its hold.',
          }));
      } else {
        findings.push(error('motion.hidden-content',
          `Text stays invisible after the page was scrolled through and settled (${h.why}, held by ${h.owner}).`, {
            evidence, location: at(h.hider),
            fix: 'Make the visible state the default and let motion only enhance it (start the hidden state from a JS-added class, give the reveal a timeout fallback, or fix the trigger that never fired).',
          }));
      }
    }
    for (const h of hoverOnly) {
      findings.push(warning('motion.hover-only-content', 'Text appears only while its container is hovered.', {
        evidence: `${h.why} until hover; owner: ${h.owner}; text: ${h.texts.map((t) => `"${t}"`).join(', ')}`,
        location: at(h.hider),
        fix: 'If this text carries a route or information the visitor needs, show it without hover (touch screens have none); decorative captions may stay.',
      }));
    }
    if (suspects.length > 30) {
      findings.push(warning('motion.hidden-content-unchecked', `${suspects.length - 30} further hidden text containers were not re-checked (cap 30).`, {
        evidence: suspects.slice(30, 36).map((h) => h.hider).join(' · '), location: at('document'), fix: 'Fix the reported ones and re-run.',
      }));
    }

    /* ── collect everything recorded ── */
    const data = await page.evaluate(() => {
      const D = window.__motionDiag || { records: new Map(), events: [], gsap: [], longtasks: [], shifts: [] };
      const ST = window.ScrollTrigger;
      let triggers = [];
      if (ST && ST.getAll) {
        triggers = ST.getAll().map((st) => {
          const trig = st.trigger || (st.vars && st.vars.trigger);
          const trigEl = typeof trig === 'string' ? document.querySelector(trig) : trig;
          const pin = st.pin || (st.vars && st.vars.pin);
          const pinEl = pin && pin !== true ? (typeof pin === 'string' ? document.querySelector(pin) : pin) : null;
          return {
            id: (st.vars && st.vars.id) || null,
            trigger: trigEl && trigEl.nodeType === 1 ? D.pathOf(trigEl) : String(trig || ''),
            triggerInDocument: trig ? !!(trigEl && trigEl.isConnected) : true,
            pin: !!pin, pinInDocument: pinEl ? pinEl.isConnected : null,
            scrub: st.vars ? st.vars.scrub ?? false : false,
            toggleActions: st.vars ? st.vars.toggleActions || null : null,
            start: st.start, end: st.end,
          };
        });
      }
      return {
        records: [...D.records.values()], events: D.events, gsap: D.gsap, triggers,
        longtasks: D.longtasks, shifts: D.shifts, gsapPresent: !!window.gsap, stPresent: !!ST,
      };
    });

    /* fold events whose animation finished between polls into the records */
    const all = [...data.records];
    const recorded = new Set(all.map((r) => `${r.target}|${r.name}`));
    for (const e of data.events) {
      const name = e.type === 'transitionrun' ? e.prop : e.name;
      const key = `${e.target}${e.pseudo}|${name}`;
      if (recorded.has(key)) continue;
      recorded.add(key);
      const fam = e.type === 'transitionrun'
        ? [e.prop === 'transform' || e.prop === 'translate' ? 'transform' : e.prop]
        : [`@keyframes ${e.name}`];
      all.push({ kind: e.type === 'transitionrun' ? 'css-transition' : 'css-animation', source: 'event', target: e.target + e.pseudo, name, props: e.type === 'transitionrun' ? [e.prop] : [], families: fam, duration: Math.round(e.duration), delay: 0, easing: e.easing, entrance: false, loop: false, phase: e.phase });
    }
    all.push(...data.gsap);

    /* ── leaks ── */
    for (const t of data.triggers) {
      if (!t.triggerInDocument || t.pinInDocument === false) {
        findings.push(error('motion.scrolltrigger-leak',
          `A ScrollTrigger still exists for ${!t.triggerInDocument ? 'a trigger' : 'a pinned element'} that is no longer in the document.`, {
            evidence: `id ${t.id ?? 'none'}; trigger ${t.trigger || '(none)'}; pin ${t.pin}; start ${t.start}; end ${t.end}`,
            location: at(t.trigger || 'ScrollTrigger.getAll()'),
            fix: 'Kill the ScrollTrigger (or revert its gsap.context / matchMedia) when its element is removed.',
          }));
      }
    }

    /* ── layout properties animated during scroll ── */
    const layoutHits = new Map();
    for (const r of all) {
      if (r.phase !== 'scroll' && r.kind !== 'scroll-driven' && !(r.kind === 'gsap-tween' && r.scrollTrigger)) continue;
      const bad = (r.props || []).filter((p) => LAYOUT.test(p));
      if (!bad.length) continue;
      const k = `${r.target}|${bad.join(',')}`;
      if (!layoutHits.has(k)) layoutHits.set(k, { r, bad });
    }
    for (const { r, bad } of [...layoutHits.values()].slice(0, 20)) {
      findings.push(warning('motion.layout-property', `Layout propert${bad.length > 1 ? 'ies' : 'y'} ${bad.join(', ')} animated while the page scrolls.`, {
        evidence: `${r.kind}${r.name ? ` "${r.name}"` : ''}; duration ${ms(r.duration)}; layout-thrash risk on every frame it runs`,
        location: at(r.target),
        fix: 'Animate transform / opacity / clip-path instead (scale or clip a fixed-size box rather than resizing it).',
      }));
    }

    /* ── summary ── */
    const types = {};
    for (const r of all) { const k = r.loop ? 'loop' : r.kind; types[k] = (types[k] || 0) + 1; }
    if (data.triggers.length) types['scroll-trigger'] = data.triggers.length;
    const durations = {}, easings = {};
    for (const r of all) {
      if (r.loop) continue;
      durations[bucketMs(r.duration)] = (durations[bucketMs(r.duration)] || 0) + 1;
      easings[r.easing || 'unknown'] = (easings[r.easing || 'unknown'] || 0) + 1;
    }
    /* one entrance per element: a CSS transition of opacity and transform is two
       Animation objects on one target, and one move */
    const entrances = all.filter((r) => r.entrance);
    const perTarget = new Map();
    for (const r of entrances.filter((x) => x.kind !== 'gsap-tween')) {
      const set = perTarget.get(r.target) || new Set();
      r.families.forEach((f) => set.add(f));
      perTarget.set(r.target, set);
    }
    const bySig = {}, sigTargets = {};
    const add = (sig, n, target) => { bySig[sig] = (bySig[sig] || 0) + n; (sigTargets[sig] ||= []).push(target); };
    for (const [target, set] of perTarget) add([...set].sort().join('+'), 1, target);
    for (const r of entrances.filter((x) => x.kind === 'gsap-tween')) add(r.families.join('+') || r.props.join('+'), r.targetCount || 1, r.target);
    const entranceTotal = Object.values(bySig).reduce((a, b) => a + b, 0);
    const top = Object.entries(bySig).sort((a, b) => b[1] - a[1])[0] || null;
    const topShare = top && entranceTotal ? +(top[1] / entranceTotal).toFixed(2) : 0;
    if (top && entranceTotal >= MIN_ENTRANCES_FOR_SHARE && topShare > REPETITION_SHARE) {
      findings.push(warning('motion.entrance-repetition',
        `${top[1]} of ${entranceTotal} entrances (${Math.round(topShare * 100)}%) share one signature: ${top[0]}.`, {
          evidence: Object.entries(bySig).map(([k, v]) => `${k} ×${v}`).join(' · '),
          location: at(sigTargets[top[0]].slice(0, 3).join(' · ')),
          fix: 'For design review: if one entrance is the system, keep it; otherwise give the chapters that matter their own move (mask, wipe, scrub) and let the rest arrive still.',
        }));
    }

    const scrollLT = data.longtasks.filter((t) => t.phase === 'scroll');
    const lt = { count: scrollLT.length, longestMs: Math.round(Math.max(0, ...scrollLT.map((t) => t.duration))), totalMs: Math.round(scrollLT.reduce((s, t) => s + t.duration, 0)) };
    if (lt.longestMs >= 100 || lt.count >= 5) {
      findings.push(warning('motion.long-tasks', `${lt.count} long task(s) while scrolling, the longest ${lt.longestMs}ms.`, {
        evidence: `count ${lt.count}, longest ${lt.longestMs}ms, total ${lt.totalMs}ms (headless, ${label}; numbers vary by machine)`,
        location: at('scroll pass'),
        fix: 'Profile the scroll: move work out of scroll handlers, batch reads before writes, avoid per-frame layout reads.',
      }));
    }
    const scrollShift = data.shifts.filter((s) => s.phase === 'scroll');
    const cls = +scrollShift.reduce((s, x) => s + x.value, 0).toFixed(3);
    if (cls > CLS_LIMIT) {
      const srcs = [...new Set(scrollShift.flatMap((s) => s.sources))].slice(0, 5);
      findings.push(warning('motion.layout-shift', `Layout shifted by ${cls} (cumulative) while scrolling.`, {
        evidence: `${scrollShift.length} shift(s), total ${cls}, limit ${CLS_LIMIT}; sources: ${srcs.join(' · ') || 'unknown'}`,
        location: at(srcs[0] || 'scroll pass'),
        fix: 'Reserve space for lazy media and late content (aspect-ratio, explicit dimensions); do not insert content above the reading position.',
      }));
    }

    /* ── hover feedback on a bounded sample ── */
    await page.evaluate(() => { window.__motionDiag && (window.__motionDiag.phase = 'hover'); scrollTo({ top: 0, behavior: 'instant' }); });
    const touch = viewport.w < 900;   /* the a11y gate's touch breakpoint: no hover to test */
    const count = touch ? 0 : await page.evaluate((max) => {
      const SEL = 'a[href],button,[role="button"],input:not([type="hidden"]),summary';
      const vis = (el) => {
        if (el.disabled || el.closest('[aria-hidden="true"],[hidden],[inert],[data-diagnostic-ok~="motion"]')) return false;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05 || cs.pointerEvents === 'none') return false;
        if (el.checkVisibility && !el.checkVisibility()) return false;
        const r = el.getBoundingClientRect();
        return r.width >= 4 && r.height >= 4 && r.right > 0 && r.left < document.documentElement.scrollWidth;
      };
      const els = [...document.querySelectorAll(SEL)].filter(vis);
      const pick = els.length <= max ? els : Array.from({ length: max }, (_, i) => els[Math.floor(i * els.length / max)]);
      pick.forEach((e, i) => e.setAttribute('data-motion-diag-hover', String(i)));
      return pick.length;
    }, HOVER_SAMPLE);
    let tested = 0;
    const noFeedback = [];
    for (let i = 0; i < count; i++) {
      const box = await page.evaluate((idx) => {
        const el = document.querySelector(`[data-motion-diag-hover="${idx}"]`);
        if (!el) return null;
        el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
        const r = el.getBoundingClientRect();
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        const hit = document.elementFromPoint(x, y);
        const label = (el.getAttribute('aria-label') || el.textContent || el.value || '').replace(/\s+/g, ' ').trim().slice(0, 30);
        const SEL = 'a[href],button,[role="button"],input,summary,select,textarea,label';
        const cand = [[2, 2], [innerWidth - 3, innerHeight - 3], [2, innerHeight - 3], [innerWidth - 3, 2], [innerWidth / 2, innerHeight - 3], [innerWidth / 2, 2]];
        const rest = cand.find(([cx, cy]) => { const h = document.elementFromPoint(cx, cy); return !h || (!h.closest(SEL) && !el.contains(h) && !h.contains(el)); }) || cand[0];
        return { rest, x, y, reachable: !!hit && (hit === el || el.contains(hit) || hit.contains(el) && hit.tagName === 'LABEL'), sel: window.__motionDiag ? window.__motionDiag.pathOf(el) : el.tagName.toLowerCase(), label };
      }, i);
      if (!box || !box.reachable) continue;
      await page.mouse.move(box.rest[0], box.rest[1]);
      await page.waitForTimeout(120);
      const before = await page.evaluate(HOVER_SNAP, [i, HOVER_PROPS]);
      await page.mouse.move(box.x, box.y, { steps: 2 });
      await page.waitForTimeout(350);
      const after = await page.evaluate(HOVER_SNAP, [i, HOVER_PROPS]);
      if (!before || !after) continue;
      tested++;
      const changed = before.sig.some((s, k) => s !== after.sig[k]) || after.anims > before.anims;
      if (!changed) noFeedback.push(box);
    }
    await page.mouse.move(1, 1);
    for (const b of noFeedback) {
      findings.push(warning('motion.hover-no-feedback', `Hovering this control changes nothing visible${b.label ? ` ("${b.label}")` : ''}.`, {
        evidence: `no computed-style change on the element, its parent, descendants or ::before/::after after 350ms (${HOVER_PROPS.length} properties compared); cursor changes are not counted`,
        location: at(b.sel),
        fix: 'Give it a designed hover state (colour, underline, fill, lift or icon move) that matches the system.',
      }));
    }

    const summary = {
      viewport: label,
      types,
      total: all.length,
      durations, easings,
      scrollLinked: {
        scrollTriggers: data.triggers,
        cssScrollTimelines: all.filter((r) => r.kind === 'scroll-driven').map((r) => ({ target: r.target, name: r.name, timeline: r.timeline, props: r.props })),
      },
      entrances: { total: entranceTotal, bySignature: bySig, mostCommon: top ? { signature: top[0], count: top[1], share: topShare } : null },
      gsap: data.gsapPresent, scrollTrigger: data.stPresent,
      performance: { longTasksDuringScroll: lt, layoutShiftDuringScroll: { value: cls, shifts: scrollShift.length } },
      hover: touch ? { skipped: 'touch-width viewport (< 900px): hover is not an input there' } : { sampled: count, tested, noFeedback: noFeedback.length },
      hiddenAfterScroll: { candidates: scan.hidden.length, neverSeenVisible: suspects.length, confirmed: confirmed.length },
      animations: all.slice(0, 200),
    };
    return { summary, findings };
  } finally {
    await ctx.close();
  }
}
