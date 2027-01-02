// where: 'auto': the server picks the place where a run is done first, and moves it over while it waits when that changes.
import test, { after, afterEach } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { ML_GPU_ON_MS: '2500', ML_GUEST_AT_ONCE: '6' });
const { browser, bytes, close, db, lanes, log, second, sleep, tables, until, unpack, worker } = await import('./stand.mjs');
const { feeder, madeFile, order, same: sameModel } = await import('./file.mjs');

after(close);
const same = (a, b, what) => assert.deepEqual(a, b, what), pc = worker();
let beating = null;
const on = async (more = {}) => { clearInterval(beating); await pc.beat(more); beating = setInterval(() => pc.beat(more).catch(() => {}), 500); };
const off = async () => { clearInterval(beating); await pc.beat({ off: true }); };
after(() => clearInterval(beating));
// Whatever a test left behind when it failed is no fault of the next one.
afterEach(async () => {
  await off();
  lanes.server.closed = null;
  for (const lane of Object.values(lanes)) { for (const run of lane.rows()) db.prepare('DELETE FROM ml_runs WHERE id = ?').run(run.id); for (const job of [...lane.jobs]) job.stop(); }
  await until('all is quiet', () => Object.values(lanes).every((l) => !l.jobs.length && !l.rows().length));
});
// By the first values of pace.js: 1e10 steps are 15.6 s on the server and 5.7 s on the card, 1e6 are 0.6 and 5 s.
const LARGE = { steps: 100_000, ms: 100 }, SMALL = { steps: 10, ms: 1 }, auto = (me, params, more) => me.order({ model: 'test-slow', where: 'auto', params, ...more });
const line = (id) => tables().q.runById.get({ id });
const whys = (id) => tables().p.events.all({ id, after: 0, limit: 200 }).filter((e) => e.type === 'run.queued').map((e) => JSON.parse(e.body).why);
const moved = (id) => tables().p.events.all({ id, after: 0, limit: 200 }).filter((e) => e.type === 'run.log').flatMap((e) => JSON.parse(e.body).lines).filter((l) => l.what === 'moved').map((l) => [l.from, l.to]);
const stopAll = async (...list) => { for (const [me, id] of list) await me.post(`/runs/${id}/stop`); await until('all is quiet', () => Object.values(lanes).every((l) => !l.jobs.length && !l.rows().length)); };

test('it takes the place where it is done first, and says which one', async () => {
  const me = browser(), only = await auto(me, LARGE);
  same([only.where, only.auto], ['server', true], 'the card is off');
  await stopAll([me, only.id]);
  await on();
  const large = await auto(me, LARGE), small = await auto(me, SMALL);
  same([large.where, small.where, small.auto], ['gpu', 'server', true]);
  const run = await me.ends(small.id), ears = me.listen(small.id);
  await ears.done;
  same([run.status, run.auto, ears.events[0].where], ['done', true, 'server']);
  const [ordered] = ears.of('log').flatMap((e) => e.lines);
  same({ ...ordered, at: 0 }, { at: 0, what: 'ordered', where: 'server', auto: true });
  // Somebody who chose is where they wanted, also when it takes longer there.
  const mine = await me.order({ model: 'test-slow', where: 'server', params: LARGE });
  same([mine.where, mine.auto], ['server', false]);
  await stopAll([me, large.id], [me, mine.id]);
  await off();
});

test('a long line: the next one goes to the other place, and the same order twice is one run', async () => {
  await on();
  const me = browser(), busy = await me.order({ model: 'test-slow', where: 'server', params: { steps: 1_000_000, ms: 150 } });
  await me.runs(busy.id);
  const order = { model: 'test-slow', where: 'auto', params: SMALL, request: 'A'.repeat(22) }, a = await me.post('/runs', order), b = await me.post('/runs', { ...order, where: 'auto' });
  same([a.data.run.where, b.data.run.id === a.data.run.id], ['gpu', true], 'there it would wait for minutes');
  await stopAll([me, busy.id], [me, a.data.run.id]);
  await off();
});

test('it moves over when the other place would be done clearly sooner, keeps its turn, and only if it was left open', async () => {
  const me = browser(), busy = await me.order({ model: 'test-slow', where: 'server', params: { steps: 1_000_000, ms: 150 } });
  await me.runs(busy.id);
  const ada = browser(), chosen = await ada.order({ model: 'test-slow', where: 'server', params: LARGE }), a = await auto(ada, LARGE), ben = browser(), b = await auto(ben, LARGE), ears = ada.listen(a.id), at = line(a.id).queuedAt;
  same([a.where, b.where], ['server', 'server']);
  await on();
  await until('both are over there', () => line(a.id).lane === 'gpu' && line(b.id).lane === 'gpu');
  const now = await ada.run(a.id);
  same([now.where, now.auto, now.status, line(a.id).queuedAt, line(a.id).moves], ['gpu', true, 'queued', at, 1]);
  same([whys(a.id), moved(a.id)], [['new', 'moved'], [['server', 'gpu']]]);
  await until('it is told', () => ears.of('queued').some((e) => e.why === 'moved' && e.where === 'gpu' && e.position >= 1));
  same([line(chosen.id).lane, line(chosen.id).moves], ['server', 0]);
  // Who came first stands first there too.
  same(lanes.gpu.order().map((r) => r.id), [a.id, b.id]);
  // The card goes: a place that is gone holds nobody.
  await off();
  await until('back again', () => line(a.id).lane === 'server' && line(b.id).lane === 'server');
  same([line(a.id).moves, whys(a.id).at(-1)], [2, 'moved']);
  // Twice is enough, as long as the place it has is there.
  await on();
  await sleep(1500);
  same([line(a.id).lane, line(b.id).lane], ['server', 'server']);
  await stopAll([me, busy.id], [ada, a.id], [ada, chosen.id], [ben, b.id]);
  await off();
});

test('for a little it does not move, and not when it has begun', async () => {
  const me = browser(), busy = await me.order({ model: 'test-slow', where: 'server', params: { steps: 1_000_000, ms: 10 } });      // 15 s
  await me.runs(busy.id);
  const a = await auto(me, SMALL);
  await on();
  await sleep(1500);
  same([line(a.id).lane, line(a.id).moves], ['server', 0], 'the card would be 10 s sooner');
  await stopAll([me, busy.id], [me, a.id]);
  const long = await me.order({ model: 'test-slow', where: 'server', params: { steps: 1_000_000, ms: 150 } });
  await me.runs(long.id);
  db.prepare('UPDATE ml_runs SET auto = 1 WHERE id = ?').run(long.id);
  await sleep(1300);
  same(line(long.id).lane, 'server');
  await stopAll([me, long.id]);
  await off();
});

test('moved by hand it stays: the visitor has chosen', async () => {
  const me = browser(), busy = await me.order({ model: 'test-slow', where: 'server', params: { steps: 1_000_000, ms: 150 } });
  await me.runs(busy.id);
  await on({ busy: 'other' });
  const a = await auto(me, { steps: 1_000_000, ms: 150 }), to = a.where === 'gpu' ? 'server' : 'gpu', moving = await me.post(`/runs/${a.id}/move`, { where: to });
  same([moving.http, moving.data?.run.where, moving.data?.run.auto], [200, to, false], moving.text);
  await sleep(1300);
  same([line(a.id).lane, line(a.id).auto], [to, 0]);
  const no = await me.post(`/runs/${a.id}/move`, { where: 'auto' });
  same([no.http, no.code, no.field], [400, 'VALIDATION', 'where']);
  await stopAll([me, busy.id], [me, a.id]);
  await off();
});

test('when neither can, the refusal is the one that says most', async () => {
  const me = browser(), ask = (order) => me.post('/runs', { where: 'auto', data: null, ...order });
  const far = await ask({ model: 'test-slow', params: { steps: 1_000_000, ms: 1000 } });
  same([far.http, far.code], [413, 'TOO_BIG'], 'the card is off, and that helps nobody');
  lanes.server.closed = { why: 'x', at: 1 };
  const closed = await ask({ model: 'test-slow', params: SMALL });
  same([closed.http, closed.code, closed.data.where], [503, 'PLACE_OFF', null], closed.text);
  await on();
  const there = await ask({ model: 'test-slow', params: SMALL });
  same([there.http, there.data.run.where], [202, 'gpu']);
  lanes.server.closed = null;
  await stopAll([me, there.data.run.id]);
  const nothing = await ask({ model: 'nothing-like-it' }), unfit = await ask({ model: 'linear-regression', data: null });
  same([nothing.code, unfit.code], ['NO_MODEL', 'UNFIT']);
  await off();
  const old = await ask({ model: 'test-slow', params: SMALL, where: 'moon' });
  same([old.http, old.code, old.field], [400, 'VALIDATION', 'where']);
});

test('own numbers, a saved table and a file go the same way, and come out the same after a move', async () => {
  const me = browser(), busy = await browser().order({ model: 'test-slow', where: 'server', params: { steps: 1_000_000, ms: 150 } });
  await until('the place is taken', () => lanes.server.jobs.length === 1);
  const X = Float64Array.from({ length: 600 }, (_, i) => Math.sin(i)), set = await me.save('Mine', X, ['a', 'b', 'c'].map((name) => ({ name, kind: 'number' })));
  const own = await me.post('/runs', bytes({ run: { model: 'linear-regression', where: 'auto' }, d: 2, target: { name: 'y', kind: 'number' }, y: true }, X.subarray(0, 400), X.subarray(400)));
  const table = await me.order({ model: 'linear-regression', where: 'auto', data: { dataset: set.id, recipe: { target: 'c' } } });
  same([own.data.run.where, table.where], ['server', 'server']);
  const other = browser(), file = madeFile({ rows: 30_000 }), third = await other.order({ ...order(file), where: 'auto' });
  await on();
  await until('all are at the card', () => [own.data.run.id, table.id, third.id].every((id) => line(id).lane === 'gpu'));
  const first = await until('called', async () => (await pc.get('/ml-next')).data.runId), job = unpack((await pc.get(`/ml-job/${first}`)).buf, { rows: 2e6 });
  // Both are ready there, and who came over first was called first.
  const two = [own.data.run.id, table.id], rest = two.find((one) => one !== first);
  assert.ok(two.includes(first));
  same([job.head.runId, job.head.n, job.head.d, job.X[0]], [first, 200, 2, 0]);
  await pc.post('/ml-stopped', { runId: first });
  await off();
  const f = feeder(other, third.id, file);
  await until('back on the server', () => line(rest).lane === 'server' && line(third.id).lane === 'server');
  lanes.server.jobs[0].stop();
  const run = await me.ends(rest);
  same([run.status, run.data.rows], ['done', 200]);
  await other.ends(third.id);
  await sameModel(other, third.id, file);
  f.stop();
  assert.ok(busy);
});

test('a database from before gets the three columns, and its runs are what they were', async () => {
  const server = await second(), me = browser({ base: server.base }), run = await me.slow({ steps: 2 });
  await me.ends(run.id);
  await server.in("db.exec('ALTER TABLE ml_runs DROP COLUMN auto; ALTER TABLE ml_runs DROP COLUMN moves; ALTER TABLE ml_runs DROP COLUMN starts'); return 1");
  await server.kill();
  const next = await second({ folder: server.folder }), you = browser({ base: next.base, key: me.key }), old = await you.run(run.id);
  same([old.status, old.auto], ['done', false], next.said.slice(-500));
  same((await you.ends((await you.order({ model: 'test-slow', where: 'auto', params: SMALL })).id)).auto, true);
  await next.kill();
  same(log.filter((l) => /could not change its place|could not be compared/.test(l)), []);
});
