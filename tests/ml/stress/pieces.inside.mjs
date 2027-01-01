// Loaded before the server of pieces.mjs, and before each of its threads: takes the time of every step of a piece, of the tidying up of
// memory and of each round of the loop. The code of the version that is measured stays as it is, only its functions are called through a clock.
import crypto from 'node:crypto';
import fs from 'node:fs';
import { registerHooks, syncBuiltinESMExports } from 'node:module';
import path from 'node:path';
import { PerformanceObserver } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import workers from 'node:worker_threads';
import zlib from 'node:zlib';

const { isMainThread, threadId } = workers, now = () => performance.now(), born = Date.now() - now(), one = (n) => Math.round(n * 10) / 10;
const steps = new Map(), marks = [], threads = new Set();
const add = (name, from, ms, size = 0) => {
  const s = steps.get(name) ?? { n: 0, ms: 0, most: 0, bytes: 0 }; steps.set(name, s);
  s.n += 1; s.ms += ms; s.most = Math.max(s.most, ms); s.bytes += size;
  if (ms > 1) marks.push({ at: born + from, ms, name });
};
const clock = (name, f, self, a) => { const from = now(); try { return f.apply(self, a); } finally { add(name, from, now() - from); } };
globalThis.takesTime = (name, f, a) => clock(name, f, undefined, a);
globalThis.takesLong = async (name, f, a) => { const from = now(); try { return await f(...a); } finally { const s = steps.get(name) ?? { n: 0, ms: 0, most: 0, bytes: 0 }; steps.set(name, s); const ms = now() - from; s.n += 1; s.ms += ms; s.most = Math.max(s.most, ms); } };

// The functions of the version itself, by file. `long`: waits in between, so its time says nothing about the loop.
const OWN = {
  'services/ml/pack.js': { unpack: 'taking apart', checkNumbers: 'looking through the numbers' },
  'services/ml/input.js': { pieceIn: 'does it fit the run' },
  'services/ml/body.js': { readBody: 'reading, from the first byte to the last' },
  'services/ml/door.js': { enter: 'waiting at the door' },
  'services/ml/check.js': { lookAtPiece: 'in the thread, there and back' },
};
registerHooks({
  load(url, context, next) {
    const r = next(url, context), file = Object.keys(OWN).find((k) => url.endsWith(k));
    if (!file) return r;
    let text = Buffer.from(r.source).toString();
    for (const [f, name] of Object.entries(OWN[file])) {
      const head = new RegExp(`export (async )?function ${f}\\(`), long = ['readBody', 'enter', 'lookAtPiece'].includes(f);
      if (!head.test(text)) { fs.writeSync(2, `pieces.inside.mjs: there is no ${f} in ${file}\n`); continue; }
      text = text.replace(head, (_, async = '') => `export const ${f} = (...a) => globalThis.${long ? 'takesLong' : 'takesTime'}('${name}', own_${f}, a);\n${async}function own_${f}(`);
    }
    return { ...r, source: text };
  },
});
for (const [on, k, name] of [[zlib, 'crc32', 'the sum'], [Buffer, 'allocUnsafeSlow', 'room for a piece'], [Buffer.prototype, 'copy', 'copying what came in']]) { const f = on[k]; on[k] = function (...a) { return clock(name, f, this, a); }; }
{ const { from } = Buffer; Buffer.from = function (...a) { return a[0]?.length > 262_144 || a[2] > 262_144 ? clock('a copy of its own size', from, this, a) : from.apply(this, a); }; }
{
  const { Worker } = workers, { postMessage } = Worker.prototype;
  workers.Worker = class extends Worker {
    constructor(file, options = {}) { super(file, { ...options, execArgv: ['--import', import.meta.url, ...(options.execArgv ?? [])] }); threads.add(this); this.once('exit', () => threads.delete(this)); }
    postMessage(...a) { return clock('handing over to the thread', postMessage, this, a); }
  };
}
syncBuiltinESMExports();

const KINDS = { 1: 'small', 2: 'small', 4: 'large', 8: 'steps', 16: 'weak' }, FOR_BUFFERS = 32;      // V8 says so when it tidies up because of memory outside its heap
const gcs = [];
new PerformanceObserver((list) => { for (const e of list.getEntries()) gcs.push({ at: born + e.startTime, ms: e.duration, kind: KINDS[e.detail?.kind] ?? String(e.detail?.kind), outside: !!(e.detail?.flags & FOR_BUFFERS) }); }).observe({ entryTypes: ['gc'] });
const taken = () => { const out = { steps: Object.fromEntries(steps), gcs: gcs.splice(0) }; steps.clear(); return out; };

if (!isMainThread) {
  // Its figures go to a file, so that nothing of it wakes the loop that is measured.
  const file = path.join(process.cwd(), `thread-${threadId}-${crypto.randomBytes(3).toString('hex')}.jsonl`);
  const write = () => { const t = taken(); marks.length = 0; if (Object.keys(t.steps).length || t.gcs.length) fs.appendFileSync(file, `${JSON.stringify({ at: Date.now(), ...t })}\n`); };
  setInterval(write, 500).unref(); process.on('exit', write);
} else {
  // A round of the loop, without the time in which there was nothing to do. On Linux also how long it stood ready and got no core.
  const LINUX = process.platform === 'linux', file = `/proc/self/task/${process.pid}/schedstat`, into = Buffer.alloc(128);
  const cores = () => { if (!LINUX) return [0, 0]; const fd = fs.openSync(file), n = fs.readSync(fd, into, 0, 128, 0); fs.closeSync(fd); return into.toString('latin1', 0, n).split(' ', 2).map((x) => Number(x) / 1e6); };
  const rounds = []; let last = now(), use = performance.eventLoopUtilization(), was = cores();
  setInterval(() => {
    const t = now();
    if (t - last > 10) { const { active } = performance.eventLoopUtilization(use); if (active > 12) { const [ran, wait] = cores(); rounds.push({ at: born + last, ms: one(active), ran: one(ran - was[0]), wait: one(wait - was[1]) }); } }
    last = now(); use = performance.eventLoopUtilization(); was = cores();
  }, 5).unref();

  // Where its memory is: in the heap of JavaScript, outside of it (the pieces), in its threads, and the rest (code, stacks, what was given back and not yet to the system).
  let looks = [], busy = false;
  setInterval(async () => {
    if (busy) return; busy = true;
    const m = process.memoryUsage(); let inThreads = 0;
    for (const w of threads) try { const h = await w.getHeapStatistics?.(); if (h) inThreads += h.total_heap_size + h.external_memory; } catch { /* it has just ended */ }
    looks.push({ at: Date.now(), all: m.rss, heap: m.heapTotal, outside: m.external, windows: globalThis.held?.() ?? 0, threads: inThreads }); busy = false;
  }, 200).unref();

  let begun = performance.eventLoopUtilization(), cpu = process.cpuUsage(), from = Date.now(), ownCpu = cores();
  globalThis.figures = () => {
    const t = taken(), seconds = (Date.now() - from) / 1000, { user, system } = process.cpuUsage(cpu), mine = cores();
    const still = rounds.splice(0).map((r) => ({ ...r, what: [...marks.filter((m) => m.at < r.at + r.ms && m.at + m.ms > r.at), ...t.gcs.filter((g) => g.ms > 1 && g.at < r.at + r.ms && g.at + g.ms > r.at).map((g) => ({ ...g, name: `tidying up memory (${g.kind}${g.outside ? ', because of buffers' : ''})` }))].sort((a, b) => b.ms - a.ms).map((m) => `${m.name} ${one(m.ms)}`) }));
    const out = { from, to: Date.now(), ...t, still, looks, busy: performance.eventLoopUtilization(begun).utilization, core: (user + system) / 10_000 / seconds, loopCore: LINUX ? (mine[0] - ownCpu[0]) / 10 / seconds : null };
    marks.length = 0; looks = []; begun = performance.eventLoopUtilization(); cpu = process.cpuUsage(); ownCpu = mine; from = Date.now();
    return out;
  };
}
export const here = fileURLToPath(import.meta.url);
