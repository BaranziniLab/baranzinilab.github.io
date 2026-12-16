#!/usr/bin/env node
// Start a local server for the QA scripts (the production build) or for a person to look at (the
// development server), on a port that nothing else uses, and stop it again.
//
//   npm run serve:qa                     build, then serve dist/ at http://localhost:4173/
//   npm run serve:qa -- --port 4180      the same on another port
//   npm run serve:qa -- --port auto      the same on the first free port from 4173 up
//   npm run serve:qa -- --no-build       serve the dist/ that is already there
//   npm run serve:dev                    the development server (reloads on every edit), on the
//                                        first free port from 5173 up (--port works here too)
//   npm run serve:stop                   stop the servers this script started from this folder
//
// Before it starts a server, it makes sure nothing answers on the port yet, so the QA scripts never
// test another program's site. Once the server answers (and, for the build, serves this folder's
// dist/), it prints one line, the address second:
//   READY http://localhost:4173/ (build, for the QA scripts)
//   READY http://localhost:5173/ (development server, to look at)
// and records the server in qa-output/servers/, which --stop reads to stop only these servers. If it
// cannot start, it prints a line starting with FAILED and exits with code 1.
//
// A running build server serves each new `npm run build` as soon as it finishes: no restart needed.
// When a server of the same kind from this folder is already running, serve:qa builds and reuses it
// (and serve:dev reuses it), printing its READY line. Servers start with Vite's --bypass-lock, so
// they run beside another person's or agent's server for the same folder (DESIGN.md section 7);
// builds keep Vite's lock, so two builds never write dist/ at once.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const VITE = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
const STATE_DIR = join(ROOT, 'qa-output', 'servers');
const DIST_INDEX = join(ROOT, 'dist', 'index.html');
// The same base path as vite.config.js.
const BASE = (process.env.BASE_PATH || '/').replace(/^\/*/, '/').replace(/\/*$/, '/');

// ------------------------------------------------------------------ options
const argv = process.argv.slice(2);
const opts = { dev: false, build: true, stop: false, port: null };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--dev') opts.dev = true;
  else if (a === '--no-build') opts.build = false;
  else if (a === '--stop') opts.stop = true;
  else if (a === '--port') opts.port = argv[++i];
  else if (a.startsWith('--port=')) opts.port = a.slice('--port='.length);
  else if (a === '-h' || a === '--help') {
    const text = readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n');
    console.log(text.slice(1, text.findIndex((l) => l.startsWith('import'))).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
    process.exit(0);
  } else {
    console.log(`FAILED unknown option ${a} (use --port <number|auto>, --dev, --no-build, --stop or --help)`);
    process.exit(64);
  }
}
const KIND = opts.dev ? 'dev' : 'qa';
const LABEL = opts.dev ? 'development server, to look at' : 'build, for the QA scripts';
const FIRST_PORT = opts.dev ? 5173 : 4173;
const portOption = String(opts.port ?? (opts.dev ? 'auto' : FIRST_PORT));
if (portOption !== 'auto' && !/^\d+$/.test(portOption)) {
  console.log(`FAILED --port must be a number or "auto", not "${portOption}"`);
  process.exit(64);
}

// ------------------------------------------------------------------ helpers
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** True when something accepts connections on the port (IPv4 or IPv6 loopback). */
function answersOn(port) {
  const probe = (host) =>
    new Promise((done) => {
      const socket = net.connect({ port, host });
      const finish = (value) => {
        socket.destroy();
        done(value);
      };
      socket.setTimeout(1000, () => finish(false));
      socket.once('connect', () => finish(true));
      socket.once('error', () => finish(false));
    });
  return Promise.all([probe('127.0.0.1'), probe('::1')]).then((r) => r.some(Boolean));
}

function alive(pid) {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === 'EPERM';
  }
}

/** The hashed /assets/ files an index.html loads: a fingerprint of one build (same as lib.mjs). */
function buildFingerprint(html) {
  return [...String(html).matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)]
    .map((m) => m[1])
    .sort()
    .join(' ');
}

async function fetchText(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    return { status: res.status, text: await res.text() };
  } catch {
    return null;
  }
}

/** Does the server at url serve this folder's dist/ (qa) or this folder's development server (dev)? */
async function servesThisCopy(url, kind) {
  const page = await fetchText(url);
  if (!page || page.status >= 400) return false;
  if (kind === 'dev') return page.text.includes('/@vite/client');
  if (!existsSync(DIST_INDEX)) return false;
  const want = buildFingerprint(readFileSync(DIST_INDEX, 'utf8'));
  return Boolean(want) && buildFingerprint(page.text) === want;
}

function readStates() {
  if (!existsSync(STATE_DIR)) return [];
  const states = [];
  for (const name of readdirSync(STATE_DIR).filter((f) => f.endsWith('.json'))) {
    const file = join(STATE_DIR, name);
    try {
      states.push({ file, ...JSON.parse(readFileSync(file, 'utf8')) });
    } catch {
      rmSync(file, { force: true });
    }
  }
  return states;
}

/** A recorded server is running when its processes live and its port still answers. */
async function running(state) {
  return (alive(state.pid) || alive(state.serverPid)) && (await answersOn(state.port));
}

function build() {
  console.log('Building the site (vite build)...');
  const r = spawnSync(process.execPath, [VITE, 'build'], { cwd: ROOT, stdio: 'inherit' });
  if (r.status !== 0) {
    console.log('FAILED the build did not finish: read the errors above, fix them, and start again.');
    process.exit(1);
  }
}

// ------------------------------------------------------------------ --stop
if (opts.stop) {
  const states = readStates();
  if (!states.length) console.log('No servers from this folder are recorded as running.');
  for (const s of states) {
    if (await running(s)) {
      for (const pid of [s.serverPid, s.pid]) {
        try {
          if (alive(pid)) process.kill(pid);
        } catch {
          /* already gone */
        }
      }
      console.log(`Stopped the ${s.kind} server at ${s.url}`);
    } else console.log(`The ${s.kind} server at ${s.url} was no longer running.`);
    rmSync(s.file, { force: true });
  }
  process.exit(0);
}

// ------------------------------------------------------------------ start (or reuse)
if (!existsSync(VITE)) {
  console.log('FAILED the project packages are not installed: run npm ci in this folder first.');
  process.exit(1);
}

// Reuse a server of the same kind that this script started from this folder and that still runs.
for (const s of readStates().filter((x) => x.kind === KIND)) {
  if (!(await running(s))) {
    rmSync(s.file, { force: true });
    continue;
  }
  if (portOption !== 'auto' && Number(portOption) !== s.port) continue;
  if (KIND === 'qa' && opts.build) build();
  if (await servesThisCopy(s.url, KIND)) {
    console.log(`READY ${s.url} (${LABEL}; already running, stop it with npm run serve:stop)`);
    process.exit(0);
  }
}

let port;
if (portOption === 'auto') {
  for (let p = FIRST_PORT; p < FIRST_PORT + 100; p++) {
    if (!(await answersOn(p))) {
      port = p;
      break;
    }
  }
  if (!port) {
    console.log(`FAILED no free port between ${FIRST_PORT} and ${FIRST_PORT + 99}.`);
    process.exit(1);
  }
} else {
  port = Number(portOption);
  if (await answersOn(port)) {
    console.log(
      `FAILED port ${port} is already in use by another program, so a check there would test that program's site. ` +
        `Use a free port instead: npm run ${opts.dev ? 'serve:dev' : 'serve:qa'} -- --port auto`,
    );
    process.exit(1);
  }
}

if (KIND === 'qa' && opts.build) build();
if (KIND === 'qa' && !existsSync(DIST_INDEX)) {
  console.log('FAILED dist/index.html is missing: run npm run build first (or leave out --no-build).');
  process.exit(1);
}

const url = `http://localhost:${port}${BASE}`;
const child = spawn(process.execPath, [VITE, opts.dev ? 'dev' : 'preview', '--port', String(port), '--strictPort', '--bypass-lock'], {
  cwd: ROOT,
  stdio: ['ignore', 'inherit', 'inherit'],
});
const stateFile = join(STATE_DIR, `${KIND}-${port}.json`);
let ready = false;

function cleanUp() {
  try {
    const recorded = JSON.parse(readFileSync(stateFile, 'utf8'));
    if (recorded.pid === process.pid) rmSync(stateFile, { force: true });
  } catch {
    /* nothing recorded */
  }
}

child.on('exit', (code, signal) => {
  cleanUp();
  if (!ready) console.log(`FAILED the ${KIND} server stopped before it answered (read the messages above).`);
  process.exit(code ?? (signal ? 1 : 0));
});
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(sig, () => {
    cleanUp();
    child.kill(sig);
  });
}
process.on('exit', cleanUp);

const deadline = Date.now() + 60000;
while (!ready && Date.now() < deadline) {
  await sleep(300);
  if (child.exitCode !== null) break;
  ready = await servesThisCopy(url, KIND);
}
if (!ready) {
  if (child.exitCode === null) {
    console.log(`FAILED the ${KIND} server at ${url} did not serve this folder's site within a minute.`);
    child.kill();
  }
} else {
  mkdirSync(STATE_DIR, { recursive: true });
  writeFileSync(
    stateFile,
    JSON.stringify({ kind: KIND, url, port, pid: process.pid, serverPid: child.pid, root: ROOT, started: new Date().toISOString() }, null, 2) + '\n',
  );
  console.log(`READY ${url} (${LABEL})`);
}
