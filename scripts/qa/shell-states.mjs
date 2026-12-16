#!/usr/bin/env node
// Screenshots of the interactive shell states that full-page captures cannot show:
// desktop dropdowns open (click and hover), the sticky header after scrolling, keyboard focus,
// and the mobile menu open (with the current section expanded).
//
//   node scripts/qa/shell-states.mjs --base http://localhost:4173 --out qa-output/states
// Options: --route /research/genetics (page to use; default /research/genetics)
import { resolve } from 'node:path';
import { checkServer, ensureDir, gotoAndSettle, launch, newContext, parseArgs, performAction, routeSlug } from './lib.mjs';

const args = parseArgs();
const base = String(args.base || 'http://localhost:4173').replace(/\/$/, '');
const out = ensureDir(resolve(String(args.out || 'qa-output/states')));
const route = String(args.route || '/research/genetics');

const STATES = [
  { width: 1440, action: 'dropdown:About Us', name: 'dropdown-about' },
  { width: 1440, action: 'hover:Resources', name: 'dropdown-resources-hover' },
  { width: 1024, action: 'dropdown:Research', name: 'dropdown-research' },
  { width: 1440, action: 'scroll:700', name: 'sticky' },
  { width: 1440, action: 'focus:3', name: 'focus' },
  { width: 768, action: 'menu', name: 'menu' },
  { width: 390, action: 'menu', name: 'menu' },
  { width: 390, action: 'scroll:500', name: 'sticky' },
];

await checkServer(base, args);
const browser = await launch();
for (const s of STATES) {
  const context = await newContext(browser, s.width, 900);
  const page = await context.newPage();
  await gotoAndSettle(page, base + route);
  try {
    await performAction(page, s.action);
    const file = resolve(out, `${routeSlug(route)}@${s.width}--${s.name}.png`);
    await page.screenshot({ path: file, fullPage: false });
    console.log(`ok  ${s.name} @${s.width} -> ${file}`);
  } catch (err) {
    console.error(`ERR ${s.name} @${s.width}: ${err.message.split('\n')[0]}`);
  }
  await context.close();
}
await browser.close();
