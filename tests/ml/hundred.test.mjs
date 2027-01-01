// A hundred people in the same minute: the door, the order, the large bodies, the room for what waits, a place that is
// switched off, and a wait of hours that isn't lost because a computer fell asleep.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

Object.assign(process.env, { ML_BODIES_AT_ONCE: '4', ML_BODY_WAIT_MS: '1200', ML_WAITING_MB: '3', ML_AWAY_MS: '400', ML_PIECE_FIRST_MS: '300', ML_PIECE_LATE_MS: '1500', ML_SERVER_DOOR_MS: '60000', ML_GUEST_NEW_MB_PER_DAY: '500', ML_IP_MB_PER_DAY: '500' });
const { base, browser, bytes, close, config, lanes, ml, sleep, tables, until, worker } = await import('./stand.mjs');
const { feeder, madeFile, order } = await import('./file.mjs');
const { Lane } = await import('../../services/ml/line.js');
const { gateNow } = await import('../../services/ml/gate.js');
const { keptBytes, waitingBytes } = await import('../../services/ml/store.js');
after(close);

const quick = { model: 'test-slow', where: 'server', params: { steps: 1 } };
/** Somebody has the slot of the server until this is called. */
async function block() {
  const me = browser(), { id } = await me.slow({ steps: 1e6, ms: 1 });
  await me.runs(id);
  return async () => { await me.post(`/runs/${id}/stop`); await me.ends(id); };
}
/** A large order of which only the first bytes come. */
function slowly(me) {
  const out = { status: null, body: '' }, size = 5 * 1024 * 1024;
  const req = http.request(`${base}/ml/runs`, { method: 'POST', headers: { origin: 'http://localhost:3170', 'content-type': 'application/octet-stream', 'content-length': size, 'x-player': '1', 'x-client-key': me.key, 'x-real-ip': me.from } }, (res) => { out.status = res.statusCode; res.on('data', (t) => { out.body += t; }); });
  req.on('error', () => {});
  req.write(Buffer.alloc(10));
  out.leave = () => req.destroy();
  return out;
}

test('large bodies: a few at a time and never all from one address; the others wait before their first byte, and then are told to come back', async () => {
  const me = browser(), you = browser(), many = [1, 2, 3, 4, 5].map(() => slowly({ ...me }));
  await until('three of one address are read', () => gateNow().now === 3 && gateNow().waiting === 2);
  // Somebody from elsewhere still has a place.
  const X = Float32Array.from({ length: 60_000 }, (_, i) => Math.sin(i)), y = Float32Array.from({ length: 20_000 }, (_, i) => i % 7), own = bytes({ d: 3, run: { model: 'linear-regression', where: 'server' } }, X, y);
  const a = await you.post('/runs', own);
  assert.equal(a.http, 202, a.text);
  await until('those who waited too long are told', () => many.filter((m) => m.status).length === 2);
  for (const m of many.filter((one) => one.status)) {
    assert.equal(m.status, 503);
    const said = JSON.parse(m.body);
    assert.deepEqual([said.code, said.retryAfterMs > 0], ['BUSY', true]);
  }
  // A place that gets free goes to the one who waits.
  const late = slowly(me); await until('one waits', () => gateNow().waiting === 1);
  many.find((m) => !m.status).leave();
  await until('and is read then', () => gateNow().waiting === 0 && gateNow().now === 3);
  assert.equal(late.status, null);
  for (const m of [...many, late]) m.leave();
  await until('nobody is left', () => gateNow().now === 0 && gateNow().waiting === 0);
  await you.ends(a.data.run.id);
});

test('the numbers of those who wait have a room of their own, and it is empty again when they are done', async () => {
  const free = await block(), kept = keptBytes(), X = Float32Array.from({ length: 300_000 }, (_, i) => Math.sin(i)), y = Float32Array.from({ length: 50_000 }, (_, i) => i % 9);
  const own = () => bytes({ d: 6, run: { model: 'linear-regression', where: 'server' } }, X, y), people = [browser(), browser(), browser()], answers = [];
  for (const me of people) answers.push(await me.post('/runs', own()));
  assert.deepEqual(answers.map((a) => a.http), [202, 202, 507], answers.map((a) => a.text).join());
  assert.match(answers[2].message, /numbers of another run/);
  assert.ok(waitingBytes() > 2.6e6 && waitingBytes() < 3 * 1024 * 1024);
  assert.equal(keptBytes(), kept);
  // Somebody who brings no numbers, or saves something, isn't touched by it.
  assert.equal((await people[2].post('/runs', quick)).http, 202);
  assert.equal((await people[2].post('/datasets', bytes({ columns: [{ name: 'a', kind: 'number' }] }, X.slice(0, 1000)))).http, 201);
  await free();
  for (const [i, me] of people.entries()) if (i < 2) assert.equal((await me.ends(answers[i].data.run.id)).status, 'done');
  await until('the room is empty', () => waitingBytes() === 0);
  assert.equal((await people[2].post('/runs', own())).http, 202);
});

test('the order: a hundred behind one address keep their own, and somebody from elsewhere is not behind all of them', () => {
  const lane = new Lane('server', config.SERVER), now = 1e12, row = (i, ipHash, ago) => ({ id: String(i).padStart(3, '0'), owner: `p${i}`, ipHash, queuedAt: now - ago, kind: 'set' });
  const school = Array.from({ length: 100 }, (_, i) => row(i, 'school', 5000 - i)), stranger = row(500, 'elsewhere', 100);
  assert.deepEqual(lane.order(school, now).map((r) => r.id), school.map((r) => r.id));
  const at = lane.order([...school, stranger], now).findIndex((r) => r.id === '500');
  assert.equal(at, config.LIMITS.ip.inFront);
  // After an hour nobody is overtaken by anybody, however many came from elsewhere.
  const old = school.map((r) => ({ ...r, queuedAt: r.queuedAt - 3_600_000 })), news = Array.from({ length: 60 }, (_, i) => row(600 + i, `new${i}`, 50));
  assert.deepEqual(lane.order([...old, ...news], now).slice(0, 100).map((r) => r.id), old.map((r) => r.id));
});

test('the door: a line that is too long lets nobody in, and says how long it is', async () => {
  const free = await block(), { rest } = lanes.server, me = browser(), you = browser();
  const first = await me.order(quick);
  lanes.server.rest = () => 70_000;
  try {
    lanes.server.seen = null;
    const no = await you.post('/runs', quick);
    assert.deepEqual([no.http, no.code], [503, 'QUEUE_FULL'], no.text);
    assert.ok(no.data.estimateMs > 60_000 && no.retryAfterMs > 0);
    assert.match(no.message, /^The line on the server is longer than an hour/);
  } finally { lanes.server.rest = rest; lanes.server.seen = null; }
  assert.equal((await you.post('/runs', quick)).http, 202);
  await free();
  assert.equal((await me.ends(first.id)).status, 'done');
});

test('a place that is switched off: nobody new, nobody is ended, nobody is thrown out, and then it goes on', async () => {
  const at = browser(), waits = browser(), me = browser(), work = await at.slow({ steps: 30, ms: 20 }); await at.runs(work.id);
  const { id } = await waits.order(quick), ears = waits.listen(id);
  await until('the first place is told', () => ears.of('place').length > 0);
  lanes.server.closed = { why: 'owner', at: Date.now() };
  const no = await me.post('/runs', quick);
  assert.deepEqual([no.http, no.code, no.data.where], [503, 'PLACE_OFF', null], no.text);
  assert.ok(no.retryAfterMs > 0 && !/[—–]/.test(no.message), no.message);
  const pc = worker(); await pc.beat({ models: ['test-slow'] });
  const other = await me.post('/runs', quick);
  assert.deepEqual([other.data.where, /graphics card/.test(other.message)], ['gpu', true], other.text);
  await pc.post('/ml-beat', { off: true });
  const there = (await me.get('/status')).data.server;
  assert.deepEqual([there.on, there.closed, there.estimateMs, there.waiting], [false, true, null, 1]);
  assert.equal((await at.ends(work.id)).status, 'done');
  await sleep(300);
  assert.equal((await waits.run(id)).status, 'queued');
  assert.equal(ears.of('place').at(-1).estimateMs, null);
  lanes.server.closed = null;
  assert.equal((await waits.ends(id)).status, 'done');
  assert.equal((await me.get('/status')).data.server.closed, undefined);
});

test('before a restart: who is at work goes on, who waits keeps the turn, new ones still get a place', async () => {
  const at = browser(), me = browser(), work = await at.slow({ steps: 30, ms: 10 }); await at.runs(work.id);
  ml.restMl();
  const { id } = await me.order(quick);
  assert.equal((await at.ends(work.id)).status, 'done');
  await sleep(300);
  assert.deepEqual([(await me.run(id)).status, lanes.server.jobs.length], ['queued', 0]);
  ml.restMl(false);
  assert.equal((await me.ends(id)).status, 'done');
});

test('away when it was their turn: back in the line they stand where they stood, and the next one did not wait for them', async () => {
  const free = await block(), me = browser(), file = madeFile({ rows: 20_000, size: 2500 }), { id } = await me.order(order(file)), { queuedAt } = tables().q.runById.get({ id });
  await sleep(30);
  const next = browser(), behind = await next.order(quick);
  // Nobody listens to the one with the file.
  const paused = await until('it pauses', async () => { const r = await me.run(id); return r.status === 'paused' ? r : null; });
  assert.equal(paused.why, 'away');
  assert.equal(tables().q.runById.get({ id }).queuedAt, queuedAt);
  const back = await me.post(`/runs/${id}/resume`, { print: file.print }), f = feeder(me, id, file);
  assert.deepEqual([back.http, back.data.run.position, (await next.run(behind.id)).position], [200, 1, 2], back.text);
  await free();
  const run = await me.ends(id); f.stop();
  assert.equal(run.status, 'done');
  assert.equal((await next.ends(behind.id)).status, 'done');
  // One that the visitor paused goes to the end: that was their wish.
  const again = await block(), two = await me.order(order(file)), { queuedAt: before } = tables().q.runById.get({ id: two.id });
  const g = feeder(me, two.id, file); await until('it is listened to', () => g.ears.http === 200);
  await me.post(`/runs/${two.id}/pause`); await sleep(20);
  await me.post(`/runs/${two.id}/resume`, { print: file.print });
  assert.ok(tables().q.runById.get({ id: two.id }).queuedAt > before);
  g.stop(); await me.del(`/runs/${two.id}`); await again();
});
