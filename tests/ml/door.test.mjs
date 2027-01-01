// The time a piece waits for the server itself, at the door (services/ml/door.js) or while a thread looks at it
// (services/ml/check.js), is nobody's fault: no run is late or slow because of it. And a thread that breaks down costs no piece.
import test, { after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'sid-be-test-look-')), how = path.join(folder, 'how.json');
const look = (now) => fs.writeFileSync(how, JSON.stringify(now));
look({});
Object.assign(process.env, { SLOW_LOOK: how, ML_LOOK_MS: '2600', ML_PIECES_MB_PER_SECOND: '40', ML_AHEADS: '2', ML_PIECE_SLOW_MS: '1000', ML_PIECE_LATE_MS: '2500', ML_PIECE_FIRST_MS: '10000', ML_FEED_MS: '400', ML_AWAY_MS: '20000' });
const { browser, close, config, lanes, sleep, sumOf, tables, until } = await import('./stand.mjs');
const { feeder, madeFile, order, same: sameModel } = await import('./file.mjs');
const { checking } = await import('../../services/ml/check.js');
const { enter, unused, waitNow } = await import('../../services/ml/door.js');
const { Window, heldNow } = await import('../../services/ml/window.js');

after(async () => { checking.end(); await close(); fs.rmSync(folder, { recursive: true, force: true }); });
const same = (a, b, what) => assert.deepEqual(a, b, what), feeders = [];
afterEach(() => { look({}); for (const f of feeders.splice(0)) f.stop(); });
const feed = (...given) => { const f = feeder(...given); feeders.push(f); return f; };
const large = (modified = 1) => madeFile({ rows: 80_000, d: 30, size: 20_000, modified });                   // four pieces of 2.5 MB
const whys = (p) => p.f.ears.events.filter((e) => ['run.queued', 'run.paused'].includes(e.type)).map((e) => e.why ?? null);
/** Two people with a large file each: the first one is at work, the second one has sent all it may and could begin at once. */
async function two() {
  checking.module = '../tests/ml/slowLook.mjs'; checking.end();
  const out = [1, 2].map((i) => ({ me: browser(), file: large(i) }));
  for (const p of out) p.id = (await p.me.order(order(p.file, { ms: 1 }))).id;
  return out;
}

test('a slow thread makes nobody late and nobody slow', async () => {
  look({ ms: 1400 });                                                     // two of them one after the other take longer than a piece may
  const [a, b] = await two();
  for (const p of [a, b]) p.f = feed(p.me, p.id, p.file, { atOnce: 1 });
  let ready = 0, wrong = 0;
  const end = until('both are done', async () => { const l = lanes.server; wrong += l.jobs.some((j) => !j.ended && !j.window.atWork) || l.ahead.some((o) => o.window.atWork) ? 1 : 0; ready += lanes.server.jobs.some((j) => j.run.id === a.id && j.waitingSince) && lanes.server.othersReady() ? 1 : 0; return (await b.me.run(b.id)).finishedAt; }, 90_000);
  for (const p of [a, b]) { const run = await p.me.ends(p.id, 90_000); same([run.status, run.code], ['done', null]); await sameModel(p.me, p.id, p.file); }
  await end;
  same(wrong, 0, 'only who is at work goes first at the door');
  assert.ok(ready > 0, 'somebody else was ready while the first one waited');
  for (const p of [a, b]) same(whys(p), ['new'], 'nobody went back into the line');
});

test('in the line: whoever was told to come back later is not late before that, and is afterwards', async () => {
  const [busy, me, next] = [browser(), browser(), browser()], file = madeFile({ rows: 20_000 }), long = (await busy.slow({ ms: 20, steps: 5000 })).id;
  await until('the slot is taken', () => lanes.server.jobOf(long));
  const { id } = await me.order(order(file)), other = await next.order(order(file)), ears = me.listen(id), lateOf = () => tables().q.runById.get({ id }).late;
  const window = await until('it is asked for pieces', () => lanes.server.aheadOf(id)?.window); Object.assign(window, { begun: true, since: Date.now() });
  window.keeps(window.next, Date.now() + 4000);                          // as with a 503 at the door
  await sleep(3800); same([lateOf(), lanes.server.aheadOf(id)?.window === window], [0, true]);
  await until('its own time is over', () => lateOf() === 1);
  ears.close(); for (const [p, run] of [[me, id], [next, other.id], [busy, long]]) await p.del(`/runs/${run}`);
});

test('a thread that hangs or dies: the page hears when to come back, the place is free again, and no piece is lost', async () => {
  for (const [fault, longest] of [[{ hangs: true }, 9000], [{ dies: true }, 6000]]) {
    const [a] = await two(), body = a.file.piece(0, 0), put = () => a.me.put(`/runs/${a.id}/pieces/0/0`, body, { headers: { 'x-piece-sum': sumOf(body) } });
    look({}); await until('it is asked for pieces', async () => (await a.me.run(a.id)).feed?.want.length);
    look(fault);
    const from = Date.now(), no = await put();
    same([no.http, no.code], [503, 'BUSY']); assert.ok(no.retryAfterMs >= 1000 && Date.now() - from < longest, `${Date.now() - from} ms`);
    same([heldNow(), lanes.server.windowOf(a.id).coming.size], [0, 0], 'nothing of it is in memory');
    assert.ok(lanes.server.windowOf(a.id).ours() > 0, 'the time is the one of the server');
    look({}); a.f = feed(a.me, a.id, a.file);
    const run = await a.me.ends(a.id, 60_000);
    same([run.status, run.code], ['done', null]); await sameModel(a.me, a.id, a.file); a.f.stop();
    await until('all is quiet', () => { for (const l of Object.values(lanes)) for (const r of l.rows()) tables().q.pause.run({ id: r.id, why: 'user', until: Date.now() + 1000, at: Date.now() }); return Object.values(lanes).every((l) => !l.jobs.length); });
  }
});

test('a piece that broke off after its first bytes costs the others nothing at the door', async () => {
  const [a] = await two(), { port } = new URL(a.me.base), { PIECES } = config, { perSecond } = PIECES; await until('it is asked for a piece', async () => (await a.me.run(a.id)).feed?.want.length);
  await until('nothing waits', () => waitNow() === 0);
  PIECES.perSecond = 2 ** 19;                                             // this one would take eight seconds
  try {
    const req = http.request({ port, method: 'PUT', path: `/api/ml/runs/${a.id}/pieces/0/0`, headers: { origin: 'http://localhost:3170', 'x-real-ip': a.me.from, 'x-client-key': a.me.key, 'x-player': '1', 'x-piece-sum': '1', 'content-type': 'application/octet-stream', 'content-length': 2 ** 22 } });
    req.on('error', () => {}); req.write(Buffer.alloc(1000));
    await until('it is on its way', () => [...(lanes.server.windowOf(a.id)?.coming.values() ?? [])].some((one) => one.came > 0)); assert.ok(waitNow() > 3000, `${waitNow()} ms`);
    req.destroy(); await until('its place is free', () => heldNow() === 0);
    assert.ok(waitNow() < 60, `${waitNow()} ms`);
  } finally { PIECES.perSecond = perSecond; }
  a.f = feed(a.me, a.id, a.file); same((await a.me.ends(a.id, 60_000)).status, 'done'); await sameModel(a.me, a.id, a.file);
});

test('the time of the server is counted for each piece, and only while it lasts', async () => {
  const window = new Window({ parts: 9, passes: 1, d: 4, max: 2 ** 24 }), near = (ms, wanted) => assert.ok(ms > wanted - 15 && ms < wanted + 400, `${ms} instead of ${wanted}`);
  const first = window.reserve(0, 0, () => new Error('lost')); window.keeps(0); await sleep(120); window.goes(0); const was = window.ours(); near(was, 120);
  await sleep(150); same(window.ours(), was, 'the line of the visitor is its own affair');
  window.keeps(0, Date.now() + 100); await sleep(300); near(window.ours(), was + 100); assert.ok(window.ours() <= was + 101, 'a page that waits longer than it has to does so itself');
  for (let i = 0; i < 20; i++) window.keeps(0, Date.now() + 5000);
  assert.ok(window.ours() < was + 300, 'asking again and again wins nothing');
  window.goes(0); const at = window.ours();
  same(window.ours(1), 0); assert.ok(first.put(Buffer.alloc(8)));
  same([window.take().ours, window.ours()], [at, 0]);
  // A smaller window for it: what has no place any more is sent again later, and nobody kept it waiting meanwhile.
  window.reserve(0, 3, () => new Error('no room')); window.keeps(3); window.resize(window.size); window.resize(2 ** 24); await sleep(50); same(window.ours(3), 0);
  window.close();
});

test('at the door: runs at work first, one in four is whoever waits longest, and who leaves costs nothing', async () => {
  await until('nothing waits', () => waitNow() === 0);
  const came = [], MB = 2 ** 20, gone = () => new Error('gone'), ask = (name, atWork, bytes = 4 * MB) => { const req = new EventEmitter(), one = {}; return { req, one, over: enter(req, { bytes, window: { atWork }, one }, gone).then(() => came.push(name), (err) => came.push(`${name} ${err.message}`)) }; };
  const from = performance.now(), list = [ask('0', false), ...['a', 'b', 'c'].map((n) => ask(n, false)), ...['W', 'X', 'Y', 'Z'].map((n) => ask(n, true))];
  assert.ok(waitNow() > 600, `${waitNow()} ms`);
  const full = waitNow();
  list[2].req.emit('close'); list[3].one.end(new Error('not wanted'));
  assert.ok(waitNow() <= full - 190, `their 8 MB are not waited for any more: ${full} ms before, ${waitNow()} now`);
  await Promise.all(list.map((l) => l.over));
  const took = performance.now() - from;
  same(came.slice(0, 3), ['0', 'b gone', 'c not wanted']);
  const rest = came.slice(3); same(rest.filter((n) => n !== 'a'), ['W', 'X', 'Y', 'Z']); assert.ok(rest.indexOf('a') < 4, `the one that waits longest comes before the last one at work: ${rest}`);
  assert.ok(took > 5 * 100 - 100 && took < 4000, `${took} ms for 24 MB at 40 MB a second`);
  for (const { req } of list) same(req.listenerCount('close'), 0);
  const before = waitNow(); await ask('large', false, 20 * MB).over; unused(20 * MB); assert.ok(waitNow() <= before + 1, 'what did not come is given back');
});
