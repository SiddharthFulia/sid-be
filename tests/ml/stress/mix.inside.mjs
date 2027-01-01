// Loaded into every process of the server that mix.mjs starts (`node --import`, through NODE_OPTIONS). It changes nothing of what they do. It
//   - puts stand-ins where the outside would be: the message broker, the picture host, and the models of the chat, which are another process
//     on the cores of whoever asks (MIX_WORLD). A connection to anywhere else is refused and written down.
//   - writes down whenever the event loop stood still, and which calls took long meanwhile:   still-<who>.jsonl
//       { at, from, ms, wait }          the loop needed `ms` for one round, `wait` of it for the processor (Linux)
//       { at, from, ms, what, in }      one call, `in`: the request or message it belongs to
//   - writes down memory and time of the processor once a second, and for the matches the steps that came late or never:   use-<who>.jsonl
//   - makes a copy of the database when the file `copy-now` is there, as the night does it, and says in copy.json how that went
//   - ends in order on a word, because Windows can't send a signal to a child
import childProcess from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire, registerHooks, syncBuiltinESMExports } from 'node:module';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { PerformanceObserver } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';
import workers, { isMainThread } from 'node:worker_threads';
import zlib from 'node:zlib';

const home = process.env.MIX_HOME, root = process.env.MIX_ROOT;
const who = { 'server.js': 'api', 'rooms.js': 'rooms', 'index.js': 'chat', 'videoEditor.js': 'editor', 'databaseCopy.js': 'copy' }[path.basename(process.argv[1] ?? '')];

// ── Outside ─────────────────────────────────────────────────────

const swarm = pathToFileURL(path.join(root, 'tests/swarm/')).href, swap = { amqplib: 'fake-amqplib.mjs', cloudinary: 'fake-cloudinary.mjs' };
registerHooks({ resolve: (name, context, next) => (swap[name] ? { url: swarm + swap[name], shortCircuit: true } : next(name, context)) });
const here = (host) => !host || /^(localhost|127\.\d+\.\d+\.\d+|::1|::ffff:127\..*)$/.test(host);
{
  const { fetch: real } = globalThis, { connect } = net.Socket.prototype;
  net.Socket.prototype.connect = function (...a) {
    const o = Array.isArray(a[0]) ? a[0][0] : a[0], host = typeof o === 'object' ? o?.host : typeof a[1] === 'string' ? a[1] : null;
    if (here(host)) return connect.apply(this, a);
    try { fs.appendFileSync(path.join(home, 'outside.txt'), `${who} ${host}\n`); } catch { /* the folder is going */ }
    process.nextTick(() => this.destroy(Object.assign(new Error('no outside in this test'), { code: 'ECONNREFUSED' })));
    return this;
  };
  globalThis.fetch = (url, init = {}) => {
    const href = String(url?.url ?? url);
    return here(new URL(href).hostname.replace(/^\[|\]$/g, '')) ? real(url, init) : real(`http://127.0.0.1:${process.env.MIX_WORLD}/`, { ...init, headers: { ...Object.fromEntries(new Headers(init.headers)), 'x-asked': href } });
  };
}

// ── Windows ─────────────────────────────────────────────────────

// Linux shares a core by weight, Windows by rank, and the lowest rank gets nothing while anything else runs. So the order stays, one floor higher.
if (process.platform === 'win32') {
  const set = os.setPriority, lift = (n) => (n >= 15 ? 0 : n > 0 ? -7 : -14);
  os.setPriority = (...a) => set(...(a.length > 1 ? [a[0], lift(a[1])] : [lift(a[0])]));
  syncBuiltinESMExports();
  if (isMainThread && ['api', 'chat', 'editor'].includes(who)) try { set(-14); } catch { /* then as it is */ }
}
if (isMainThread) process.on('message', (m) => { if (m === 'shutdown') process.emit('SIGINT', 'SIGINT'); });

// ── What takes long ─────────────────────────────────────────────

if (isMainThread && who) {
  const lines = [], LONG = 3, now = () => performance.now(), born = Date.now() - now();
  const one = (n) => Math.round(n * 10) / 10, stack = [];
  const noted = (from, ms, what) => lines.push({ at: Date.now(), from: one(born + from), ms: one(ms), what, in: stack[0] ?? '' });
  /** name: a text, or what gives one from `this` and the arguments. It is only asked when the call took long. */
  const timed = (f, name) => function (...a) { const from = now(); try { return new.target ? Reflect.construct(f, a, new.target) : f.apply(this, a); } finally { const ms = now() - from; if (ms > LONG) noted(from, ms, typeof name === 'function' ? name(this, a) : name); } };
  const within = (label, work) => { const from = now(); stack.push(label); try { return work(); } finally { stack.pop(); const ms = now() - from; if (ms > LONG) lines.push({ at: Date.now(), from: one(born + from), ms: one(ms), what: 'all of it', in: stack[0] ?? label }); } };

  const near = (text) => String(text).replace(/\s+/g, ' ').trim().slice(0, 90);
  try {
    const Database = createRequire(path.join(root, 'package.json'))('better-sqlite3'), small = new Database(':memory:'), statement = Object.getPrototypeOf(small.prepare('SELECT 1'));
    for (const k of ['run', 'get', 'all']) Object.defineProperty(statement, k, { configurable: true, writable: true, value: timed(statement[k], (st) => `${path.basename(st.database?.name ?? '')}: ${near(st.source)}`) });
    for (const k of ['exec', 'pragma']) Database.prototype[k] = timed(Database.prototype[k], (db, [text]) => `${path.basename(db.name ?? '')}: ${k} ${near(text)}`);
    small.close();
  } catch { /* no database in this process */ }
  const SKIP = new Set(['existsSync']);
  for (const [mod, name, pick] of [[fs, 'fs', /Sync$/], [zlib, 'zlib', /Sync$|^crc32$/], [crypto, 'crypto', /Sync$|^hash$/], [childProcess, 'process', /^(spawn|fork|spawnSync|execSync|execFileSync|execFile|exec)$/]]) for (const k of Object.keys(mod)) if (pick.test(k) && typeof mod[k] === 'function' && !SKIP.has(k)) mod[k] = Object.assign(timed(mod[k], (_, a) => `${name}.${k}(${typeof a[0] === 'string' ? path.basename(a[0]) : a[0]?.length ? `${a[0].length} bytes` : ''})`), mod[k]);
  for (const k of ['parse', 'stringify']) JSON[k] = timed(JSON[k], (_, a) => `JSON.${k}${typeof a[0] === 'string' ? ` of ${a[0].length} letters` : ''}`);
  { const { Worker } = workers; workers.Worker = class extends Worker { constructor(...a) { const from = now(); super(...a); const ms = now() - from; if (ms > LONG) noted(from, ms, `new Worker(${path.basename(String(a[0]))})`); } }; }
  // What is said between processes: the packing of what is sent, and everything that follows from what was heard.
  {
    const { fork } = childProcess;
    childProcess.fork = (...a) => {
      const child = fork(...a), name = path.basename(String(a[0])), { send, emit } = child;
      if (send) child.send = function (m, ...more) { const from = now(); try { return send.call(this, m, ...more); } finally { const ms = now() - from; if (ms > LONG) noted(from, ms, `send ${m?.type ?? m?.t ?? ''} to ${name}`); } };
      child.emit = function (event, m, ...more) { return event === 'message' ? within(`heard ${m?.type ?? m?.t ?? ''} from ${name}`, () => emit.call(this, event, m, ...more)) : emit.call(this, event, m, ...more); };
      return child;
    };
  }
  syncBuiltinESMExports();
  {
    const { emit } = http.Server.prototype, short = (url) => url.split('?')[0].replace(/^\/api/, '').replace(/\/[\w-]{20,}(?=\/|$)/g, '/:id').replace(/\/\d+(?=\/|$)/g, '/:n');
    http.Server.prototype.emit = function (event, ...a) { return event === 'request' || event === 'upgrade' ? within(`${a[0].method} ${short(a[0].url)}`, () => emit.call(this, event, ...a)) : emit.call(this, event, ...a); };
  }
  new PerformanceObserver((list) => { for (const e of list.getEntries()) if (e.duration > LONG) lines.push({ at: Date.now(), from: one(born + e.startTime), ms: one(e.duration), what: `tidying up memory (${{ 1: 'small', 4: 'large', 8: 'steps', 16: 'weak' }[e.detail?.kind] ?? e.detail?.kind})`, in: '' }); }).observe({ entryTypes: ['gc'] });

  // One round of the loop, without the time in which there was nothing to do. On Linux also how long it stood ready and got no processor.
  const EVERY = 10, file = process.platform === 'linux' ? `/proc/self/task/${process.pid}/schedstat` : null, read = fs.readFileSync;
  const waited = () => { if (!file) return 0; try { return Number(read(file, 'latin1').split(' ')[1]) / 1e6; } catch { return 0; } };
  let last = now(), use = performance.eventLoopUtilization(), ready = waited(), rounds = { n: 0, over20: 0, most: 0 };
  setInterval(() => {
    const t = now();
    if (t - last > EVERY + 5) {
      const { active } = performance.eventLoopUtilization(use), wait = waited() - ready;
      rounds.n += 1; if (active > 20) rounds.over20 += 1; rounds.most = Math.max(rounds.most, active);
      if (active > 12) lines.push({ at: Date.now(), from: one(born + last), ms: one(active), wait: one(wait) });
    }
    last = now(); use = performance.eventLoopUtilization(); ready = waited();
  }, EVERY).unref();

  // ── Once a second ──

  // Written in the background and one after the other: a disk that is slow must not hold up the loop that is measured here. The originals are kept, so this is not in the lines itself.
  const { appendFile } = fs.promises, { appendFileSync } = fs; let writing = Promise.resolve();
  const say = (name, text, last) => { if (last) try { appendFileSync(path.join(home, name), text); } catch { /* the folder is going */ } else writing = writing.then(() => appendFile(path.join(home, name), text)).catch(() => {}); };
  let loop = null, before = null;
  if (who === 'rooms') import(pathToFileURL(path.join(root, 'services/rooms/loop.js')).href).then((m) => { loop = m; });
  const match = () => {
    if (!loop) return null;
    const t = now(), n = loop.measured(), was = before; before = { t, n, tick: loop.clock.tick };
    if (!was || n === was.n) return null;                                  // no live match runs
    return { ...loop.lateSince(was.n), rate: loop.clock.rate, load: loop.clock.load, full: loop.clock.full, behind: one(t / 7.8125 - before.tick) };
  };
  const flush = (last) => {
    const m = process.memoryUsage(), { user, system } = process.cpuUsage(), steps = match();
    say(`use-${who}.jsonl`, `${JSON.stringify({ at: Date.now(), pid: process.pid, rss: m.rss, heap: m.heapUsed, buffers: m.arrayBuffers, cpu: (user + system) / 1000, most: one(rounds.most), over20: rounds.over20, ...(steps && { steps }) })}\n`, last);
    rounds = { n: 0, over20: 0, most: 0 };
    if (lines.length) say(`still-${who}.jsonl`, lines.splice(0).map((l) => `${JSON.stringify(l)}\n`).join(''), last);
  };
  setInterval(() => flush(false), 1000).unref();
  process.on('exit', () => flush(true));

  if (who === 'api') {
    const wish = path.join(home, 'copy-now');
    setInterval(async () => {
      if (!fs.existsSync(wish)) return;
      fs.rmSync(wish);
      const { makeCopy } = await import(pathToFileURL(path.join(root, 'services/dbCopies/index.js')).href), from = Date.now(), good = await makeCopy('night');
      fs.writeFileSync(path.join(home, 'copy.json'), JSON.stringify({ good, from, ms: Date.now() - from }));
    }, 250).unref();
  }

  // Where the rest of the time goes (MIX_PROFILE): the processor is looked at a thousand times a second while the file `profile` is there.
  // Not on Windows: there the one who looks needs a whole core for that.
  if (process.env.MIX_PROFILE && process.platform !== 'win32' && who === 'api') {
    const flag = path.join(home, 'profile'); let session = null, from = 0;
    setInterval(async () => {
      const wanted = fs.existsSync(flag);
      if (wanted === !!session) return;
      if (wanted) { const { Session } = await import('node:inspector'); session = new Session(); session.connect(); session.post('Profiler.enable'); session.post('Profiler.setSamplingInterval', { interval: 1000 }); session.post('Profiler.start'); from = Date.now(); return; }
      const old = session; session = null;
      old.post('Profiler.stop', (_, { profile } = {}) => { fs.writeFileSync(path.join(home, 'api.cpuprofile'), JSON.stringify({ from, ...profile })); old.disconnect(); });
    }, 200).unref();
  }
}
