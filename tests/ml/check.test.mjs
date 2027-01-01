// Large numbers are looked through in a thread (services/ml/check.js), and the pieces of everybody come in no faster than
// the server wants them (services/ml/feed.js). Nothing of that may be seen in an answer or in a model.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { ML_PIECES_MB_PER_SECOND: '4', ML_AHEAD_MB: '16' });
const { browser, bytes, close, config, sleep, sumOf, unpack, until } = await import('./stand.mjs');
const { feeder, madeFile, order, same } = await import('./file.mjs');
const { checking, lookAtPiece, sumOf: known } = await import('../../services/ml/check.js');
const { PIECES } = config;

after(close);
const file = madeFile({ rows: 100_000, d: 30, size: 20_000 }), small = madeFile({ rows: 2000, d: 4, size: 1000 });      // pieces of 2.5 MB and of 20 KB
const put = (me, id, body, at = '0/0', sum = sumOf(body)) => me.put(`/runs/${id}/pieces/${at}`, body, { headers: { 'x-piece-sum': sum } });

test('the model of a file with large pieces is the one of an undisturbed training', async () => {
  const me = browser(), { id } = await me.order(order(file)), f = feeder(me, id, file), run = await me.ends(id, 60_000);
  f.stop();
  assert.deepEqual([run.status, run.code], ['done', null]);
  assert.ok(checking.no >= 2 * file.parts, 'a thread has looked at them');
  await same(me, id, file);
});

test('what comes back from the thread are the same bytes, and their checksum is known', async () => {
  for (const f of [file, small]) {
    const sent = f.piece(0, 1), run = { parts: f.parts, columns: f.d, rows: f.rows, classes: null }, own = Buffer.allocUnsafeSlow(sent.length + 10); sent.copy(own);
    const back = await lookAtPiece(own.subarray(0, sent.length), { sum: parseInt(sumOf(sent), 16), run, pass: 0, part: 1, answer: 'number' });
    assert.ok(Buffer.isBuffer(back) && back.equals(sent)); assert.equal(known(back), sumOf(sent));
    assert.deepEqual(unpack(back).X, unpack(sent).X);
  }
});

test('a large piece is refused in the same words as a small one', async () => {
  const me = browser(), said = [];
  for (const f of [file, small]) {
    const { id } = await me.order(order(f, { ms: 1 })), good = f.piece(0, 0), remade = (change) => { const p = unpack(good), next = { head: { ...p.head }, X: Float32Array.from(p.X), y: Float32Array.from(p.y) }; change(next); return bytes(next.head, next.X, next.y); };
    const cases = [[good, '00000001'], [f.piece(0, 1)], [remade((p) => { p.X[p.X.length - 1] = NaN; })], [remade((p) => { p.y[5] = Infinity; })], [remade((p) => { p.head.from = f.rows - 5; })], [Buffer.alloc(good.length, 7)]];
    const one = []; for (const [body, sum] of cases) { const a = await put(me, id, body, '0/0', sum ?? sumOf(body)); one.push([a.http, a.code, a.message, a.field]); }
    assert.ok(one.every(([http]) => http >= 400)); said.push(one);
    assert.deepEqual((await put(me, id, good)).data, { taken: true }, 'and the place is free for the right one');
    await me.post(`/runs/${id}/stop`);
  }
  assert.deepEqual(said[0], said[1]);
});

test('a large table with one number missing is refused, and a good one comes back as it was sent', async () => {
  const me = browser(), n = 100_000, columns = [0, 1, 2, 3].map((j) => ({ name: `c${j}`, kind: 'number' })), X = Float64Array.from({ length: n * 4 }, (_, i) => i / 7), sent = bytes({ columns, name: 'large' }, X);
  const made = await me.post('/datasets', sent); assert.equal(made.http, 201, made.text);
  assert.ok((await me.get(`/datasets/${made.data.dataset.id}/rows`)).buf.equals(sent));
  X[n * 4 - 1] = Infinity;
  const no = await me.post('/datasets', bytes({ columns, name: 'large' }, X)); assert.deepEqual([no.http, no.code, no.field], [400, 'VALIDATION', 'values']);
});

test('more than the server wants to take in: a moment of waiting, then a 503 that says when, and never a piece that broke off', async () => {
  await sleep(1500);
  const people = [1, 2].map((modified) => ({ me: browser(), file: madeFile({ rows: 100_000, d: 30, size: 20_000, modified }) })), body = people[0].file.piece(0, 0);
  for (const p of people) p.id = (await p.me.order(order(p.file, { ms: 200 }))).id;
  const from = performance.now(), answers = await Promise.all(people.flatMap(({ me, id, file: f }) => Array.from({ length: 4 }, (_, part) => put(me, id, f.piece(0, part), `0/${part}`))));
  const took = performance.now() - from, came = answers.filter((a) => a.data?.taken).length, busy = answers.filter((a) => a.code === 'BUSY');
  assert.ok(came >= 2 && busy.length && came + busy.length + answers.filter((a) => a.code === 'NOT_WANTED').length === 8, JSON.stringify(answers.map((a) => a.code ?? a.data)));
  assert.ok(took > ((came - 1) * body.length * 1000) / PIECES.perSecond - 100, `${came} pieces in ${took} ms`);
  for (const a of busy) assert.ok(a.http === 503 && a.retryAfterMs > PIECES.waitMs && a.retryAfterMs < 8000, a.text);
  // And with the page sending on, all of it is learned, each piece once and in its order.
  for (const p of people) p.f = feeder(p.me, p.id, p.file);
  for (const p of people) {
    // Whoever waited behind the other one too long without sending is paused, and its page goes on with it.
    const run = await until('the end of a run', async () => { const r = await p.me.run(p.id); if (r.status === 'paused') await p.me.post(`/runs/${p.id}/resume`, { print: p.file.print }); return r.finishedAt ? r : null; }, 60_000);
    p.f.stop(); assert.equal(run.status, 'done', run.code); await same(p.me, p.id, p.file);
  }
});
