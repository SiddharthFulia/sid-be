// The events of finished runs: the last of each visitor stay a day, and nobody is refused because of somebody's old pictures.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

process.env.ML_TOTAL_MB = '20';
const { browser, close, tables, until } = await import('./stand.mjs');
const { LIMITS } = await import('../../services/ml/config.js'), { roomOf, sizeOf } = await import('../../services/ml/store.js');
after(close);

const count = (id) => tables().own.prepare('SELECT COUNT(*) FROM events WHERE id = ?').pluck().get(id);
const train = async (me) => (await me.ends((await me.order({ model: 'test-slow', way: 'pictures', params: { steps: 20, ms: 0 }, look: true })).id)).id;
/** As if it had been a run with 3 MB of pictures. */
const grow = (id, from = 1000) => { const { p, q } = tables(); for (let i = 0; i < 12; i++) p.addEvent.run({ id, seq: from + i, at: 1, type: 'run.progress', body: 'x'.repeat(250_000) }); q.setBytes.run({ id, bytes: sizeOf(id) }); };

test('the last three runs of a visitor can be watched again, the others have their result and curves', async () => {
  const me = browser(), other = browser(), theirs = await train(other), ids = [];
  for (let i = 0; i < 5; i++) ids.push(await train(me));
  await until('the first two are let go', () => count(ids[0]) + count(ids[1]) === 0);
  assert.deepEqual(ids.slice(2).concat(theirs).map((id) => count(id) > 2), [true, true, true, true]);
  for (const id of ids) {
    const run = await me.run(id), ears = me.listen(id); await ears.done;
    assert.deepEqual([run.status, run.curves.loss.length > 10, !!run.result, run.modelId !== null], ['done', true, true, true]);
    assert.equal(ears.events.length > 0, ids.indexOf(id) >= 2);
    assert.equal(tables().q.runById.get({ id }).bytes, sizeOf(id));
  }
});
test('when the room of everybody is nearly used up, the oldest pictures go before anybody is refused', async () => {
  const people = Array.from({ length: 6 }, () => browser()), ids = [], full = () => roomOf('').bytes / LIMITS.totalBytes;
  for (const me of people) ids.push(await train(me));
  for (const id of ids) grow(id);
  assert.ok(full() > 0.85 && full() < 1, `${full()}`);
  const last = browser(), id = await train(last);
  await until('there is room again', () => full() < 0.7);
  assert.equal(count(ids[0]), 0);
  assert.ok(count(ids.at(-1)) > 2 && count(id) > 2);
  assert.ok((await people[0].run(ids[0])).result);
});
test('should it be full all the same, the one who is refused finds room a moment later', async () => {
  const many = browser(), ids = []; for (let i = 0; i < 3; i++) ids.push(await train(many)); for (const id of ids) { grow(id); grow(id, 2000); }
  const me = browser(), a = await me.post('/runs', { model: 'test-slow', where: 'server', params: { steps: 1 } });
  assert.deepEqual([a.http, a.code], [507, 'DISK_FULL']);
  await until('there is room', () => roomOf('').bytes < LIMITS.totalBytes * 0.7);
  await train(me);
});
