#!/usr/bin/env node
// Full-page screenshots of routes at several widths.
//
//   node scripts/qa/screenshot.mjs --base http://localhost:4173 --out qa-output/shots \
//        --widths 1440,1024,768,390 --routes /,/about,/research/genetics
//   node scripts/qa/screenshot.mjs --all                    # every route in scripts/qa/routes.json
//   node scripts/qa/screenshot.mjs --routes /about --widths 1440 --action dropdown:Research
//   node scripts/qa/screenshot.mjs --routes / --widths 390 --action menu
//
// Files: <out>/<route-slug>@<width>.png (with an action: <route-slug>@<width>--<action>.png;
// action shots capture the viewport, not the full page, unless --full is passed).
// Options: --height 900 (viewport height), --full / --no-full, --action menu|dropdown:<Label>|hover:<Label>|scroll:<px>|focus:<n>,
//          --any-server (skip the check that a local --base serves this folder's dist/; see checkServer in lib.mjs)
import { resolve } from 'node:path';
import { checkServer, ensureDir, gotoAndSettle, launch, newContext, parseArgs, performAction, resolveRoutes, resolveWidths, routeSlug } from './lib.mjs';

const args = parseArgs();
const base = String(args.base || 'http://localhost:4173').replace(/\/$/, '');
const out = ensureDir(resolve(String(args.out || 'qa-output/shots')));
const routes = resolveRoutes(args);
const widths = resolveWidths(args);
const height = parseInt(args.height || '900', 10);
const action = args.action && args.action !== true ? String(args.action) : null;
const fullPage = args['no-full'] ? false : args.full ? true : !action;

await checkServer(base, args);
const browser = await launch();
let failures = 0;
for (const width of widths) {
  const context = await newContext(browser, width, height);
  for (const route of routes) {
    const page = await context.newPage();
    const url = base + route;
    const response = await gotoAndSettle(page, url);
    try {
      if (action) await performAction(page, action);
      const suffix = action ? `--${action.replace(/[^a-zA-Z0-9]+/g, '-')}` : '';
      const file = resolve(out, `${routeSlug(route)}@${width}${suffix}.png`);
      await page.screenshot({ path: file, fullPage });
      console.log(`ok  ${String(response?.status() ?? '---')}  ${route} @${width} -> ${file}`);
    } catch (err) {
      failures++;
      console.error(`ERR ${route} @${width}: ${err.message.split('\n')[0]}`);
    }
    await page.close();
  }
  await context.close();
}
await browser.close();
process.exit(failures ? 1 : 0);
