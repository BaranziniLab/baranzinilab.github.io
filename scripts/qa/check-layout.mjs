#!/usr/bin/env node
// Layout QA: for each route x width, reports
//   horizontal-overflow   document wider than the viewport
//   wider-than-viewport   elements poking out of the viewport (not clipped by a scroller)
//   overlapping-text      two unrelated visible text boxes intersecting by more than 2px
//   clipped-text          text cut off by overflow:hidden/clip (no ellipsis, no line-clamp)
//   clipped-placeholder   an input's placeholder wider than its content box, with no text-overflow: ellipsis
//   broken-image          a visible <img> that failed to load
//   small-tap-target      targets under 24x24px without 24px clear space (only at widths <= 480)
//   console-error / page-error
//   http-error            any response >= 400 (404s included)
//   missing-asset         an image/font/script/style request answered with HTML (SPA fallback = file missing)
//   request-failed        network failure (aborted requests ignored)
//   redirect-mismatch     (routes.json "redirects" with --redirects) landed somewhere else
// Exit code 1 if any issue is found.
//
//   node scripts/qa/check-layout.mjs --base http://localhost:4173 --routes /,/about --widths 1440,390
//   node scripts/qa/check-layout.mjs --all --json qa-output/layout.json
//   node scripts/qa/check-layout.mjs --routes / --widths 390 --action menu     (check the open menu)
//   node scripts/qa/check-layout.mjs --all --redirects                         (also verify legacy redirects)
// Options: --json <file> (write the JSON report; "-" prints JSON to stdout and the summary to stderr),
//          --height 900, --action <see screenshot.mjs>, --ignore type1,type2 (skip issue types),
//          --quiet (only the summary), --any-server (skip the check that a local --base serves this
//          folder's dist/; see checkServer in lib.mjs).
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { analyzePage } from './analyze.js';
import { checkServer, ensureDir, gotoAndSettle, launch, loadRouteFile, newContext, parseArgs, performAction, resolveRoutes, resolveWidths } from './lib.mjs';

const args = parseArgs();
const base = String(args.base || 'http://localhost:4173').replace(/\/$/, '');
const routes = resolveRoutes(args);
const widths = resolveWidths(args);
const height = parseInt(args.height || '900', 10);
const action = args.action && args.action !== true ? String(args.action) : null;
const ignore = new Set(String(args.ignore || '').split(',').filter(Boolean));
const jsonTarget = args.json && args.json !== true ? String(args.json) : null;
const log = jsonTarget === '-' ? (...a) => console.error(...a) : (...a) => console.log(...a);
const origin = new URL(base).origin;

await checkServer(base, args);
const browser = await launch();
const results = [];

for (const width of widths) {
  const context = await newContext(browser, width, height);
  for (const route of routes) {
    const page = await context.newPage();
    const issues = [];
    const add = (issue) => {
      if (!ignore.has(issue.type)) issues.push(issue);
    };
    page.on('console', (msg) => {
      if (msg.type() === 'error') add({ type: 'console-error', detail: msg.text().slice(0, 300) });
    });
    page.on('pageerror', (err) => add({ type: 'page-error', detail: String(err.message || err).slice(0, 300) }));
    page.on('requestfailed', (req) => {
      const f = req.failure()?.errorText || '';
      if (/ERR_ABORTED|NS_BINDING_ABORTED/.test(f)) return;
      add({ type: 'request-failed', detail: `${f} ${req.url()}` });
    });
    page.on('response', (res) => {
      const req = res.request();
      const status = res.status();
      if (status >= 400) {
        add({ type: 'http-error', detail: `${status} ${res.url()}` });
        return;
      }
      const kind = req.resourceType();
      const type = res.headers()['content-type'] || '';
      if (['image', 'font', 'script', 'stylesheet', 'media'].includes(kind) && type.includes('text/html') && res.url().startsWith(origin)) {
        add({ type: 'missing-asset', detail: `${kind} ${res.url()} (server answered with the SPA page: file not found)` });
      }
    });

    const url = base + route;
    const response = await gotoAndSettle(page, url);
    try {
      if (action) {
        await performAction(page, action);
        await page.waitForTimeout(200);
      }
      const report = await page.evaluate(analyzePage, { checkTapTargets: width <= 480 });
      report.issues.forEach(add);
      results.push({ route, width, url, status: response?.status() ?? null, finalUrl: page.url(), height: report.height, issues });
    } catch (err) {
      add({ type: 'page-error', detail: `analysis failed: ${err.message.split('\n')[0]}` });
      results.push({ route, width, url, status: response?.status() ?? null, finalUrl: page.url(), issues });
    }
    await page.close();
  }
  await context.close();
}

// Legacy redirects: each key must land on its value (null = any non-404 page).
if (args.redirects) {
  const file = loadRouteFile();
  const context = await newContext(browser, 1280, height);
  for (const [from, expected] of Object.entries(file.redirects || {})) {
    const page = await context.newPage();
    await gotoAndSettle(page, base + from);
    const landed = page.url().replace(origin, '');
    const notFound = await page.locator('.not-found-page').count();
    const ok = expected ? landed.replace(/\/$/, '') === new URL(base + expected).href.replace(origin, '').replace(/\/$/, '') : !notFound && landed !== from;
    results.push({
      route: from,
      width: 1280,
      url: base + from,
      finalUrl: page.url(),
      issues: ok ? [] : [{ type: 'redirect-mismatch', detail: `expected ${expected ?? 'a redirect'}, landed on ${landed}${notFound ? ' (404 page)' : ''}` }],
    });
    await page.close();
  }
  await context.close();
}

await browser.close();

// Report.
const byType = {};
let total = 0;
for (const r of results) {
  for (const i of r.issues) {
    byType[i.type] = (byType[i.type] || 0) + 1;
    total++;
  }
}
const summary = { checked: results.length, issues: total, byType };
const report = { base, generatedAt: new Date().toISOString(), widths, action, summary, results };

if (!args.quiet) {
  for (const r of results) {
    const head = `${r.issues.length ? 'FAIL' : 'ok  '} ${r.route} @${r.width}${r.issues.length ? `  (${r.issues.length})` : ''}`;
    log(head);
    for (const i of r.issues.slice(0, 25)) {
      log(`     - ${i.type}: ${[i.element, i.other && `vs ${i.other}`, i.detail, i.text && `“${i.text}”`].filter(Boolean).join(' | ')}`);
    }
    if (r.issues.length > 25) log(`     … ${r.issues.length - 25} more`);
  }
}
log(`\n${total ? 'FAIL' : 'PASS'}: ${total} issue(s) across ${results.length} page/width checks`, total ? JSON.stringify(byType) : '');

if (jsonTarget === '-') {
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
} else if (jsonTarget) {
  const file = resolve(jsonTarget);
  ensureDir(resolve(file, '..'));
  writeFileSync(file, JSON.stringify(report, null, 2));
  log(`JSON report: ${file}`);
}
process.exit(total ? 1 : 0);
