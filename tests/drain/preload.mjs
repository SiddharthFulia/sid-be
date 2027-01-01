// Loaded before every process of the server in the stress test (`node --import`). The code of
// the server stays as it is; what lies around it is made up, so a run costs nothing and
// touches nothing outside:
//
//   - whatever goes to another computer is answered by outside.mjs, which keeps a list of it
//   - the broker is tests/swarm/broker.mjs, unless RABBITMQ_REAL says that there is a real one
//   - a file says how much room the disk has
//   - signals, which Windows can't deliver, come through a file (hands.mjs)
//
// The settings stand in the address of this file, because some children of the server get an
// environment of their own: ?outside=<port>&run=<folder>&app=<name>, and &signals=file where hands.mjs is PM2

import childProcess from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { registerHooks, syncBuiltinESMExports } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { isMainThread } from 'node:worker_threads';
import { beginClock, isProgram } from './clock.mjs';

const { outside, run, app, signals } = Object.fromEntries(new URL(import.meta.url).searchParams);
const local = (host) => /^(127\.0\.0\.1|localhost|\[?::1\]?)(:\d+)?$/.test(host);

// First of all, so that the whole start is timed.
if (isMainThread && isProgram()) beginClock({ run, app });

// ── Everything outside ──────────────────────────────────────────

const swap = { cloudinary: './fake-cloudinary.mjs', ...(process.env.RABBITMQ_REAL ? {} : { amqplib: '../swarm/fake-amqplib.mjs' }) };
registerHooks({ resolve: (name, context, next) => (swap[name] ? { url: new URL(swap[name], import.meta.url).href, shortCircuit: true } : next(name, context)) });

const realFetch = globalThis.fetch, door = `http://127.0.0.1:${outside}/`;
const { fakeFetch } = await import('../swarm/fake-models.mjs');
// Work that takes its process down with it, every time: whoever touches one of these words dies.
const poison = path.join(run, 'poison');
let dying = false;
const taste = (...things) => {
  let words; try { words = fs.readFileSync(poison, 'utf8').split('\n').filter(Boolean); } catch { return; }
  const text = things.map(String).join(' '), word = words.find((w) => new RegExp(`${w}(?![0-9])`).test(text));
  if (!word) return;
  if (dying) return;
  dying = true;
  // A moment later, so that the order itself still gets its answer and only the work dies.
  setTimeout(() => { fs.appendFileSync(path.join(run, 'died'), `${word} ${app}\n`); process.kill(process.pid, 'SIGKILL'); }, 300);
};
const headersOf = (init, url) => { const h = new Headers(init.headers); h.set('x-outside', url); h.set('x-app', app); return h; };
globalThis.fetch = async (to, init = {}) => {
  const url = String(to?.url ?? to);
  taste(url, typeof init.body === 'string' ? init.body : '');
  if (local(new URL(url).host)) return realFetch(to, init);
  // The agents of the chat stream: the scripted models of tests/swarm know how.
  const talk = /chat\/completions/.test(url) && /"stream":true/.test(String(init.body));
  if (talk) { await realFetch(door, { method: 'POST', headers: headersOf({}, 'https://told.test/stream'), body: String(init.body).slice(-2000) }).catch(() => {}); const res = await fakeFetch(to, init);
    // "take your time": an answer of about 15 s, so that a restart is sure to find it unfinished.
    return /take your time/.test(String(init.body)) && res.body ? new Response(res.body.pipeThrough(new TransformStream({ async transform(part, c) { await new Promise((r) => { setTimeout(r, 90); }); c.enqueue(part); } })), { status: res.status, headers: res.headers }) : res; }
  return realFetch(door, { ...init, headers: headersOf(init, url) });
};
globalThis.outsideFetch = async (url, init = {}) => { taste(url); return realFetch(door, { ...init, headers: headersOf(init, url) }); };
const get = http.get;
for (const mod of [http, https]) {
  const real = mod.get;
  mod.get = (url, options, done) => {
    const host = url?.host ?? url?.hostname ?? '';
    if (!host || local(host)) return real(url, options, done);
    return get({ host: '127.0.0.1', port: outside, path: '/', agent: false, signal: options?.signal, headers: { ...options?.headers, 'accept-encoding': 'identity', 'x-outside': String(url.href ?? url), 'x-app': app } }, done);
  };
}

// ── The machine ─────────────────────────────────────────────────

// A process below the others gets next to no time on a busy PC.
os.setPriority = () => {};
const full = path.join(run, 'free-bytes'), statfs = fs.statfsSync;
const room = () => { try { return Number(fs.readFileSync(full, 'utf8')); } catch { return 500 * 1024 ** 3; } };
if (process.platform === 'win32') fs.statfsSync = () => ({ bavail: room(), bfree: room(), blocks: 1024 ** 4, bsize: 1 });
else fs.statfsSync = (...args) => (fs.existsSync(full) ? { ...statfs(...args), bavail: room(), bsize: 1 } : statfs(...args));

// Who was started by whom, so that hands.mjs can do to all of them what PM2 does.
const pids = path.join(run, 'pids'), tools = new Set();
const note = (child, what) => {
  if (!child?.pid) return child;
  const file = path.join(pids, `${child.pid}`);
  try { fs.writeFileSync(file, `${app} ${what}`); } catch { /* the test is over */ }
  if (what !== 'node') tools.add(child);
  child.once('exit', () => { tools.delete(child); try { fs.rmSync(file, { force: true }); } catch { /* on its way out */ } });
  return child;
};
if (isMainThread) {
  const { spawn, fork } = childProcess;
  childProcess.spawn = (...args) => { taste(args[0], args[1]); return note(spawn(...args), /ff(mpeg|probe)/.test(String(args[0])) ? 'tool' : 'other'); };
  // Whether the job the owner looks at is still at work is asked of scripts/care.sh. The scene `watched` answers in its place.
  const { execFile } = childProcess, busy = path.join(run, 'care-busy.json');
  childProcess.execFile = (file, args, ...rest) => {
    if (args?.[0] !== 'scripts/care.sh' || args[1] !== 'state' || args[2] !== 'busy' || !fs.existsSync(busy)) return execFile(file, args, ...rest);
    setTimeout(() => rest.at(-1)(null, fs.readFileSync(busy, 'utf8'), ''), 20);
    return { stdin: null };
  };
  childProcess.fork = (file, ...rest) => note(fork(file, ...rest), /mlRun/.test(String(file)) ? 'deaf' : 'node');
  // What the button for a restart by force does in the API before the script kills everything: writing down what is at work.
  // Its children have this file too, and it isn't meant for them.
  if (app === 'sid-be' && !/(rooms|mlRun|videoEditor)\.js$/.test(process.argv[1] ?? '')) {
    const wish = path.join(run, 'before-force.json');
    setInterval(async () => {
      let job; try { job = JSON.parse(fs.readFileSync(wish, 'utf8')); fs.rmSync(wish, { force: true }); } catch { return; }
      try { await (await import('../../services/care/restart.js')).affected({ ...job, mode: 'force' }); } catch { /* the version before has none */ }
      fs.writeFileSync(path.join(run, 'before-force.done'), job.job);
    }, 25).unref();
  }
  // Signals by file: <run>/signals/<pid> holds the name of one, and TOOLS behind it when the children get it too.
  // Nobody ends this process from outside by its number: it reads that it is to end, and does it. The children that
  // can't read it ends by their handles.
  const mine = path.join(run, 'signals', String(process.pid));
  if (signals === 'file') {
    fs.rmSync(mine, { force: true });                 // for one that had this number before
    const endTools = () => { for (const child of tools) child.kill('SIGKILL'); };
    setInterval(() => {
      let word; try { word = fs.readFileSync(mine, 'utf8'); fs.rmSync(mine, { force: true }); } catch { return; }
      const [name, more] = word.split(' ');
      if (name === 'SIGKILL') { endTools(); process.kill(process.pid, 'SIGKILL'); }
      if (more) { setTimeout(endTools, 3); process.once('exit', endTools); }      // an ffmpeg needs a few ms to end after its signal
      if (name && !process.emit(name, name)) process.exit(1);
    }, 10).unref();
  }
}
syncBuiltinESMExports();
