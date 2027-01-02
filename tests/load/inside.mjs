// Runs inside the server while it is measured (node --import inside.mjs server.js). It answers over IPC:
//
//   { do: 'start' }   from now on each turn of the event loop is timed, and the stack is looked at every half millisecond
//   { do: 'stop' }    answers [{ ms, where, also, calls }]: each turn over `over` ms, the place in the code that took most
//                     of it, and the calls that were open then (their number comes in the header x-call). Time in which
//                     the system gave the processor to another program is not the server's and is left out
//
// A timer says little on Windows, where it is 15 ms coarse. So nothing waits here: a setImmediate that orders the next one
// keeps the loop turning, and the time between two of them is what the work of one turn took.
//
// The world outside is not asked either. What goes to another address gets an answer made up here, as large as OUTSIDE says.

import { ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import http from 'node:http';
import https from 'node:https';
import inspector from 'node:inspector';
import { syncBuiltinESMExports } from 'node:module';
import path from 'node:path';
import { fileURLToPath, urlToHttpOptions } from 'node:url';
import { Worker } from 'node:worker_threads';

const ROOT = path.resolve(fileURLToPath(import.meta.url), '../../..');
const now = () => Number(process.hrtime.bigint() / 1000n);       // microseconds, the clock the profiler uses too

// ── Who is being served ─────────────────────────────────────────
const open = new Map();                                          // number of the call → how many of it are open
const emit = http.Server.prototype.emit;
http.Server.prototype.emit = function (event, req, res, ...rest) {
  const call = (event === 'request' || event === 'upgrade') && req.headers['x-call'];
  if (call) {
    const done = () => { const left = (open.get(call) ?? 1) - 1; if (left) open.set(call, left); else open.delete(call); };
    open.set(call, (open.get(call) ?? 0) + 1);
    (event === 'request' ? res : req.socket).once('close', done);
  }
  return emit.call(this, event, req, res, ...rest);
};

// ── The turns ───────────────────────────────────────────────────
const session = new inspector.Session();
const ask = (method, params) => new Promise((done, fail) => session.post(method, params, (err, out) => (err ? fail(err) : done(out))));
const worked = () => { const { user, system } = process.threadCpuUsage(); return user + system; };
const COARSE = process.platform === 'win32' ? 15_700 : 200;      // microseconds; Windows counts a thread's work in ticks
let turns = null, over = 5000, last = 0, done = 0, seen = [];
function turn() {
  const t = now();
  if (turns === null) return;
  const calls = [...open.keys()];
  // A call that came and went within the turn is in neither list, so the one of the turn before helps too.
  if (t - last > over) turns.push([last, t, [...new Set([...seen, ...calls, ...came])], worked() - done, more, size]);
  came.clear(); more = 0; size = 0; seen = calls; done = worked(); last = now();
  setImmediate(turn);
}
const came = new Set();

// To start a program costs more the more this process has in memory: the system copies the tables of it, about 2 ms for every
// 100 MB. What is made up here for the world outside, the profiler and the largest bodies of the calls before make it larger
// than the real API, which has 300 to 400 MB. So a start counts as it would there.
const LIVE = 400 * 1024 * 1024;
let more = 0, size = 0;                                          // microseconds too many in this turn, and the memory then
const begin = ChildProcess.prototype.spawn;
if (process.platform === 'linux') ChildProcess.prototype.spawn = function (...all) {
  const from = now();
  size = process.memoryUsage.rss();
  try { return begin.apply(this, all); } finally { more += (now() - from) * Math.max(0, 1 - LIVE / size); }
};
const set = open.set.bind(open);
open.set = (key, n) => { came.add(key); return set(key, n); };

async function start(more = {}) {
  over = (more.over ?? 5) * 1000;
  session.connect();
  await ask('Profiler.enable');
  await ask('Profiler.setSamplingInterval', { interval: 500 });
  await ask('Profiler.start');
  await new Promise((r) => setTimeout(r, 30));
  turns = []; seen = []; came.clear(); done = worked(); last = now();
  setImmediate(turn);
}

const short = (url) => path.relative(ROOT, fileURLToPath(url)).replaceAll('\\', '/');
async function stop() {
  const found = turns; turns = null;
  const { profile } = await ask('Profiler.stop');
  session.disconnect();
  const nodes = new Map(profile.nodes.map((n) => [n.id, n])), above = new Map();
  for (const n of profile.nodes) for (const c of n.children ?? []) above.set(c, n.id);
  const names = new Map();
  /** The nearest line of our own code, and the function of Node or of a package it was in. */
  const nameOf = (id) => {
    if (names.has(id)) return names.get(id);
    const top = nodes.get(id).callFrame;
    let at = id, own = null;
    while (at && !own) {
      const { url, lineNumber, functionName } = nodes.get(at).callFrame;
      if (url.startsWith('file:') && !url.includes('node_modules') && !url.endsWith('/inside.mjs')) own = `${short(url)}:${lineNumber + 1} ${functionName || '(nameless)'}`;
      at = above.get(at);
    }
    const what = top.functionName || '(nameless)', lib = /node_modules[\\/]+([^\\/]+)/.exec(top.url)?.[1];
    const name = own ? (own.endsWith(` ${what}`) ? own : `${own} > ${what}`) : `${lib ?? (top.url || 'node')} > ${what}`;
    names.set(id, name);
    return name;
  };
  const times = []; let t = profile.startTime;
  for (const d of profile.timeDeltas) { t += d; times.push(t); }
  // A function of the system or of the database (they have no file) may wait for the disk or for a lock without working.
  const waits = (id) => { const { url, functionName } = nodes.get(id).callFrame; return !url && !/^\(/.test(functionName); };
  let i = 0;
  return found.map(([from, to, calls, cpu, more, size]) => {
    while (i < times.length && times[i] < from) i++;
    const sums = new Map(); let waited = 0;
    for (let j = i; j < times.length && times[j] <= to + 500; j++) {
      const name = nameOf(profile.samples[j]);
      if (/\((idle|program|root)\)$/.test(name) && !name.includes('.js')) continue;
      if (waits(profile.samples[j])) waited += Math.min(profile.timeDeltas[j], to - from);
      sums.set(name, (sums.get(name) ?? 0) + Math.min(profile.timeDeltas[j], to - from));
    }
    const sorted = [...sums].sort((a, b) => b[1] - a[1]).map(([name, us]) => [name, Math.round(us / 100) / 10]);
    return { ms: Math.round((Math.min(to - from, cpu + COARSE + waited) - more) / 100) / 10, where: `${sorted[0]?.[0] ?? '(outside of JavaScript)'}${size ? `, a program began at ${Math.round(size / 1048576)} MB` : ''}`, also: sorted.slice(0, 6), calls };
  }).filter((t) => t.ms * 1000 > over);
}

// The most memory between two questions for it, looked at every 20 ms.
let most = 0, looks = null;
const look = () => { most = Math.max(most, process.memoryUsage.rss()); };

if (process.send) process.on('message', async (m) => {
  if (m.do === 'start') { await start(m); process.send({ did: 'start' }); }
  if (m.do === 'stop') process.send({ did: 'stop', turns: await stop(), memory: process.memoryUsage.rss() });
  if (m.do === 'memory') {
    look(); const peak = most; most = 0; looks ??= setInterval(look, 20).unref();
    const { sides } = await import(new URL('../../helpers/side.js', import.meta.url).href).then((x) => x, () => ({ sides: () => [] }));
    process.send({ did: 'memory', peak, ...process.memoryUsage(), sides: await Promise.all(sides().map(async ({ module, heap }) => ({ module, heap: await heap?.() }))) });
  }
  if (m.do === 'end') { process.emit('SIGTERM'); }
});

// ── Everybody else's servers ────────────────────────────────────
const LARGE = Number(process.env.OUTSIDE ?? 1_500_000), SAYS = 'A quiet harbour at dusk, soft light on the water, one small boat.';
const item = (i) => ({ id: i, name: `item ${i}`, title: `Title ${i}`, date: '2026-12-01T10:00Z', url: `https://example.test/${i}`, links: [{ href: `https://example.test/${i}/a`, rel: 'preview' }], geometry: [{ type: 'Point', coordinates: [i / 7, i / 11] }], description: `${SAYS} ${SAYS}` });
const list = (bytes) => Array.from({ length: Math.ceil(bytes / 420) }, (_, i) => item(i));
const made = new Map();
const text = (bytes) => { if (!made.has(bytes)) { const all = list(bytes); made.set(bytes, JSON.stringify({ data: all, count: all.length })); } return made.get(bytes); };
text(LARGE); text(20_000);
const say = (body, type = 'application/json', status = 200) => new Response(body, { status, headers: { 'content-type': type } });
const completion = JSON.stringify({ model: 'made-up', choices: [{ message: { role: 'assistant', content: SAYS } }], usage: { total_tokens: 30 } });
const stream = `${SAYS.split(' ').map((w) => `data: ${JSON.stringify({ choices: [{ delta: { content: `${w} ` } }] })}\n\n`).join('')}data: [DONE]\n\n`;
const answer = (url, init) => {
  if (/groq\.com|workers-ai|\/chat\/completions/.test(url)) return String(init?.body ?? '').includes('"stream":true') ? say(stream, 'text/event-stream') : say(completion);
  if (/nasa\.gov|scryfall|eonet|worldbank|mledoze|githubusercontent|celestrak|noaa|usgs|thespacedevs|spacedevs/.test(url)) return say(made.get(LARGE));
  return say(made.get(20_000));
};
const real = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = String(input?.url ?? input);
  if (/^https?:\/\/(localhost|127\.0\.0\.1):4\d{3}\b/.test(url)) return real(input, init);
  await new Promise((r) => setTimeout(r, 5));
  return answer(url, init);
};

// The picture store is asked with node:https. It gets a server in a thread, which takes everything and says it is kept.
const store = new Worker(`
  const { parentPort } = require('node:worker_threads');
  const kept = JSON.stringify({ public_id: 'made-up', secure_url: 'https://res.cloudinary.com/test/image/upload/made-up.jpg', url: 'http://res.cloudinary.com/test/made-up.jpg', bytes: 1000, format: 'jpg', resources: [], result: 'ok', deleted: {}, total_count: 0 });
  require('node:http').createServer((req, res) => { req.resume(); req.on('end', () => { res.setHeader('content-type', 'application/json'); res.end(kept); }); }).listen(0, '127.0.0.1', function () { parentPort.postMessage(this.address().port); });
`, { eval: true });
const [storePort] = await once(store, 'message');
store.unref();
https.request = function (first, second, third) {
  const more = typeof second === 'function' ? {} : second ?? {}, said = typeof second === 'function' ? second : third;
  const o = typeof first === 'string' || first instanceof URL ? { ...urlToHttpOptions(new URL(first)), ...more } : { ...first, ...more };
  return http.request({ method: o.method, path: o.path, headers: o.headers, timeout: o.timeout, host: '127.0.0.1', port: storePort }, said);
};
https.get = (...all) => { const r = https.request(...all); r.end(); return r; };
syncBuiltinESMExports();
