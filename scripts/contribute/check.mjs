#!/usr/bin/env node
// Readiness check for contributing to the Baranzini Lab website, in plain language.
//
//   npm run contribute:check          (or: node scripts/contribute/check.mjs)
//
// Checks Node.js and npm, Git and the Git name and email, the GitHub CLI and its sign-in, the
// copy's remotes and write access (or a fork), the current branch, the project packages, a browser
// for the QA checks (Google Chrome, or Playwright's Chromium), and the site data: every
// src/data/*.json file parses, keeps the house format (2-space indent, UTF-8, final newline), and
// every "/images/..." or "/files/..." path in it exists under public/. Python 3 (publications) and
// ImageMagick (pictures) are reported as optional.
//
// Uses only Node's standard library (Playwright is loaded only if installed), changes nothing, and
// never prints credentials. Exit code 1 while something required is missing or needs a fix.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');
const UPSTREAM = 'BaranziniLab/baranzinilab.github.io';
const WIN = process.platform === 'win32';

/** Run a command; never throws. On Windows, npm and npx are .cmd files and need a shell. */
function run(cmd, args = [], { cwd = ROOT, timeout = 30000 } = {}) {
  const shell = WIN && /^(npm|npx)$/.test(cmd);
  try {
    const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', timeout, shell, windowsHide: true });
    if (r.error) return { ok: false, code: null, out: '', err: String(r.error.message || r.error) };
    return { ok: r.status === 0, code: r.status, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() };
  } catch (err) {
    return { ok: false, code: null, out: '', err: String(err?.message || err) };
  }
}

const rows = [];
const steps = [];
/** status: OK | MISSING (a required tool) | FIX (something to put right) | NOTE | OPTIONAL */
function report(status, label, detail, step) {
  rows.push({ status, label, detail });
  if (step && (status === 'MISSING' || status === 'FIX')) steps.push(step);
}

const setupCommand = WIN
  ? 'powershell -NoProfile -ExecutionPolicy Bypass -File scripts\\contribute\\setup.ps1'
  : 'bash scripts/contribute/setup.sh';

// ---------------------------------------------------------------- Node.js and npm
function nodeVersionOk(version) {
  const [major, minor] = String(version).replace(/^v/, '').split('.').map(Number);
  return (major === 20 && minor >= 19) || (major === 22 && minor >= 12) || major > 22;
}
const nodeVersion = process.versions.node;
if (nodeVersionOk(nodeVersion)) report('OK', 'Node.js', `v${nodeVersion}`);
else
  report(
    'MISSING',
    'Node.js',
    `v${nodeVersion} is too old (the site needs 20.19+ or 22.12+; the deploy uses 22)`,
    `Install Node.js 22: run ${setupCommand}, then open a new terminal.`,
  );

const npm = run('npm', ['--version']);
if (npm.ok) report('OK', 'npm', npm.out);
else report('MISSING', 'npm', 'not found (it comes with Node.js)', `Install Node.js 22 (it includes npm): run ${setupCommand}.`);

// ---------------------------------------------------------------- Git
const git = run('git', ['--version']);
const hasGit = git.ok;
if (hasGit) report('OK', 'Git', git.out.replace(/^git version\s*/, ''));
else report('MISSING', 'Git', 'not found', `Install Git: run ${setupCommand}.`);

if (hasGit) {
  const name = run('git', ['config', 'user.name']).out;
  const email = run('git', ['config', 'user.email']).out;
  if (name && email) report('OK', 'Git name and email', `${name} <${email}>`);
  else
    report(
      'FIX',
      'Git name and email',
      `${name ? '' : 'name '}${!name && !email ? 'and ' : ''}${email ? '' : 'email '}not set`,
      'Ask the person for the name and email to show on their changes, then run: git config --global user.name "Their Name" and git config --global user.email "their@email". For a private address, use <id>+<login>@users.noreply.github.com with the values of gh api user --jq .id and gh api user --jq .login',
    );
}

// ---------------------------------------------------------------- This copy of the website
let inRepo = false;
let pkgName = null;
try {
  pkgName = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).name;
} catch {
  /* not readable */
}
if (hasGit) {
  const top = run('git', ['rev-parse', '--show-toplevel']);
  inRepo = top.ok && pkgName === 'baranzini-lab-website';
}
if (inRepo) report('OK', 'Website folder', ROOT);
else
  report(
    'FIX',
    'Website folder',
    `${ROOT} is not a Git copy of the website`,
    `Get the code: gh repo clone ${UPSTREAM} (or fork it, see the skill's Step 2), then run this check inside that folder.`,
  );

/** "https://x@github.com/Owner/Repo.git" -> "owner/repo" (credentials dropped), or null. */
function repoOf(url) {
  const m = /github\.com[:/]+([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i.exec(String(url || '').trim());
  return m ? `${m[1]}/${m[2]}` : null;
}
const remotes = {};
if (inRepo) {
  for (const line of run('git', ['remote', '-v']).out.split('\n')) {
    const [remote, url, kind] = line.split(/\s+/);
    if (remote && kind === '(push)') remotes[remote] = repoOf(url);
  }
}
const lower = (s) => String(s || '').toLowerCase();
const originIsUpstream = lower(remotes.origin) === lower(UPSTREAM);
const upstreamIsUpstream = lower(remotes.upstream) === lower(UPSTREAM);
const forkMode = Boolean(remotes.origin) && !originIsUpstream && upstreamIsUpstream;

if (inRepo) {
  if (originIsUpstream) report('OK', 'Remote', `origin = ${UPSTREAM}`);
  else if (forkMode) report('OK', 'Remote', `origin = ${remotes.origin} (your fork), upstream = ${UPSTREAM}`);
  else
    report(
      'FIX',
      'Remote',
      `origin = ${remotes.origin || 'none'}, upstream = ${remotes.upstream || 'none'}`,
      `Point the copy at the lab's repository: git remote add upstream https://github.com/${UPSTREAM}.git (if you work from a fork), or clone it again with gh repo clone ${UPSTREAM}.`,
    );
}

// ---------------------------------------------------------------- GitHub CLI, sign-in, access
const gh = run('gh', ['--version']);
let login = null;
if (!gh.ok) report('MISSING', 'GitHub CLI (gh)', 'not found', `Install the GitHub CLI: run ${setupCommand}.`);
else {
  const version = (/gh version (\S+)/.exec(gh.out) || [])[1] || gh.out.split('\n')[0];
  const attach = run('gh', ['pr', 'create', '--help']).out.includes('--attach');
  report('OK', 'GitHub CLI (gh)', `${version}${attach ? '' : ' (no --attach: describe screenshots in words)'}`);
  const auth = run('gh', ['auth', 'status'], { timeout: 20000 });
  if (auth.ok) {
    login = run('gh', ['api', 'user', '--jq', '.login'], { timeout: 20000 }).out || null;
    report('OK', 'GitHub sign-in', login ? `signed in as ${login}` : 'signed in');
  } else
    report(
      'FIX',
      'GitHub sign-in',
      'not signed in',
      'Sign in to GitHub: run gh auth login --web --git-protocol https, give the person the one-time code, and let them finish in the browser. Then run gh auth setup-git.',
    );
}

if (login) {
  const push = run('gh', ['api', `repos/${UPSTREAM}`, '--jq', '.permissions.push'], { timeout: 20000 });
  const canPush = push.ok && push.out === 'true';
  if (!push.ok) report('NOTE', 'Access', `could not read ${UPSTREAM} (${push.err.split('\n')[0] || 'no answer'})`);
  else if (canPush) {
    if (!inRepo || originIsUpstream) report('OK', 'Access', `${login} can push branches to ${UPSTREAM} (open the pull request from a branch)`);
    else report('OK', 'Access', `${login} can push to ${UPSTREAM}; this copy pushes to ${remotes.origin}`);
  } else if (forkMode) report('OK', 'Access', `no write access to ${UPSTREAM}: push to your fork ${remotes.origin}`);
  else
    report(
      'FIX',
      'Access',
      `${login} cannot push to ${UPSTREAM}`,
      inRepo
        ? 'Make a fork and push there: gh repo fork --remote=true (origin becomes your fork, upstream the lab).'
        : `Fork and clone: gh repo fork ${UPSTREAM} --clone --default-branch-only`,
    );
}

// ---------------------------------------------------------------- Branch and working tree
if (inRepo) {
  const branch = run('git', ['branch', '--show-current']).out;
  const changed = run('git', ['status', '--porcelain']).out.split('\n').filter(Boolean).length;
  const dirty = changed ? `, ${changed} changed file${changed === 1 ? '' : 's'}` : ', no changes yet';
  if (branch === 'main' || branch === 'master')
    report(
      changed ? 'FIX' : 'NOTE',
      'Branch',
      `${branch}${dirty}`,
      'Make a branch before committing: git switch -c contrib/<short-description>. Never commit to main.',
    );
  else report('OK', 'Branch', `${branch || '(detached)'}${dirty}`);
}

// ---------------------------------------------------------------- Project packages
const lockFile = join(ROOT, 'package-lock.json');
const installed = join(ROOT, 'node_modules', '.package-lock.json');
let packagesOk = false;
if (existsSync(installed)) {
  packagesOk = !existsSync(lockFile) || statSync(installed).mtimeMs >= statSync(lockFile).mtimeMs;
  if (packagesOk) report('OK', 'Project packages', 'installed');
  else report('FIX', 'Project packages', 'older than package-lock.json', 'Update the project packages: npm ci');
} else report('FIX', 'Project packages', 'not installed', 'Install the project packages: npm ci');

// ---------------------------------------------------------------- Browser for the QA checks
const browserFix = `Install a browser for the checks: npx playwright install${process.platform === 'linux' ? ' --with-deps' : ''} chromium (or install Google Chrome).`;
if (packagesOk || existsSync(join(ROOT, 'node_modules', 'playwright'))) {
  let chromium = null;
  try {
    const entry = join(ROOT, 'node_modules', 'playwright', 'index.mjs');
    ({ chromium } = await import(pathToFileURL(entry).href));
  } catch {
    chromium = null;
  }
  const tryLaunch = async (options) => {
    try {
      const browser = await chromium.launch({ timeout: 30000, ...options });
      await browser.close();
      return true;
    } catch {
      return false;
    }
  };
  if (!chromium) report('FIX', 'Browser for checks', 'Playwright is not installed', 'Install the project packages: npm ci');
  else if (await tryLaunch({ channel: 'chrome' })) report('OK', 'Browser for checks', 'Google Chrome');
  else if (await tryLaunch({})) report('OK', 'Browser for checks', "Playwright's Chromium (Google Chrome not found)");
  else report('MISSING', 'Browser for checks', 'neither Google Chrome nor Playwright\'s Chromium starts', browserFix);
} else report('NOTE', 'Browser for checks', 'checked after the project packages are installed');

// ---------------------------------------------------------------- Site data
function collectAssets(value, out) {
  if (typeof value === 'string') {
    if (/^\/(images|files)\//.test(value)) out.add(value);
    for (const m of value.matchAll(/(?:src|href)\s*=\s*["'](\/(?:images|files)\/[^"']+)["']/gi)) out.add(m[1]);
  } else if (Array.isArray(value)) value.forEach((v) => collectAssets(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => collectAssets(v, out));
  return out;
}

const DISPLAY_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** "2026-12-05" -> "December 05, 2026" (the news data keeps a two-digit day). */
function displayDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  return m ? `${DISPLAY_MONTHS[Number(m[2]) - 1]} ${m[3]}, ${m[1]}` : null;
}

const dataDir = join(ROOT, 'src', 'data');
const problems = [];
const data = {};
if (existsSync(dataDir)) {
  for (const file of readdirSync(dataDir).filter((f) => f.endsWith('.json')).sort()) {
    const text = readFileSync(join(dataDir, file), 'utf8').replace(/\r\n/g, '\n');
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      problems.push(`src/data/${file} is not valid JSON: ${err.message}`);
      continue;
    }
    data[file] = parsed;
    if (JSON.stringify(parsed, null, 2) + '\n' !== text)
      problems.push(`src/data/${file} lost the house format (2-space indent, UTF-8 characters, newline at the end)`);
    for (const asset of collectAssets(parsed, new Set())) {
      let rel = asset.replace(/[?#].*$/, '');
      try {
        rel = decodeURI(rel);
      } catch {
        /* keep as is */
      }
      if (!existsSync(join(ROOT, 'public', rel))) problems.push(`src/data/${file} uses ${asset}, but public${rel} does not exist`);
    }
  }
  const lists = { 'news.json': '/news/', 'people.json': '/people/', 'alumni.json': '/alumni/', 'jobs.json': '/openings/' };
  for (const [file, base] of Object.entries(lists)) {
    const items = data[file];
    if (!Array.isArray(items)) continue;
    const seen = new Set();
    for (const item of items) {
      if (!item?.slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug)) problems.push(`${file}: "${item?.slug}" is not a lowercase-hyphen slug`);
      if (item?.route !== `${base}${item?.slug}`) problems.push(`${file}: ${item?.slug} has route "${item?.route}", expected "${base}${item?.slug}"`);
      if (seen.has(item?.slug)) problems.push(`${file}: the slug ${item?.slug} is used twice`);
      seen.add(item?.slug);
    }
  }
  if (Array.isArray(data['news.json'])) {
    data['news.json'].forEach((item, i, all) => {
      const expected = displayDate(item.date);
      if (!expected) problems.push(`news.json: ${item.slug} has date "${item.date}", expected YYYY-MM-DD`);
      else if (item.dateDisplay !== expected) problems.push(`news.json: ${item.slug} has dateDisplay "${item.dateDisplay}", expected "${expected}"`);
      if (i && String(all[i - 1].date) < String(item.date)) problems.push(`news.json: ${item.slug} is newer than the item above it (the list is newest first)`);
    });
  }
  if (problems.length) {
    report('FIX', 'Site data', `${problems.length} problem${problems.length === 1 ? '' : 's'}:`, 'Fix the site data problems listed above, then run this check again.');
    problems.slice(0, 25).forEach((p) => rows.push({ status: '', label: '', detail: `- ${p}` }));
    if (problems.length > 25) rows.push({ status: '', label: '', detail: `- and ${problems.length - 25} more` });
  } else report('OK', 'Site data', 'valid JSON, house format, every image and file present');
} else report('NOTE', 'Site data', 'src/data not found (not inside the website folder)');

// ---------------------------------------------------------------- Optional tools
const python = WIN ? run('py', ['-3', '--version']) : run('python3', ['--version']);
if (python.ok) report('OK', 'Python 3 (publications)', (python.out || python.err).replace(/^Python\s*/, ''));
else report('OPTIONAL', 'Python 3 (publications)', `not found; only needed to add publications (${WIN ? 'winget install --id Python.Python.3.13 -e' : 'see setup --with-python'})`);

let magick = run('magick', ['-version']);
if (!magick.ok && !WIN) magick = run('convert', ['-version']);
if (magick.ok) report('OK', 'ImageMagick (pictures)', (/ImageMagick (\S+)/.exec(magick.out) || [])[1] || 'installed');
else report('OPTIONAL', 'ImageMagick (pictures)', 'not found; needed to prepare pictures (setup --with-images)');

// ---------------------------------------------------------------- Report
const width = Math.max(...rows.map((r) => r.label.length), 10);
console.log('\nBaranzini Lab website: contributor check\n');
for (const r of rows) {
  if (!r.status && !r.label) console.log(`  ${' '.repeat(8)} ${' '.repeat(width)}  ${r.detail}`);
  else console.log(`  ${r.status.padEnd(8)} ${r.label.padEnd(width)}  ${r.detail}`);
}
console.log('');
if (steps.length) {
  console.log('Next steps:');
  steps.forEach((s, i) => console.log(`  ${i + 1}. ${s}`));
  console.log('');
  process.exitCode = 1;
} else {
  console.log('Everything needed is ready. Describe the change, and work on a branch named contrib/<short-description>.\n');
}
