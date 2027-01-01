// A large file in pieces: what is in memory never grows beyond the window, whoever is slow, silent or gone doesn't hold
// the slot, and however often a run gives it back, its model is the one it would have been.
import test, { after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';

Object.assign(process.env, { ML_PIECE_LATE_MS: '2500', ML_PIECE_FIRST_MS: '2500', ML_PIECE_STILL_MS: '1000', ML_PIECE_END_MS: '4000', ML_AWAY_MS: '1500', ML_KEEP_MS: '100', ML_SERVER_SLICE_MS: '400', ML_FEED_MS: '400', ML_IP_AT_ONCE: '4' });
const { base, browser, bytes, close, config, db, lanes, log, sleep, sumOf, tables, until, unpack } = await import('./stand.mjs');
const { all, feeder, madeFile, order, same } = await import('./file.mjs');
const { comingNow, heldNow, largest } = await import('../../services/ml/window.js');

after(close);
// Each test begins with empty lines, also when the one before it went wrong.
afterEach(async () => {
  for (const lane of Object.values(lanes)) { for (const run of lane.rows()) db.prepare('DELETE FROM ml_runs WHERE id = ?').run(run.id); for (const job of [...lane.jobs]) job.stop(); }
  await until('all is quiet', () => Object.values(lanes).every((l) => !l.jobs.length && !l.rows().length));
});
test('learned from a file as it would be in the browser, and nothing of it stays', async () => {
  const me = browser(), file = madeFile({ rows: 60_000 }), { id } = await me.order(order(file)), f = feeder(me, id, file), run = await me.ends(id);
  assert.deepEqual([run.status, run.code, run.passes, run.step], ['done', null, 2, run.of], log.slice(-3).join('\n'));
  await same(me, id, file);
  assert.deepEqual([heldNow(), comingNow()], [0, 0]);
  await until('what it was given is gone', () => ['inputs', 'keeps'].every((t) => tables().own.prepare(`SELECT COUNT(*) FROM ${t}`).pluck().get() === 0 && !(fs.existsSync(path.join(config.DATA_DIR, t)) && fs.readdirSync(path.join(config.DATA_DIR, t)).length)));
  await f.ears.done;
  assert.deepEqual(f.ears.of('progress').flatMap((e) => e.pieces ?? []), all(file).slice(0, f.ears.of('progress').flatMap((e) => e.pieces ?? []).length));
  assert.ok(!f.answers.some(([, status]) => status >= 400), JSON.stringify(f.answers));
});

test('three people with files take turns, and each gets the model of an undisturbed run', async () => {
  const people = [1, 2, 3].map((k) => ({ me: browser(), file: madeFile({ rows: 50_000 + k * 5000, size: 2500, modified: k }) }));
  let most = 0, atWork = 0;
  for (const p of people) { p.id = (await p.me.order(order(p.file, { ms: 25 }))).id; p.f = feeder(p.me, p.id, p.file); }
  const watch = setInterval(() => { most = Math.max(most, heldNow()); atWork = Math.max(atWork, lanes.server.jobs[0] ? 1 : 0); }, 5);
  for (const p of people) p.run = await p.me.ends(p.id, 150_000);                // a dozen turns, and on a full computer a process needs seconds to begin
  clearInterval(watch);
  for (const p of people) { assert.deepEqual([p.run.status, p.run.code], ['done', null]); await same(p.me, p.id, p.file); }
  assert.ok(people.reduce((n, p) => n + p.run.pauses, 0) >= 3, JSON.stringify(people.map((p) => p.run.pauses)));
  assert.ok(people.some((p) => p.f.ears.of('queued').some((e) => e.why === 'slice')));
  assert.ok(most <= 80 * 1024 * 1024, `${most}`);
});

test('whoever lost the window hears that nothing is wanted, and every refusal says so too', async () => {
  const file = madeFile({ rows: 60_000 }), people = [1, 2, 3].map(() => browser()), body = file.piece(0, 0), put = (me, id, at) => me.put(`/runs/${id}/pieces/${at}`, body, { headers: { 'x-piece-sum': sumOf(body) } });
  const [a, b, c] = people, first = (await a.order(order(file, { ms: 40 }))).id, f = feeder(a, first, file);
  await until('it learns', async () => (await a.run(first)).step > 0);
  // Two more stand behind it. Nobody can say yet how long a file takes here, so nobody does, and only the next one gets a window.
  const second = (await b.order(order(file, { ms: 1 }))).id, third = (await c.order(order(file, { ms: 1 }))).id;
  const waits = await c.run(third);
  assert.deepEqual([waits.position, waits.feed.want, waits.feed.window.max], [2, [], 0]);
  const no = await put(c, third, '0/0');
  assert.deepEqual([no.http, no.code, no.data.feed], [409, 'NOT_WANTED', waits.feed]);
  // A pause: the last wish is an empty one, and a piece that was on its way hears the same.
  await a.post(`/runs/${first}/pause`);
  await until('it is paused', async () => (await a.run(first)).status === 'paused');
  f.stop();
  await until('the wish is taken back', () => f.ears.of('feed').at(-1).want.length === 0);
  const paused = await put(a, first, `0/${f.ears.of('feed').at(-1).part}`);
  assert.deepEqual([paused.code, paused.data.feed.want, paused.retryAfterMs], ['NOT_WANTED', [], undefined]);
  // It goes on behind the others. Who listens from now on hears it as well.
  await a.post(`/runs/${first}/resume`, { print: file.print });
  const again = a.listen(first, 1e6);
  await until('the stream says so', () => again.of('feed').length > 0);
  assert.deepEqual(again.of('feed')[0].want, []);
  // One page after the other sends. On a slow computer the runs of the others pause meanwhile, as away or late, and go on when their page is back.
  for (const [me, id] of [[b, second], [c, third], [a, first]]) {
    const g = feeder(me, id, file);
    const run = await until('the end of a run', async () => { const r = await me.run(id); if (r.status === 'paused') await me.post(`/runs/${id}/resume`, { print: file.print }); return r.finishedAt ? r : null; });
    assert.equal(run.status, 'done'); g.stop();
  }
  await same(a, first, file);
});
test('one address with as many large files as it may have: whoever comes from elsewhere has a turn soon', async () => {
  const { from } = browser(), crowd = [browser({ from }), browser({ from })], runs = [], turns = [], { begin } = lanes.server;
  assert.ok(config.LIMITS.pieceBytes.account === 24 * 1024 ** 3);      // so many bytes never run out here: it is the slices that count
  lanes.server.begin = function (run, more) { turns.push(run.id); return begin.call(this, run, more); };
  try {
    for (const me of crowd) for (const modified of [1, 2]) { const file = madeFile({ rows: 250_000, size: 2500, modified }), { id } = await me.order(order(file, { ms: 25 })); runs.push({ me, id, f: feeder(me, id, file) }); }
    const more = await browser({ from }).post('/runs', order(madeFile({ modified: 9 }), {}, { where: 'server' }));
    assert.deepEqual([more.http, more.code], [429, 'TOO_MANY'], more.text);
    await until('the address is busy with itself', () => turns.length > 2);
    const [small, large] = [browser(), browser()], at = turns.length, file = madeFile({ rows: 20_000, size: 2500, modified: 5 }), one = (await small.slow({ steps: 2 })).id, two = (await large.order(order(file, { ms: 5 }))).id, f = feeder(large, two, file);
    for (const [me, id, most] of [[small, one, 2], [large, two, 3]]) {
      assert.equal((await me.ends(id)).status, 'done');
      const before = new Set(turns.slice(at, turns.indexOf(id))); before.delete(one);
      assert.ok(before.size < most, `${before.size} runs of the address went first`);
    }
    f.stop();
    for (const r of runs) assert.equal((await r.me.run(r.id)).finishedAt, null, 'the large ones are still at it');
  } finally { lanes.server.begin = begin; for (const r of runs) { r.f.stop(); await r.me.del(`/runs/${r.id}`); } }
});
test('the told wait behind a file knows the line it comes over', async () => {
  const file = madeFile({ rows: 60_000 }), [a, b] = [browser(), browser()], ran = async (slow) => { const id = (await a.order(order(file, { ms: 1 }))).id, g = feeder(a, id, file, { slow, atOnce: 1 }), run = await a.ends(id); g.stop(); return run; };
  await ran(120);                                                        // the files of the tests before came quickly, and they count a little still
  const long = (await ran(120)).ms, { id } = await a.order(order(file, { ms: 1 }));
  // The file as a whole takes as long as the last time, give or take.
  const rest = lanes.server.rest(tables().q.runById.get({ id }));
  assert.ok(rest > long / 2 && rest < long * 2, `${rest} expected, ${long} the last time`);
  // Whoever comes now waits for its slice and not for all of it, and for the small run that goes first because no piece is here yet.
  const slice = config.SERVER.sliceMs, small = lanes.server.pace.start, behind = (await b.slow({ steps: 1 })).id, told = (await b.run(behind)).estimateMs ?? 0, { estimateMs } = (await b.get('/status')).data.server, g = feeder(a, id, file, { slow: 120, atOnce: 1 });
  assert.ok(told <= slice + 50, `${told} told`);
  assert.ok(estimateMs >= slice && estimateMs <= slice + Math.max(300, small) + 200, `${estimateMs} told, a slice is ${slice}, a small run ${small}`);
  assert.equal((await a.ends(id)).status, 'done'); g.stop();
});

test('however much is sent at once: never more than the window, and only from whoever is next', async () => {
  const people = Array.from({ length: 5 }, (_, k) => ({ me: browser(), file: madeFile({ rows: 400_000, d: 30, size: 20_000, modified: k }) }));
  const bodies = Array.from({ length: 8 }, (_, part) => people[0].file.piece(0, part));          // first: it takes seconds, and then nobody would be waiting any more
  await sleep(50);
  for (const p of people) p.id = (await p.me.order(order(p.file, { ms: 60 }))).id;
  let most = 0, coming = 0;
  const watch = setInterval(() => { most = Math.max(most, heldNow()); coming = Math.max(coming, comingNow()); }, 2);
  const answers = [], send = async ({ me, id, file }, part, body) => { const a = await me.put(`/runs/${id}/pieces/0/${part}`, body, { headers: { 'x-piece-sum': sumOf(body) } }); answers.push(a.code ?? (a.data.taken ? 'taken' : 'have')); return file; };
  await Promise.all(people.flatMap((p) => bodies.flatMap((body, part) => [send(p, part, body), send(p, part, body)])));
  clearInterval(watch);
  const room = 4 * 1024 * 1024;
  assert.ok(most <= (64 + 16) * 1024 * 1024 + 2 * room, `${most / 1e6} MB`);
  assert.ok(coming <= 8, `${coming} at once`);
  assert.ok(answers.includes('NOT_WANTED') && answers.includes('taken') && !answers.some((a) => a === 'FAILED'), [...new Set(answers)].join());
  for (const p of people) await p.me.post(`/runs/${p.id}/stop`);
  await until('all are out', () => heldNow() === 0);
});

test('a damaged piece, a wrong one, one that is too large, packed ones, and the same twice', async () => {
  const bomb = zlib.gzipSync(Buffer.alloc(100e6)), file = madeFile({ rows: 40_000 }), good = file.piece(0, 0);
  const me = browser(), { id } = await me.order(order(file, { ms: 1 })), put = (body, at = '0/0', headers = { 'x-piece-sum': sumOf(body) }) => me.put(`/runs/${id}/pieces/${at}`, body, { headers });
  const ears = me.listen(id);
  const remade = (change) => { const p = unpack(good), head = { d: 4, pass: 0, part: 0, of: file.parts, from: 0 }, next = { head, X: Float32Array.from(p.X), y: Float32Array.from(p.y) }; change(next); return bytes(next.head, next.X, next.y); };
  const cases = {
    'a bit that fell over': [put(good.map((b, i) => (i === 500 ? b ^ 1 : b)), '0/0', { 'x-piece-sum': sumOf(good) }), 422, 'SUM'],
    'no checksum': [put(good, '0/0', { 'x-piece-sum': null }), 400, 'VALIDATION'],
    'another number': [put(file.piece(0, 1)), 400, 'VALIDATION'],
    'beyond the end': [put(remade((p) => { p.head.from = 39_990; })), 400, 'VALIDATION'],
    'spans that do not add up': [put(remade((p) => { p.head.spans = [[0, 10], [20, 10]]; })), 400, 'VALIDATION'],
    'no number': [put(remade((p) => { p.X[7] = NaN; })), 400, 'VALIDATION'],
    'other columns': [put(remade((p) => { p.head.d = 2; p.y = new Float32Array(10_000); })), 400, 'VALIDATION'],
    'noise': [put(Buffer.alloc(5000, 7)), 400, 'VALIDATION'],
    'no such pass': [put(good, '7/0'), 409, 'NOT_WANTED'], 'no such part': [put(good, '0/99'), 409, 'NOT_WANTED'], 'far ahead': [put(good, '1/7'), 409, 'NOT_WANTED'],
    'a bomb': [put(bomb, '0/0', { 'x-piece-sum': '1', 'content-encoding': 'gzip' }), 413, 'TOO_LARGE'],
    'another packing': [put(good, '0/0', { 'x-piece-sum': sumOf(good), 'content-encoding': 'br' }), 400, 'VALIDATION'],
  };
  for (const [name, [asked, status, code]] of Object.entries(cases)) { const a = await asked; assert.deepEqual([a.http, a.code], [status, code], `${name}: ${a.text}`); }
  assert.ok((await put(good, '1/7')).data.feed.want.length, 'the answer says what is wanted');
  assert.deepEqual((await put(zlib.gzipSync(good), '0/0', { 'x-piece-sum': sumOf(good), 'content-encoding': 'gzip' })).data, { taken: true });
  assert.deepEqual((await put(good)).data, { taken: false, have: true });
  ears.close();
  const f = feeder(me, id, file), run = await me.ends(id);
  assert.equal(run.status, 'done', run.code);
  await same(me, id, file);
  assert.equal((await put(good)).http, 410);
  f.stop();
});

/** Begins to send and then says nothing more, or a little now and then. */
function trickle(me, id, { bytes: first = 0, every = 0 } = {}) {
  const url = new URL(`${base}/ml/runs/${id}/pieces/0/0`), out = { answer: null, closed: false };
  const req = http.request({ host: url.hostname, port: url.port, path: url.pathname, method: 'PUT', headers: { origin: 'http://localhost:3170', 'x-real-ip': me.from, 'x-client-key': me.key, 'x-player': '1', 'content-type': 'application/octet-stream', 'content-length': 100_000, 'x-piece-sum': '1' } });
  req.on('response', (res) => { let text = ''; res.on('data', (t) => { text += t; }); res.on('end', () => { out.answer = JSON.parse(text); }); });
  req.on('error', () => { out.closed = true; });
  req.flushHeaders();
  if (first) req.write(Buffer.alloc(first));
  const timer = every ? setInterval(() => req.write(Buffer.alloc(200)), every) : null;
  out.end = () => { clearInterval(timer); req.destroy(); };
  return out;
}

test('a silent or slow sender does not hold the slot', async () => {
  for (const how of [{}, { bytes: 1000 }, { bytes: 1000, every: 100 }]) {
    const slow = browser(), good = browser(), file = madeFile({ rows: 20_000 }), a = await slow.order(order(file)), ears = slow.listen(a.id);
    await until('it is asked', () => ears.of('feed').length);
    const t = trickle(slow, a.id, how), b = await good.order(order(madeFile({ rows: 20_000, modified: 2 }))), f = feeder(good, b.id, file), t0 = performance.now(), run = await good.ends(b.id);
    assert.equal(run.status, 'done');
    assert.ok(performance.now() - t0 < 9000, `${performance.now() - t0}`);
    await until('the slow one hears about it', () => t.answer ?? t.closed, 6000);
    if (t.answer) assert.match(t.answer.code, /TOO_SLOW|NOT_WANTED|OVER/);
    t.end(); f.stop();
    await slow.post(`/runs/${a.id}/stop`);
    ears.close();
  }
});
test('others without a file go first while a file is awaited', async () => {
  const me = browser(), you = browser(), a = await me.order(order(madeFile())), ears = me.listen(a.id), t = performance.now(), b = await you.slow({ steps: 2, ms: 1 });
  assert.equal((await you.ends(b.id)).status, 'done');
  assert.ok(performance.now() - t < 2400);
  ears.close();
  await me.post(`/runs/${a.id}/stop`);
});

test('the largest piece has a place for its packs', () => { assert.ok(largest(1) < 2e6 && largest(1000) <= 4 * 1024 * 1024 + 65_536 * 8 + 65_536); });
