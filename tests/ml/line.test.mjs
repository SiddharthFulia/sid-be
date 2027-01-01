// The line: one at a time, one run of everybody before the second of anybody, what a visitor hears about their place,
// and how a run that waits too long ends.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { ML_GUEST_AT_ONCE: '12', ML_SERVER_QUEUE: '12', ML_SERVER_WAIT_MS: '6000', ML_AGED_MS: '3000' });
const { browser, close, db, lanes, sleep, until } = await import('./stand.mjs');
const { Lane } = await import('../../services/ml/line.js');
const { SERVER } = await import('../../services/ml/config.js');

after(close);
/** The order in which runs began. */
const begun = (ids) => db.prepare(`SELECT id FROM ml_runs WHERE id IN (${ids.map(() => '?').join()}) ORDER BY startedAt, queuedAt`).pluck().all(...ids);

test('fair: one of everybody, then the second of everybody, and never two at work', async () => {
  const ada = browser(), ben = browser(), eva = browser(), ids = [];
  const block = await ada.slow({ steps: 1e6, ms: 1 });
  await ada.runs(block.id);
  for (const [who, name] of [[ada, 'a1'], [ada, 'a2'], [ada, 'a3'], [ben, 'b1'], [ben, 'b2'], [eva, 'e1']]) ids.push([name, (await who.slow({ steps: 3, ms: 1 }, { name })).id]);
  const places = await Promise.all(ids.map(async ([name, id]) => [name, (await (name[0] === 'a' ? ada : name[0] === 'b' ? ben : eva).run(id)).position]));
  // Ada has the slot already, so hers count from the second round on.
  assert.deepEqual(places.sort((x, y) => x[1] - y[1]).map(([name]) => name), ['b1', 'e1', 'a1', 'b2', 'a2', 'a3']);
  const ears = eva.listen(ids[5][1]);
  let most = 0; const watch = setInterval(() => { most = Math.max(most, db.prepare("SELECT COUNT(*) FROM ml_runs WHERE status = 'running'").pluck().get()); }, 5);
  await ada.post(`/runs/${block.id}/stop`);
  for (const [name, id] of ids) assert.equal((await (name[0] === 'a' ? ada : name[0] === 'b' ? ben : eva).ends(id)).status, 'done');
  clearInterval(watch);
  assert.equal(most, 1);
  const names = Object.fromEntries(ids.map(([name, id]) => [id, name]));
  const order = begun(ids.map(([, id]) => id)).map((id) => names[id]);
  assert.deepEqual(order.slice(0, 2), ['b1', 'e1']);
  // Ben had his turn just now and Ada before him, so of the second round hers comes first.
  assert.ok(order.indexOf('a1') < order.indexOf('b2') && order.indexOf('b2') < order.indexOf('a3'), order.join());
  await ears.done;
  assert.deepEqual(ears.of('place').map((e) => e.position).filter((p, i, all) => p !== all[i - 1]), [2, 1]);
  assert.ok(ears.of('place').every((e) => e.estimateMs >= 0 && e.inLine >= 1));
});

test('the order by itself, with thousands of ways to push in front', () => {
  // The same rules, worked out the slow way: nobody who waits has two runs begun after they came while somebody waiting had none.
  let state = 7; const rnd = (n) => { state = (state * 1103515245 + 12345) % 2147483648; return state % n; };
  for (let round = 0; round < 300; round++) {
    const lane = new Lane('server', SERVER), now = 1e12, people = 2 + rnd(5), rows = Array.from({ length: 3 + rnd(12) }, (_, i) => ({ id: String(i).padStart(2, '0'), owner: `p${rnd(people)}`, queuedAt: now - rnd(2900), kind: 'set' })).sort((a, b) => a.queuedAt - b.queuedAt);
    const firsts = new Set(), list = lane.order(rows, now);
    assert.equal(list.length, rows.length);
    const own = {};
    for (const run of list) {
      const before = own[run.owner] ?? 0;
      // Before somebody's n-th run everybody else has had n − 1 of theirs, as far as they have so many.
      for (const other of rows) if (other.owner !== run.owner) { const theirs = rows.filter((r) => r.owner === other.owner).length; assert.ok((own[other.owner] ?? 0) >= Math.min(before, theirs)); }
      own[run.owner] = before + 1; firsts.add(run.owner);
    }
    for (const owner of firsts) { const mine = list.filter((r) => r.owner === owner).map((r) => r.queuedAt); assert.deepEqual(mine, [...mine].sort((a, b) => a - b)); }
    // Whoever waits for longer than that comes before all others, in the order in which they came.
    const old = { id: 'old', owner: rows[0].owner, queuedAt: now - 3500, kind: 'set' };
    assert.equal(lane.order([old, ...rows], now)[0].id, 'old');
  }
});

test('whoever waits too long for a first start is told so', async () => {
  const me = browser(), you = browser(), block = await me.slow({ steps: 1e6, ms: 1 });
  await me.runs(block.id);
  const waits = await you.slow({ steps: 1 }), ears = you.listen(waits.id), end = await you.ends(waits.id, 12_000);
  assert.deepEqual([end.status, end.code], ['failed', 'WAITED']);
  assert.match(end.error, /waited too long/);
  await ears.done;
  assert.equal(ears.events.at(-1).type, 'run.failed');
  await me.post(`/runs/${block.id}/stop`);
});

test('out of the line by the visitor, and the line closes up', async () => {
  const me = browser(), you = browser(), block = await me.slow({ steps: 1e6, ms: 1 });
  await me.runs(block.id);
  const [a, b] = [await you.slow({ steps: 1 }), await you.slow({ steps: 1 })];
  assert.equal((await you.run(b.id)).position, 2);
  const gone = await you.post(`/runs/${a.id}/stop`);
  assert.deepEqual([gone.data.run.status, gone.data.run.modelId], ['stopped', null]);
  assert.equal((await you.run(b.id)).position, 1);
  assert.equal((await you.del(`/runs/${b.id}`)).http, 200);
  await me.post(`/runs/${block.id}/stop`);
  await until('nobody is left', () => !lanes.server.jobs.length && !lanes.server.rows().length);
});

test('full: it says when a place gets free', async () => {
  const people = Array.from({ length: 13 }, () => browser()), block = await people[0].slow({ steps: 400, ms: 20 }), ids = [];
  await people[0].runs(block.id);
  for (const me of people.slice(1)) ids.push([me, (await me.slow({ steps: 1 })).id]);
  const no = await browser().post('/runs', { model: 'test-slow', where: 'server', data: null });
  assert.deepEqual([no.http, no.code], [503, 'QUEUE_FULL']);
  assert.ok(no.retryAfterMs >= 5000 && no.retryAfterMs < 300_000 && Number(no.headers.get('retry-after')) === Math.ceil(no.retryAfterMs / 1000), no.text);
  for (const [me, id] of ids) await me.post(`/runs/${id}/stop`);
  await people[0].post(`/runs/${block.id}/stop`);
  await sleep(50);
});
