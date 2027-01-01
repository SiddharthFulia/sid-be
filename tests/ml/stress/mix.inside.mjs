// Loaded into every process of the server that mix.mjs starts (`node --import`, through NODE_OPTIONS). It changes nothing of what they do. It
//   - puts stand-ins where the outside would be: the message broker, the picture host, and the models of the chat, which are another process
//     on the cores of whoever asks (MIX_WORLD). A connection to anywhere else is refused and written down.
//   - writes down whenever the event loop stood still, and which calls took long meanwhile:   still-<who>.jsonl
//       { at, from, ms, ran, wait }     the loop needed `ms` for one round: `ran` on a core, `wait` ready but without one. The rest it slept
//                                       in a call, for the disk for instance. Windows doesn't say `wait`, and `ran` there is that of all threads
//       { at, from, ms, what, in }      one call, `in`: the request or message it belongs to
//   - writes down memory and time of the processor once a second, and for the matches the steps that came late or never:   use-<who>.jsonl
//   - writes down who kept the write lock of a database for more than 2 ms, in every process and every thread:   held.jsonl
//       { from, ms, db, who, what }     from the moment it was theirs until the COMMIT was through. A single statement: all of it, so the
//                                       waiting for somebody else is in it as well (alone: true). log: this connection also puts the log into the file, at the
//                                       end of its COMMIT, when the lock is free again: then `commit` can be longer than anybody had to wait
//   MIX_INSIDE=off leaves out the three points above: then only those outside say how it was, and one sees what the measuring itself costs.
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
import workers, { isMainThread, workerData } from 'node:worker_threads';
import zlib from 'node:zlib';

const home = process.env.MIX_HOME, root = process.env.MIX_ROOT;
// A thread has its own file there, and belongs to the process that started it.
const who = isMainThread ? { 'server.js': 'api', 'rooms.js': 'rooms', 'index.js': 'chat', 'videoEditor.js': 'editor', 'databaseCopy.js': 'copy' }[path.basename(process.argv[1] ?? '')] : process.env.MIX_WHO;
if (isMainThread) { if (who) process.env.MIX_WHO = who; else delete process.env.MIX_WHO; }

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

// The night, whenever the test wants it.
if (isMainThread && who === 'api') {
  const wish = path.join(home, 'copy-now');
  setInterval(async () => {
    if (!fs.existsSync(wish)) return;
    fs.rmSync(wish);
    const { makeCopy } = await import(pathToFileURL(path.join(root, 'services/dbCopies/index.js')).href), from = Date.now(), good = await makeCopy('night');
    fs.writeFileSync(path.join(home, 'copy.json'), JSON.stringify({ good, from, ms: Date.now() - from }));
  }, 250).unref();
  // MIX_BREAK=60: the loop is held for so many ms twice a second. Only to see the test turn red.
  const hold = Number(process.env.MIX_BREAK); if (hold) setInterval(() => { for (const t = Date.now(); Date.now() - t < hold;); }, 500).unref();
}

// SQLite lets one write at a time, and whoever comes meanwhile sleeps: 1, 2, 5, 10, 15, 20, 25 ms, and looks again only then. In the API
// that is a standstill. So it is written down who it was, and with what.
// Only in threads that have to do with one: loading it everywhere would be counted as memory of the API.
const itsFile = String(workerData?.module ?? process.argv[1] ?? '');
if (who && process.env.MIX_INSIDE !== 'off' && (isMainThread || /database|dbLog|storeThread/.test(itsFile))) try {
  const Database = createRequire(path.join(root, 'package.json'))('better-sqlite3'), small = new Database(':memory:'), statement = Object.getPrototypeOf(small.prepare('SELECT 1')), write = fs.appendFileSync, { pragma } = Database.prototype;
  const me = isMainThread ? who : `${who}, thread ${path.basename(itsFile)}`, born = Date.now() - performance.now(), one = (n) => Math.round(n * 10) / 10, open = new WeakMap();
  const WRITES = /^\s*(insert|update|delete|replace|create|drop|alter|with|begin\s+(immediate|exclusive))/i, PRAGMAS = /user_version\s*=|wal_checkpoint\((truncate|restart|full)/i, lines = [];
  // Together and later, so that the writing down doesn't lengthen what is measured.
  const flush = () => { if (lines.length) try { write(path.join(home, 'held.jsonl'), lines.splice(0).map((l) => `${JSON.stringify(l)}\n`).join('')); } catch { /* the folder is going */ } };
  const held = (db, from, what, more) => { const ms = performance.now() - from; if (ms > 2) { if (!lines.length) setTimeout(flush, 500).unref(); lines.push({ from: one(born + from), ms: one(ms), db: path.basename(db.name ?? ''), who: me, what: String(what).replace(/\s+/g, ' ').trim().slice(0, 90), ...more }); } };
  const seen = (f, textOf, dbOf) => function (...a) {
    const db = dbOf(this), text = textOf(this, a), before = db.inTransaction, from = performance.now();
    try { return f.apply(this, a); } finally {
      const now = db.inTransaction, writes = WRITES.test(text);
      if (!before && now) { if (writes) open.set(db, { from: performance.now(), what: '' }); }
      else if (before && now) { const o = open.get(db); if (writes) { if (o) o.what ||= text; else open.set(db, { from: performance.now(), what: text }); } }
      else if (before && !now) { const o = open.get(db); if (o) { open.delete(db); held(db, o.from, o.what || text, { commit: one(performance.now() - from), ...(pragma.call(db, 'wal_autocheckpoint', { simple: true }) > 0 && { log: true }) }); } }
      else if (writes || PRAGMAS.test(text)) held(db, from, text, { alone: true });
    }
  };
  for (const k of ['run', 'get', 'all']) Object.defineProperty(statement, k, { configurable: true, writable: true, value: seen(statement[k], (st) => st.source, (st) => st.database) });
  for (const k of ['exec', 'pragma']) Database.prototype[k] = seen(Database.prototype[k], (_, [text]) => String(text), (db) => db);
  small.close(); process.on('exit', flush);
} catch { /* no database here */ }

if (isMainThread && who && process.env.MIX_INSIDE !== 'off') {
  const { appendFileSync, closeSync, openSync, readSync } = fs, { appendFile } = fs.promises;       // for its own use, before they are timed
  const threads = new Set(); let doing = () => ({});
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
  { const { Worker } = workers; workers.Worker = class extends Worker { constructor(...a) { const from = now(); super(...a); threads.add(this); this.once('exit', () => threads.delete(this)); const ms = now() - from; if (ms > LONG) noted(from, ms, `new Worker(${path.basename(String(a[0]))})`); } }; }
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
    // What is still open while the process ends, by route, once a second: whoever waits for the last one waits for these.
    const open = new Map(), requests = new Set(); let server = null;
    const listed = () => { for (const k of open.keys()) open.delete(k); for (const r of requests) open.set(r.label, (open.get(r.label) ?? 0) + 1); return Object.fromEntries([...open].sort((x, y) => y[1] - x[1]).slice(0, 12)); };
    doing = () => { let listening = 0, sending = 0; for (const r of requests) if (/\/events$/.test(r.label)) listening += 1; else if (/^PUT .*\/pieces\//.test(r.label)) sending += 1; return { listening, sending }; };
    let ending = 0; for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { if (ending || who !== 'api') return; ending = Date.now(); const look = () => server?.getConnections((_, lines) => { try { appendFileSync(path.join(home, 'ending.jsonl'), `${JSON.stringify({ after: Date.now() - ending, lines, open: listed() })}\n`); } catch { /* the folder is going */ } }); setTimeout(look, 100).unref(); setInterval(look, 1000).unref(); });
    http.Server.prototype.emit = function (event, ...a) { if (event === 'request') { server = this; const r = { label: `${a[0].method} ${short(a[0].url)}` }; requests.add(r); a[1].once('close', () => requests.delete(r)); } return event === 'request' || event === 'upgrade' ? within(`${a[0].method} ${short(a[0].url)}`, () => emit.call(this, event, ...a)) : emit.call(this, event, ...a); };
  }
  new PerformanceObserver((list) => { for (const e of list.getEntries()) if (e.duration > LONG) lines.push({ at: Date.now(), from: one(born + e.startTime), ms: one(e.duration), what: `tidying up memory (${{ 1: 'small', 4: 'large', 8: 'steps', 16: 'weak' }[e.detail?.kind] ?? e.detail?.kind})`, in: '' }); }).observe({ entryTypes: ['gc'] });

  // One round of the loop, without the time in which there was nothing to do. On Linux also how long it stood ready and got no processor.
  const EVERY = 10, file = process.platform === 'linux' ? `/proc/self/task/${process.pid}/schedstat` : null, into = Buffer.alloc(128);
  /** [on a core, ready and without one], in ms since the process began */
  const cores = () => { try { if (file) { const fd = openSync(file), n = readSync(fd, into, 0, 128, 0); closeSync(fd); return into.toString('latin1', 0, n).split(' ', 2).map((x) => Number(x) / 1e6); } const { user, system } = process.cpuUsage(); return [(user + system) / 1000, null]; } catch { return [0, null]; } };
  let last = now(), use = performance.eventLoopUtilization(), was = cores(), rounds = { n: 0, over20: 0, most: 0 };
  setInterval(() => {
    const t = now();
    if (t - last > EVERY + 5) {
      const { active } = performance.eventLoopUtilization(use), [ran, wait] = cores();
      rounds.n += 1; if (active > 20) rounds.over20 += 1; rounds.most = Math.max(rounds.most, active);
      if (active > 12) lines.push({ at: Date.now(), from: one(born + last), ms: one(active), ran: one(ran - was[0]), ...(wait !== null && { wait: one(wait - was[1]) }) });
    }
    last = now(); use = performance.eventLoopUtilization(); was = cores();
  }, EVERY).unref();

  // ── Once a second ──

  // Written in the background and one after the other: a disk that is slow must not hold up the loop that is measured here. The originals are kept, so this is not in the lines itself.
  let writing = Promise.resolve();
  const say = (name, text, last) => { if (last) try { appendFileSync(path.join(home, name), text); } catch { /* the folder is going */ } else writing = writing.then(() => appendFile(path.join(home, name), text)).catch(() => {}); };
  let loop = null, before = null;
  if (who === 'rooms') import(pathToFileURL(path.join(root, 'services/rooms/loop.js')).href).then((m) => { loop = m; });
  const match = () => {
    if (!loop) return null;
    const t = now(), n = loop.measured(), was = before; before = { t, n, tick: loop.clock.tick };
    if (!was || n === was.n) return null;                                  // no live match runs
    return { ...loop.lateSince(was.n), rate: loop.clock.rate, load: loop.clock.load, full: loop.clock.full, behind: one(t / 7.8125 - before.tick) };
  };
  // Where the memory is: in the heap of JavaScript, outside of it, in the threads, and the rest. A thread only answers when it has a moment, so its figure is up to a second old.
  // The windows say what they hold of files; what is outside the heap beyond that was learned already and waits to be tidied up, or belongs to others.
  let inThreads = 0, asked = false, held = null; if (who === 'api') setTimeout(() => { const file = path.join(root, 'services/ml/window.js'); if (fs.existsSync(file)) import(pathToFileURL(file).href).then((m) => { held = m.heldNow ?? null; }, () => {}); }, 4000).unref();
  const askThreads = async () => { if (asked) return; asked = true; let n = 0; for (const t of [...threads]) try { const h = await t.getHeapStatistics?.(); if (h) n += h.total_heap_size + h.external_memory; } catch { /* it has just ended */ } inThreads = n; asked = false; };
  const mapped = () => { try { return { files: Number(/RssFile:\s+(\d+)/.exec(fs.readFileSync('/proc/self/status', 'latin1'))[1]) * 1024 }; } catch { return {}; } };
  const flush = (last) => {
    if (!last) askThreads();
    const m = process.memoryUsage(), { user, system } = process.cpuUsage(), steps = match();
    say(`use-${who}.jsonl`, `${JSON.stringify({ at: Date.now(), pid: process.pid, rss: m.rss, heap: m.heapTotal, used: m.heapUsed, outside: m.external, threads: inThreads, many: threads.size, ...mapped(), ...(held && { windows: held() }), ...doing(), cpu: (user + system) / 1000, most: one(rounds.most), over20: rounds.over20, ...(steps && { steps }) })}\n`, last);
    rounds = { n: 0, over20: 0, most: 0 };
    if (lines.length) say(`still-${who}.jsonl`, lines.splice(0).map((l) => `${JSON.stringify(l)}\n`).join(''), last);
  };
  setInterval(() => flush(false), 1000).unref();
  process.on('exit', () => flush(true));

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
