// Shared helpers for the QA scripts (screenshot.mjs, check-layout.mjs, shell-states.mjs).
// Uses the system Chrome through Playwright (channel: 'chrome'), or Playwright's own Chromium when Chrome
// is not installed (`npx playwright install chromium`).
import { existsSync, readFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

export const HERE = dirname(fileURLToPath(import.meta.url));
const DIST_INDEX = resolve(HERE, '..', '..', 'dist', 'index.html');

/** The hashed /assets/ files an index.html loads: a fingerprint of one build (same as serve.mjs). */
function buildFingerprint(html) {
  return [...String(html).matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)]
    .map((m) => m[1])
    .sort()
    .join(' ');
}

/**
 * For a local --base, make sure the server answers and serves this folder's build (dist/), so a
 * check never reports PASS for another program on the same port or for an old build. A Vite
 * development server is accepted with a note. Remote bases (the live site) are not checked.
 * --any-server skips the check. Exits with code 2 when the server is wrong or silent.
 */
export async function checkServer(base, args = {}) {
  if (args['any-server']) return;
  let host;
  try {
    host = new URL(base).hostname;
  } catch {
    console.error(`--base ${base} is not a web address, such as http://localhost:4173`);
    process.exit(2);
  }
  if (!['localhost', '127.0.0.1', '[::1]'].includes(host) && !host.endsWith('.localhost')) return;
  let html = null;
  try {
    const res = await fetch(`${base}/`, { signal: AbortSignal.timeout(10000) });
    if (res.status < 400) html = await res.text();
  } catch {
    html = null;
  }
  if (html === null) {
    console.error(
      [
        `Nothing serves the site at ${base}/.`,
        'Start this folder\'s QA server first, and use the address on its READY line:',
        '  npm run serve:qa -- --port auto',
      ].join('\n'),
    );
    process.exit(2);
  }
  if (html.includes('/@vite/client')) {
    console.error(`Note: ${base} is a development server, so the checks test the source files, not the build.`);
    return;
  }
  if (!existsSync(DIST_INDEX)) return;
  const want = buildFingerprint(readFileSync(DIST_INDEX, 'utf8'));
  if (want && buildFingerprint(html) !== want) {
    console.error(
      [
        `The server at ${base} is not serving this folder's build (${dirname(DIST_INDEX)}).`,
        'Another program may be using the port, or the server was started from another folder.',
        'Start this folder\'s QA server on a free port, and use the address on its READY line:',
        '  npm run serve:qa -- --port auto',
        '(Add --any-server to check that server anyway.)',
      ].join('\n'),
    );
    process.exit(2);
  }
}

/** --key value / --key=value / --flag parsing. Repeated keys collect into arrays. */
export function parseArgs(argv = process.argv.slice(2)) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      out._.push(a);
      continue;
    }
    let [k, v] = a.slice(2).split(/=(.*)/s);
    if (v === undefined) {
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        v = next;
        i++;
      } else v = true;
    }
    if (out[k] !== undefined) out[k] = [].concat(out[k], v);
    else out[k] = v;
  }
  return out;
}

export function loadRouteFile() {
  return JSON.parse(readFileSync(resolve(HERE, 'routes.json'), 'utf8'));
}

/** Routes from --routes a,b,c or --all (routes.json static + dynamic samples + extra). */
export function resolveRoutes(args) {
  if (args.all) {
    const file = loadRouteFile();
    const dynamic = Object.values(file.dynamic || {}).flat();
    return [...new Set([...(file.static || []), ...dynamic, ...(file.extra || [])])];
  }
  const list = [].concat(args.routes || '/').flatMap((r) => String(r).split(','));
  return list.map((r) => r.trim()).filter(Boolean);
}

export function resolveWidths(args, fallback = '1440,1024,768,390') {
  return String(args.widths || fallback)
    .split(',')
    .map((w) => parseInt(w, 10))
    .filter((w) => w > 0);
}

/** "/" -> "home", "/research/genetics" -> "research-genetics", "/search?q=x" -> "search-q-x". */
export function routeSlug(route) {
  if (route === '/' || route === '') return 'home';
  return (
    route
      .replace(/^\/+|\/+$/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'home'
  );
}

export function ensureDir(dir) {
  mkdirSync(dir, { recursive: true });
  return dir;
}

/**
 * The system Chrome first (channel "chrome"). When it is not installed, Playwright's own Chromium
 * (`npx playwright install chromium`), so contributors without Chrome can still run the checks.
 */
export async function launch() {
  let chromeError;
  try {
    return await chromium.launch({ channel: 'chrome' });
  } catch (err) {
    chromeError = err;
  }
  try {
    const browser = await chromium.launch();
    console.error("Google Chrome was not found, so the checks use Playwright's Chromium.");
    return browser;
  } catch (err) {
    const firstLine = (e) => String(e?.message || e).split('\n')[0];
    console.error(
      [
        'Could not start a browser for the checks.',
        `  Google Chrome (channel "chrome"): ${firstLine(chromeError)}`,
        `  Playwright's Chromium: ${firstLine(err)}`,
        'Install Google Chrome, or run: npx playwright install chromium',
        '(on Linux: npx playwright install --with-deps chromium)',
      ].join('\n'),
    );
    throw chromeError;
  }
}

/** A context with reduced motion (reveals render at rest) and no device scale surprises. */
export async function newContext(browser, width, height = 900) {
  return browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
    isMobile: false,
    hasTouch: false,
  });
}

/**
 * Navigate and wait until the page is visually complete: network idle, fonts loaded,
 * lazy images forced to load and decoded.
 */
export async function gotoAndSettle(page, url, { timeout = 45000 } = {}) {
  let response = null;
  try {
    response = await page.goto(url, { waitUntil: 'networkidle', timeout });
  } catch (err) {
    console.error(`  ! navigation to ${url}: ${err.message.split('\n')[0]}`);
  }
  await settle(page);
  return response;
}

export async function settle(page, { timeout = 20000 } = {}) {
  try {
    await page.evaluate(async (ms) => {
      const deadline = Date.now() + ms;
      await document.fonts.ready;
      // Lazy images below the fold would never load in a full-page capture: load them now.
      document.querySelectorAll('img[loading="lazy"]').forEach((img) => {
        img.loading = 'eager';
      });
      const pending = () => [...document.images].filter((img) => !img.complete);
      while (pending().length && Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 100));
      }
      await Promise.all(
        [...document.images].filter((i) => i.complete && i.naturalWidth > 0).map((i) => i.decode().catch(() => {})),
      );
    }, timeout);
  } catch {
    /* page navigated or closed */
  }
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(150);
}

/** Interactions the screenshot script can perform before capturing (see DESIGN.md). */
export async function performAction(page, action) {
  if (!action) return;
  const [name, arg] = String(action).split(/:(.*)/s);
  if (name === 'menu') {
    await page.click('.site-header__menu-btn');
    await page.waitForTimeout(450);
  } else if (name === 'dropdown') {
    const label = arg || 'About Us';
    const trigger = page.locator('.main-nav__trigger', { hasText: label }).first();
    await trigger.click();
    await page.waitForTimeout(350);
  } else if (name === 'hover') {
    const label = arg || 'About Us';
    await page.locator('.main-nav__trigger', { hasText: label }).first().hover();
    await page.waitForTimeout(350);
  } else if (name === 'scroll') {
    const y = parseInt(arg || '600', 10);
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(450);
  } else if (name === 'focus') {
    // Tab N times to show the focus ring: focus:5
    const n = parseInt(arg || '1', 10);
    for (let i = 0; i < n; i++) await page.keyboard.press('Tab');
    await page.waitForTimeout(200);
  } else {
    throw new Error(`Unknown --action "${action}". Use menu | dropdown:<Label> | hover:<Label> | scroll:<px> | focus:<n>`);
  }
}
