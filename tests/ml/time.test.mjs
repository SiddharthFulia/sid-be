// Nobody is let in whose run is expected to take longer than it may. What was seen here decides how long that is, and
// no strange run may shut a model out. Through the whole server; the test model says itself how many steps it has.
import test, { after, afterEach, before } from 'node:test';
import assert from 'node:assert/strict';
Object.assign(process.env, { ML_SERVER_RUN_MS: '', ML_SCORE_MS: '', ML_GPU_RUN_MS: '6000', ML_STOP_MS: '500' });
const { browser, close, config, db, lanes, ml, tables, until, worker } = await import('./stand.mjs');
const { paceOf } = await import('../../services/ml/pace.js'), { core, modelOf } = await import('../../services/ml/models.js'), { stepsOf } = await import('../../services/ml/plan.js');
after(close);

const { SERVER, CARD } = config, pace = lanes.server.pace, pc = worker(), LIMIT = SERVER.trainMs;
/** As if the server had just begun and nothing was seen yet. */
const fresh = () => { for (const [name, lane] of Object.entries(lanes)) Object.assign(lane.pace, { starts: [], models: new Map(), first: paceOf[name]().first }); };
before(async () => { await until('the server looks after its line', () => lanes.server.work); });
afterEach(async () => { fresh(); await until('the slot is free', () => !lanes.server.jobs.length); });

const often = (times, ...run) => { for (let i = 0; i < times; i++) pace.learn(...run); };
/** Two runs of the test model that took so many times the usual pace: from now on it is known. */
const known = (times = 1) => often(2, 'test-slow', 1e10, pace.first.start + 1e10 * pace.first.perOp * times);
/** The test model with so many steps, or as near as its settings allow. */
const sized = (ops) => { const ms = Math.min(1000, Math.ceil(ops / 1e9)); return { model: 'test-slow', params: { ms, steps: Math.round(ops / (ms * 1e3)) } }; };
const stepsFor = (ms, model = 'test-slow') => (ms - pace.start) / pace.of(model);
/** What the server says to an order. A run that was let in is stopped at once. */
async function ask(order, me = browser()) {
  const a = await me.post('/runs', { where: 'server', data: null, ...order });
  if (a.http === 202) { await me.post(`/runs/${a.data.run.id}/stop`); await me.ends(a.data.run.id, 10_000); await until('the slot is free', () => !lanes.server.jobs.length); }
  return a;
}
const yes = async (ops, why) => { const a = await ask(sized(ops)); assert.equal(a.http, 202, `${why}: ${a.text}`); };
const no = async (ops, why) => { const a = await ask(sized(ops)); assert.deepEqual([a.http, a.code], [413, 'TOO_BIG'], `${why}: ${a.text}`); return a; };

test('just under the limit is let in, just over it is not, and the sentence names the time', async () => {
  assert.equal(LIMIT, SERVER.runMs - SERVER.scoreMs);
  known();
  await yes(stepsFor(LIMIT - 2000), 'two seconds under');
  const over = await no(stepsFor(LIMIT + 2000), 'two seconds over');
  assert.equal(over.message, 'That would take about 4 min. Of the 5 min a training on the server may take, its scores need some too. Smaller settings help.');
  const far = await no(stepsFor(12 * 60_000), 'twelve minutes');
  assert.equal(far.message, 'That would take about 12 min, and a training on the server may take 5 min. Smaller settings help.');
  assert.deepEqual(far.data, { rows: 0, where: null });
});
test('a model never seen here is judged by the usual pace, and gets the benefit of the doubt', async () => {
  const [slow, quick] = [2.1, 1.9].map((times) => sized(stepsFor(LIMIT * times)));
  assert.equal(pace.models.size, 0);
  assert.equal((await ask(slow)).http, 413); assert.equal((await ask(quick)).http, 202);
  // What another model does here changes nothing of it.
  often(5, 'k-means', 1e10, 200_000);
  assert.equal((await ask(slow)).http, 413); assert.equal((await ask(quick)).http, 202);
  // Two runs that were cut off, and there is no doubt any more.
  often(2, 'test-slow', quick.params.steps * quick.params.ms * 1e3, SERVER.runMs);
  assert.equal((await ask(quick)).http, 413);
  await yes(stepsFor(LIMIT * 0.9), 'what fits is let in all the same');
});
test('one very slow run locks nobody out, and when all of them were slow a fifth is still let in and sets it right', async () => {
  const ops = stepsFor(LIMIT * 0.9), hung = [1e10, 250_000];
  pace.learn('test-slow', ...hung); await yes(ops, 'the first one hung');
  known(); known(); await yes(ops, 'ordinary ones after it');
  pace.learn('test-slow', ...hung); await yes(ops, 'one among ordinary ones');
  often(5, 'test-slow', ...hung);
  const said = await no(ops, 'after five that hung');
  assert.match(said.message, /^That would take about 19 min, and/);
  await yes(ops / 5, 'a fifth of it');
  often(3, 'test-slow', ops / 5, (ops / 5) * pace.first.perOp + pace.start);
  await yes(ops, 'after three ordinary ones');
});
test('a model that is quicker here than it says may have more', async () => {
  const ops = stepsFor(LIMIT * 2.5);
  await no(ops, 'at the usual pace'); known(1 / 3); await yes(ops, 'three times as quick');
  assert.ok(SERVER.ops >= stepsFor(LIMIT) && SERVER.ops < Infinity, 'the wall stands all the same');
});
test('with fewer rows it fits: so many are named, and they are let in', async () => {
  const model = await modelOf('neural-network'), { max } = model.params.find((p) => p.id === 'rounds'), order = (rows) => ({ model: 'neural-network', params: { rounds: max, width: 64 }, data: { set: 'moons', rows } });
  const a = await ask(order(200_000));
  assert.equal(a.http, 413, a.text);
  assert.match(a.message, /^That would take about [\d,]+ (min|hours|days), and a training on the server may take 5 min\. Fewer rows or rounds help: with these settings [\d,]+ rows fit\.$/);
  const { rows } = a.data; assert.ok(rows >= 100 && rows < 200_000, `${rows}`); assert.match(String(rows), /^\d\d0*$/);
  assert.ok(a.message.includes(rows.toLocaleString('en-US')));
  assert.equal((await ask(order(rows))).http, 202);
  assert.equal((await ask(order(Math.ceil(rows * 1.12)))).http, 413, 'and not many more');
  // A real set comes with all its rows, whatever is asked for, so no number of them is named.
  const digits = await ask({ model: 'neural-network', params: { rounds: max, width: 128, depth: 4, size: 1 }, data: { set: 'digits' } });
  assert.deepEqual([digits.http, digits.data?.rows], [413, 0], digits.text); assert.match(digits.message, /may take 5 min\. Smaller settings help\.$/);
});
test('the pictures for watching cost nobody the run', async () => {
  const order = { model: 'kernel-svm', way: 'random', data: { set: 'blobs-large', rows: 10_000 }, look: true }, { cleanParams } = await core(), params = JSON.stringify(cleanParams(await modelOf('kernel-svm'), {}));
  const steps = (look) => stepsOf({ ...order, params, rows: 10_000, columns: 2, classes: 6, look });
  const watched = async () => { const a = await ask(order); assert.equal(a.http, 202, a.text); return a.data.run.look; }, [all, bare] = [await steps(true), await steps(false)];
  assert.ok(all > bare * 1.3, `${all} and ${bare}`);
  assert.equal(await watched(), true, 'as the server begins');
  // At a pace at which it fits only without them, and then at one at which it doesn't fit at all.
  const at = (ops, times) => { pace.models.clear(); often(2, 'kernel-svm', 1e10, pace.first.start + (1e10 * (LIMIT * times - pace.first.start)) / ops); };
  at(Math.sqrt(all * bare), 1); assert.equal(await watched(), false);
  at(bare, 1.1); assert.equal((await ask(order)).http, 413);
});
test('the card has its own numbers, and only what is surely too long is refused there', async () => {
  await pc.beat();
  const gpu = lanes.gpu.pace, most = gpu.most('test-slow'), ops = (ms) => (ms - gpu.start) / gpu.of('test-slow'), me = browser(), put = (n) => me.post('/runs', { where: 'gpu', data: null, ...sized(n) });
  assert.deepEqual([CARD.trainMs, most], [6000, 60_000]);
  const under = await put(ops(55_000)); assert.equal(under.http, 202, under.text); await me.del(`/runs/${under.data.run.id}`);
  const over = await put(ops(65_000)); assert.deepEqual([over.http, over.code], [413, 'TOO_BIG'], over.text);
  assert.equal(over.message, 'That would take about 65 s, and a training on the graphics card may take 6 s. Smaller settings help.');
  // What the server can't do in time, and the card can.
  const far = await no(stepsFor(12 * 60_000), 'twelve minutes here');
  assert.equal(far.data.where, 'gpu'); assert.match(far.message, / The graphics card can take it all\.$/);
});
test('the pace of a new start comes from the steps as they are counted today, not from those in the table', async () => {
  const me = browser(), ids = [];
  for (let i = 0; i < 3; i++) { const { id } = await me.order({ model: 'k-means', data: { set: 'blobs', rows: 200_000 } }); await me.ends(id); ids.push(id); }
  // As it looks after the costs of this model became five times smaller: the table has the old steps. Each run took 20 s.
  const run = tables().q.runById.get({ id: ids[0] }), steps = await stepsOf(run);
  assert.equal(run.ops, steps, 'today both are the same');
  db.prepare('UPDATE ml_runs SET ops = ops * 5, ms = 20000 WHERE id IN (SELECT value FROM json_each(?))').run(JSON.stringify(ids));
  fresh(); await ml.learnPace();
  const seen = pace.models.get('k-means'), real = (20_000 - pace.start) / steps;
  assert.equal(seen?.length, 3); assert.ok(seen.every((one) => Math.abs(one / real - 1) < 0.01), `${seen} for ${real}`);
});
test('the page gets the numbers to say the same', async () => {
  known(2);
  const { server, gpu, limits } = (await browser().get('/status')).data;
  assert.deepEqual(server.pace, { startMs: 600, stepMs: pace.perOp, mostMs: 2 * LIMIT, models: { 'test-slow': { stepMs: 3e-6, mostMs: LIMIT } } });
  assert.deepEqual([gpu.pace.mostMs, gpu.pace.models], [60_000, {}]);
  // For a page that only knows the steps: what a model may have that was not seen here yet.
  assert.ok(Math.abs(limits.server.ops * server.pace.stepMs + server.pace.startMs - server.pace.mostMs) < 1);
});
