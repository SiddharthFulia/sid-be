// Loaded before every process of the server under load (`node --import`, through NODE_OPTIONS).
// It only looks, and puts right what this PC does differently from the Linux server:
//   - writes memory, processor time, open handles and the busy share of the loop into use-<who>.jsonl
//   - Windows would end a child together with a parent that is killed. Here it lives on, as on Linux, and has to notice.
//   - a lower priority means next to nothing on a PC where much else runs. So the order of the priorities stays, one floor higher.
//   - the training child gets neither NODE_OPTIONS nor the right to write, so it is given this file and the folder by hand. Its thread
//     that watches the memory (mlWatch.js) asks for it every 20 ms, also while the model is busy: that answer is written down.
//   - a disk that is full: while the file `disk-full` lies in the folder no database grows, and the free room is 0.
import childProcess from 'node:child_process';
import fs from 'node:fs';
import { createRequire, syncBuiltinESMExports } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread } from 'node:worker_threads';

const script = path.basename(process.argv[1] || '', '.js'), home = process.env.STRESS_HOME;
const who = { server: 'api', rooms: 'rooms', mlRun: 'child', mlWatch: 'child' }[script] ?? script;

if (isMainThread && home && who !== 'child') {
  const file = path.join(home, `use-${who}.jsonl`), born = Date.now();
  let worst = { rss: 0, arrayBuffers: 0 }, last = performance.eventLoopUtilization();
  const look = () => { const m = process.memoryUsage(); for (const k of ['rss', 'arrayBuffers']) if (m[k] > worst[k]) worst[k] = m[k]; return m; };
  const fast = setInterval(look, 50); fast.unref();
  const say = () => {
    const m = look(), now = performance.eventLoopUtilization(), { active, idle } = performance.eventLoopUtilization(now, last), { user, system } = process.cpuUsage(), kinds = {};
    last = now;
    for (const kind of process.getActiveResourcesInfo()) kinds[kind] = (kinds[kind] ?? 0) + 1;
    try { fs.appendFileSync(file, `${JSON.stringify({ at: Date.now(), pid: process.pid, age: Date.now() - born, rss: m.rss, most: worst.rss, heap: m.heapUsed, buffers: m.arrayBuffers, mostBuffers: worst.arrayBuffers, outside: m.external, busy: active / (active + idle || 1), cpu: (user + system) / 1000, kinds, listeners: process.eventNames().reduce((n, e) => n + process.listenerCount(e), 0) })}\n`); } catch { /* the folder is going */ }
    worst = { rss: 0, arrayBuffers: 0 };
  };
  setInterval(say, Number(process.env.STRESS_EVERY || 500)).unref();
  process.on('exit', say);
}

if (!isMainThread && home && who === 'child') {
  const { rss } = process.memoryUsage, file = path.join(home, 'use-child.jsonl');
  let most = 0, told = 0, toldAt = 0;
  process.memoryUsage.rss = () => {
    const n = rss(), now = Date.now(); most = Math.max(most, n);
    if (now - toldAt > 200 || most > told + 8e6) { told = most; toldAt = now; try { fs.appendFileSync(file, `${JSON.stringify({ at: now, pid: process.pid, rss: n, most, mostBuffers: 0 })}\n`); } catch { /* the folder is going */ } most = 0; }
    return n;
  };
}

// Linux shares a core by weight, Windows by rank. API 0, rooms 10, training 19 become high, above normal, normal.
if (process.platform === 'win32' && process.env.STRESS_PRIORITY !== 'plain') {
  const set = os.setPriority, lift = (n) => (n >= 15 ? 0 : n > 0 ? -7 : -14);
  os.setPriority = (...a) => set(...(a.length > 1 ? [a[0], lift(a[1])] : [lift(a[0])]));
  syncBuiltinESMExports();
  if (isMainThread && who === 'api') try { set(-14); } catch { /* then as it is */ }
}

if (who !== 'child') {
  const { fork } = childProcess, windows = process.platform === 'win32', me = fileURLToPath(import.meta.url);
  const more = (file, o = {}) => ({
    ...o, ...(windows && { detached: true, windowsHide: true }),
    ...(path.basename(String(file)) === 'mlRun.js' && { execArgv: [...(o.execArgv ?? []), ...(o.execArgv?.some((a) => /permission/.test(a)) ? [`--allow-fs-read=${me}`, `--allow-fs-write=${path.join(home, '*')}`] : []), '--import', import.meta.url], env: { ...o.env, STRESS_HOME: home, STRESS_PRIORITY: process.env.STRESS_PRIORITY ?? '' } }),
  });
  // STRESS_IDLE=1, an experiment for Linux: a training gets a core only while nobody else wants it (SCHED_IDLE), instead of only the lowest priority.
  const idle = (file, child) => { if (process.env.STRESS_IDLE && process.platform === 'linux' && path.basename(String(file)) === 'mlRun.js' && child.pid) for (const ms of [0, 400]) setTimeout(() => childProcess.execFile('chrt', ['--all-tasks', '--idle', '--pid', '0', String(child.pid)], () => {}), ms).unref(); return child; };
  const started = new Set(), own = (child) => { started.add(child); child.once('exit', () => started.delete(child)); return child; };
  childProcess.fork = (file, args, options) => own(idle(file, Array.isArray(args) ? fork(file, args, more(file, options)) : fork(file, more(file, args))));
  // The stand is taken down: first the children this process started, by their handles, then itself.
  if (isMainThread && home && who === 'api') { const flag = path.join(home, 'end'); setInterval(() => { if (!fs.existsSync(flag)) return; for (const child of started) child.kill(); setTimeout(() => process.exit(0), 300); }, 500).unref(); }
  syncBuiltinESMExports();
}

if (isMainThread && home && who !== 'child') {
  const flag = path.join(home, 'disk-full'), { statfsSync } = fs, open = new Set();
  let full = false;
  fs.statfsSync = (...a) => { const s = statfsSync(...a); return full ? { ...s, bavail: 0, bfree: 0, bsize: s.bsize } : s; };
  syncBuiltinESMExports();
  try {
    const require = createRequire(path.join(process.env.STRESS_ROOT, 'package.json')), at = require.resolve('better-sqlite3'), Database = require(at);
    const Watched = new Proxy(Database, { construct(target, args, as) { const d = Reflect.construct(target, args, as === Watched ? target : as); open.add(new WeakRef(d)); return d; } });
    require.cache[at].exports = Watched;
  } catch { /* no database in this process */ }
  setInterval(() => {
    const now = fs.existsSync(flag);
    if (now === full) return;
    full = now;
    for (const ref of open) { const d = ref.deref(); if (!d?.open || d.readonly) continue; try { d.pragma(`max_page_count = ${full ? 1 : 4294967294}`); } catch { /* it is being closed */ } }
  }, 100).unref();
}

// What the API did in every millisecond, for traced.mjs: half a minute at a time in trace-<n>.json, with the clock of the wall beside that of the
// profile. `swaps` are the moments in which the recorder itself was at work. On Linux also how long the process was ready and had no core.
if (isMainThread && home && who === 'api' && process.env.STRESS_TRACE) {
  const { Session } = await import('node:inspector'), session = new Session(), wall = () => Date.now() - Number(process.hrtime.bigint() / 1000n) / 1000; let n = 0, ready = [], swaps = [];
  const waited = () => { try { return Number(fs.readFileSync('/proc/self/schedstat', 'utf8').split(' ')[1]) / 1e6; } catch { return null; } };
  session.connect(); session.post('Profiler.enable'); session.post('Profiler.setSamplingInterval', { interval: 1000 }); session.post('Profiler.start');
  if (waited() !== null) setInterval(() => ready.push([Date.now(), waited()]), 20).unref();
  const swap = () => { const from = Date.now(); session.post('Profiler.stop', (_, { profile } = {}) => { if (!profile) return; try { fs.writeFileSync(path.join(home, `trace-${process.pid}-${n++}.json`), JSON.stringify({ offset: wall(), ready, swaps, profile })); } catch { /* the folder is going */ } ready = []; }); session.post('Profiler.start'); swaps = [[from, Date.now()]]; };
  setInterval(swap, 30_000).unref(); process.on('exit', swap);
}

// Where the time goes: while the file `profile` lies in the folder the API is watched, and when it is taken away the answer is in api.cpuprofile.
if (isMainThread && home && who === 'api') {
  const flag = path.join(home, 'profile');
  let session = null;
  setInterval(async () => {
    const now = fs.existsSync(flag);
    if (now === !!session) return;
    if (now) { const { Session } = await import('node:inspector'); session = new Session(); session.connect(); session.post('Profiler.enable'); session.post('Profiler.setSamplingInterval', { interval: 500 }); session.post('Profiler.start'); return; }
    const old = session; session = null;
    old.post('Profiler.stop', (_, { profile } = {}) => { fs.writeFileSync(path.join(home, 'api.cpuprofile'), JSON.stringify(profile)); old.disconnect(); });
  }, 100).unref();
}
