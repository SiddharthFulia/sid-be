// The told wait of people on slow lines: what has to come over their own line first belongs to it, and who can begin at
// once doesn't wait for those who are still sending.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { ML_SERVER_SLOTS: '1', ML_AHEADS: '3', ML_PIECE_LATE_MS: '60000', ML_PIECE_FIRST_MS: '60000' });
const { browser, close, sleep, until } = await import('./stand.mjs'), { feeder, madeFile, order } = await import('./file.mjs');
after(close);

/** Orders, sends over a line of so many bytes a second, and writes down every wait it is told, until it begins: [{ told, was }]. */
async function person(file, speed, more = {}) {
  const me = browser(), from = Date.now(), told = [], run = await me.order(order(file, more)); told.push([Date.now(), run.estimateMs]);
  const f = feeder(me, run.id, file, { speed }), seen = new Set(), look = setInterval(() => { for (const e of f.ears.events) if (e.type === 'run.place' && !seen.has(e)) { seen.add(e); told.push([Date.now(), e.estimateMs]); } }, 10);
  const began = async () => { const e = await until('it begins', () => f.ears.of('started')[0], 120_000); clearInterval(look); return { took: e.at - from, told: told.filter(([t]) => t < e.at).map(([t, ms]) => ({ told: ms, was: e.at - t })) }; };
  return { me, id: run.id, f, began };
}
const shown = (list) => list.map((t) => `${t.told === null ? '?' : (t.told / 1000).toFixed(1)}/${(t.was / 1000).toFixed(1)}`).join(' ');
/** Told less than a third of what it was, and more than two seconds too little. */
const short = (list) => list.filter((t) => t.told !== null && t.told < t.was / 3 && t.was - t.told > 2000);
const long = (list) => list.filter((t) => t.told !== null && t.told > t.was * 3 + 3000);

test('alone with a slow line: its own first piece belongs to the wait', async () => {
  const one = await person(madeFile({ rows: 30_000, size: 10_000, modified: 1 }), 60_000), { took, told } = await one.began();
  assert.ok(took > 4000, `a line this slow needs longer: ${took}`);
  assert.deepEqual(short(told), [], shown(told));
  assert.ok(told.some((t) => t.told > 0), `it hears a number while its piece comes: ${shown(told)}`);
  assert.deepEqual(long(told), [], shown(told));
  one.f.stop(); await one.me.post(`/runs/${one.id}/stop`);
  await one.me.ends(one.id);
});

test('four with slow lines, and somebody with a small table who comes last: each is told about what it is', async () => {
  const people = []; for (let k = 0; k < 4; k++) people.push(await person(madeFile({ rows: 20_000, size: 10_000, modified: 10 + k }), 90_000));
  const quick = browser(), before = (await quick.get('/status')).data.server, run = await quick.slow({ ms: 1, steps: 5 });
  // Only on a machine under load somebody of them has begun by now.
  if (!before.running) assert.equal(before.estimateMs, 0, 'nobody can begin yet but the one who comes');
  assert.ok(run.status === 'running' || run.estimateMs === null || run.estimateMs < 3000, `${run.estimateMs}`);
  const done = await quick.ends(run.id); assert.ok(done.startedAt - done.createdAt < 3000, `${done.startedAt - done.createdAt}`);
  const all = []; for (const p of people) { const { told } = await p.began(); all.push(told); }
  const every = all.flat(); assert.ok(every.length > 6);
  assert.ok(short(every).length <= every.length * 0.1, `too short: ${shown(short(every))}`);
  assert.ok(long(every).length <= every.length * 0.1, `too long: ${shown(long(every))}`);
  for (const p of people) { p.f.stop(); await p.me.del(`/runs/${p.id}`); }
  await sleep(50);
});
