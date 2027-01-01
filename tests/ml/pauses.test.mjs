// A run with a file stops in the middle, for every reason there is, and goes on to exactly the same model: the page was
// closed, the visitor wanted it, the server was restarted or died.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { ML_PIECE_LATE_MS: '2500', ML_PIECE_FIRST_MS: '1000', ML_PIECE_STILL_MS: '1000', ML_PIECE_END_MS: '4000', ML_AWAY_MS: '1500', ML_KEEP_MS: '100', ML_SERVER_SLICE_MS: '400', ML_FEED_MS: '400' });
const { browser, close, lanes, second, tables, until } = await import('./stand.mjs');
const { all, feeder, madeFile, order, same } = await import('./file.mjs');
const { heldNow } = await import('../../services/ml/window.js');

after(close);

test('the page is closed: the run pauses, and with the same file it goes on to the same model', async () => {
  const me = browser(), file = madeFile({ rows: 50_000, size: 2500 }), { id } = await me.order(order(file, { ms: 20 })), f = feeder(me, id, file);
  await until('it has learned a few', async () => (await me.run(id)).step > 6);
  f.stop();
  const paused = await until('it pauses', async () => { const r = await me.run(id); return r.status === 'paused' ? r : null; });
  assert.ok(['away', 'late'].includes(paused.why) && paused.until > Date.now(), paused.why);
  const no = await me.post(`/runs/${id}/resume`, { print: { ...file.print, size: 5 } });
  assert.deepEqual([no.http, no.code], [409, 'OTHER_FILE']);
  const on = await me.post(`/runs/${id}/resume`, { print: file.print });
  assert.ok(['queued', 'feeding'].includes(on.data?.run.status), on.text);
  const g = feeder(me, id, file), run = await me.ends(id);
  assert.equal(run.status, 'done', run.code);
  assert.ok(g.sent.length < 2 * file.parts, 'it did not begin anew');
  await same(me, id, file);
  await g.ears.done;
  // Its curves are whole as well.
  assert.deepEqual(run.curves.step, [...new Set(run.curves.step)].sort((x, y) => x - y));
});

test('paused, stopped and deleted by the visitor', async () => {
  const me = browser(), file = madeFile({ rows: 50_000, size: 2500 }), { id } = await me.order(order(file, { ms: 20 }));
  let f = feeder(me, id, file);
  await me.runs(id);
  assert.equal((await me.post(`/runs/${id}/pause`)).http, 200);
  assert.equal((await until('it pauses', async () => { const r = await me.run(id); return r.status === 'paused' ? r : null; })).why, 'visitor');
  f.stop();
  await me.post(`/runs/${id}/resume`, { print: file.print });
  f = feeder(me, id, file);
  // Right when it goes on, before its process has said a word: what it learned before the pause is not lost.
  await until('it goes on', () => lanes.server.jobs[0]?.run.id === id);
  await me.post(`/runs/${id}/stop`);
  const run = await me.ends(id);
  assert.deepEqual([run.status, !!run.modelId], ['stopped', true]);
  const { seen } = (await me.get(`/runs/${id}/model`)).data.state;
  assert.deepEqual(seen, all(file).slice(0, seen.length));
  f.stop();
  const two = await me.order(order(file, { ms: 20 })), g = feeder(me, two.id, file);
  await me.runs(two.id);
  assert.equal((await me.del(`/runs/${two.id}`)).http, 200);
  await until('nothing is held', () => heldNow() === 0 && !lanes.server.jobs.length);
  await g.ears.done;
  assert.equal((await me.get(`/runs/${two.id}`)).http, 404);
});

test('stopped while it is pausing: it is stopped, and not paused', async () => {
  const me = browser(), file = madeFile({ rows: 50_000, size: 2500 }), { id } = await me.order(order(file, { ms: 20 })), f = feeder(me, id, file);
  await until('it has learned a few', async () => (await me.run(id)).step > 3);
  await Promise.all([me.post(`/runs/${id}/pause`), me.post(`/runs/${id}/stop`)]);
  assert.equal((await me.ends(id)).status, 'stopped');
  f.stop();
});

test('what a run has learned gets too large for a pause: it goes on without, and only a pause ends it', async () => {
  const me = browser(), file = madeFile({ rows: 20_000, size: 2500 }), { id } = await me.order(order(file, { ms: 5, kb: 26_000 })), f = feeder(me, id, file), run = await me.ends(id);
  assert.equal(run.status, 'done', run.code);
  await same(me, id, file, { params: { kb: 26_000 } });
  f.stop();
});

test('the server dies in the middle: it goes on from what was kept, to the same model', async () => {
  let server = await second();
  const me = browser({ base: server.base }), file = madeFile({ rows: 60_000, size: 2500 }), { id } = await me.order(order(file, { ms: 40 })), f = feeder(me, id, file);
  await until('it was kept', () => server.in('return tables().own.prepare("SELECT COUNT(*) FROM keeps").pluck().get()'));
  await until('it has learned', async () => (await me.run(id)).step > 8);
  f.stop();
  await server.kill();
  server = await second({ folder: server.folder });
  me.base = server.base;
  const g = feeder(me, id, file), run = await me.ends(id);
  assert.equal(run.status, 'done', `${run.code} ${server.said.slice(-500)}`);
  assert.ok(!g.sent.includes('0/0'), 'it did not begin anew');
  assert.ok(g.ears.of('queued').some((e) => e.why === 'restart'));
  await same(me, id, file);
  await server.stop();
});
test('the server is restarted in order: not one piece is learned twice', async () => {
  let server = await second();
  const me = browser({ base: server.base }), file = madeFile({ rows: 60_000, size: 2500 }), { id } = await me.order(order(file, { ms: 40 })), f = feeder(me, id, file);
  await until('it has learned', async () => (await me.run(id)).step > 5);
  f.stop();
  await server.stop();
  server = await second({ folder: server.folder });
  me.base = server.base;
  const at = (await me.run(id)).data, kept = await server.in('const r = tables().own.prepare("SELECT pass, part FROM keeps").get(); return r');
  assert.ok(at.rows === 60_000 && kept.part > 3, JSON.stringify(kept));
  const g = feeder(me, id, file), run = await me.ends(id);
  assert.equal(run.status, 'done', run.code);
  assert.ok(!g.sent.some((k) => { const [pass, part] = k.split('/').map(Number); return pass === kept.pass && part < kept.part; }));
  await same(me, id, file);
  await server.stop();
});
