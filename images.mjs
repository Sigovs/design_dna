#!/usr/bin/env node
/* Image manifest + rendered image audit.
 *
 *   node images.mjs <project> [--page path/to/index.html] [--json] [--manifest path]
 *
 * Always: validates <project>/dna/images.json (lib/images.mjs).
 * With --page: serves the project root, opens the page at every QA viewport
 * (lib/viewports.mjs: 1920 / 1440 / 1024 / 768 / 390) and runs the rendered audit
 * (gates/images.mjs). Desktop widths (≥ 1024) render at devicePixelRatio 1, tablet
 * and phone widths at 2 — phones are always high-density, so upscaling there is real.
 * The same finding at several widths is reported once, with each width's evidence.
 *
 * Exit 1 when any error is found. Warnings and documented exceptions never fail.
 */
import { resolve, join, relative, isAbsolute } from 'node:path';
import { existsSync } from 'node:fs';
import { printFindings, exitCodeOf, errorsOf, warningsOf } from './lib/findings.mjs';
import { checkImagesManifest } from './lib/images.mjs';
import { QA_VIEWPORTS } from './lib/viewports.mjs';

const args = process.argv.slice(2);
const valueOf = (name) => {
  const i = args.findIndex((a) => a === name || a.startsWith(`${name}=`));
  if (i < 0) return null;
  return args[i].includes('=') ? args[i].split('=').slice(1).join('=') : args[i + 1];
};
const json = args.includes('--json');
const pageArg = valueOf('--page');
const manifestArg = valueOf('--manifest');
const skip = new Set([pageArg, manifestArg].filter(Boolean));
const projectArg = args.find((a, i) => !a.startsWith('--') && !skip.has(a) && !['--page', '--manifest'].includes(args[i - 1]));

if (!projectArg) {
  console.error('usage: node images.mjs <project> [--page path/to/index.html] [--json] [--manifest dna/images.json]');
  process.exit(2);
}
const root = resolve(projectArg);
if (!existsSync(root)) { console.error(`no such project: ${root}`); process.exit(2); }
const manifestPath = manifestArg ? resolve(root, manifestArg) : join(root, 'dna', 'images.json');

const stat = await checkImagesManifest(root, manifestPath);
let rendered = [], renderedDocumented = [], renderError = null;

if (pageArg) {
  const pageFile = resolve(root, pageArg);
  const rel = relative(root, pageFile);
  if (rel.startsWith('..') || isAbsolute(rel) || !existsSync(pageFile)) {
    renderError = `page ${pageArg} is not a file inside ${root}`;
  } else {
    const { serve } = await import('./gates/lib/server.mjs');
    const { launchChromium } = await import('./lib/browser.mjs');
    const { auditImages } = await import('./gates/images.mjs');
    const srv = await serve(root);
    const browser = await launchChromium();
    const url = `${srv.origin}/${rel.split(/[\\/]/).map(encodeURIComponent).join('/')}`;
    const merged = new Map();
    try {
      for (const vp of QA_VIEWPORTS) {
        const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: vp.w >= 1024 ? 1 : 2 });
        const page = await ctx.newPage();
        await page.goto(url, { waitUntil: 'networkidle' });
        /* walk the page once so lazy and scroll-revealed images get their chance to load */
        await page.evaluate(async () => {
          const step = innerHeight * 0.8;
          for (let y = 0; y < document.documentElement.scrollHeight; y += step) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); }
          scrollTo(0, 0);
        });
        await page.waitForTimeout(250);
        const f = await auditImages({ page, projectRoot: root, manifest: stat.manifest, label: vp.label });
        for (const x of f) {
          const key = `${x.rule}¦${x.location}`;
          if (merged.has(key)) merged.get(key).evidence += ` | ${x.evidence}`; else merged.set(key, { ...x });
        }
        for (const d of f.documented) if (!renderedDocumented.some((o) => o.rule === d.rule && o.location === d.location)) renderedDocumented.push(d);
        await ctx.close();
      }
    } finally {
      await browser.close();
      await srv.close();
    }
    rendered = [...merged.values()];
  }
}

const all = [...stat.findings, ...rendered];
const documented = [...stat.documented, ...renderedDocumented];
if (renderError) all.push({ severity: 'error', rule: 'image.page-missing', message: 'The page to audit was not found.', evidence: renderError, location: pageArg, fix: 'Pass --page as a path relative to the project root.' });

if (json) {
  console.log(JSON.stringify({
    project: root, manifest: manifestPath, page: pageArg || null,
    viewports: pageArg ? QA_VIEWPORTS.map((v) => v.label) : [],
    errors: errorsOf(all).length, warnings: warningsOf(all).length,
    findings: all, documented,
  }, null, 2));
} else {
  printFindings(stat.findings, { title: `Image manifest — ${root} › ${relative(root, manifestPath).split('\\').join('/')}` });
  if (pageArg) printFindings(renderError ? all.slice(stat.findings.length) : rendered, { title: `Rendered images — ${pageArg} at ${QA_VIEWPORTS.map((v) => v.w).join(' / ')}` });
  if (documented.length) {
    console.log('\nDocumented exceptions');
    for (const d of documented) console.log(`  documented exception [${d.rule}] ${d.message}\n          at:       ${d.location}\n          reason:   ${d.reason}`);
  }
}
process.exit(exitCodeOf(all));
