// Every limit says no with its own code, a sentence and a time, for a guest and for an address with many browsers.
// The numbers are small here; that they are those of services/ml/config.js and of GET /status is looked at too.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, {
  ML_GUEST_RUNS_PER_MINUTE: '3', ML_ACCOUNT_RUNS_PER_MINUTE: '5', ML_GUEST_RUNS_PER_DAY: '4', ML_ACCOUNT_RUNS_PER_DAY: '9', ML_GUEST_SERVER_SECONDS_PER_DAY: '20', ML_GUEST_MB: '1', ML_GUEST_DATASETS: '3', ML_GUEST_RUNS: '100',
  ML_GUEST_NEW_MB_PER_DAY: '2', ML_IP_MB_PER_DAY: '3', ML_GUEST_TRIES_PER_MINUTE: '12', ML_IP_TRIES_PER_MINUTE: '20', ML_GUEST_CALLS_PER_MINUTE: '60', ML_IP_CALLS_PER_MINUTE: '90', ML_GUEST_PIECES_PER_MINUTE: '70', ML_IP_PIECES_PER_MINUTE: '100',
  ML_GUEST_PIECES_MB_PER_DAY: '1', ML_ACCOUNT_PIECES_MB_PER_DAY: '3', ML_IP_PIECES_MB_PER_DAY: '3', ML_GUEST_STREAMS: '3', ML_STREAMS_PER_IP: '5', ML_IP_RUNS_PER_DAY: '8', ML_IP_AT_ONCE: '4',
});
const { browser, bytes, close, db, sleep, sumOf } = await import('./stand.mjs');
const { feeder, madeFile, order } = await import('./file.mjs');
const { addTime } = await import('../../services/ml/limits.js'), { guestOwner } = await import('../../services/ml/who.js');

after(close);
// Windows begin on the clock. A test that would run across an edge waits for it.
const calm = async () => { const left = 60_000 - (Date.now() % 60_000); if (left < 8000) await sleep(left + 50); };
const no = (a, http, code) => { assert.deepEqual([a.http, a.code, a.status, a.data === null || typeof a.data === 'object'], [http, code, false, true], a.text); assert.ok(a.message.length > 20 && a.message.length < 260, a.message); if (http === 429 || code === 'QUEUE_FULL') assert.ok(a.retryAfterMs > 0 && Number(a.headers.get('retry-after')) > 0, a.text); };
const quick = { model: 'test-slow', where: 'server', data: null, params: { steps: 1, ms: 0 } };
const go = async (me) => { const a = await me.post('/runs', quick); if (a.http === 202) await me.ends(a.data.run.id); return a; };

test('runs: a minute, a day, at the same time, and the whole address', async () => {
  await calm();
  const me = browser();
  for (let i = 0; i < 3; i++) assert.equal((await go(me)).http, 202);
  no(await go(me), 429, 'RATE_MINUTE');
  const { you, limits } = (await me.get('/status')).data;
  assert.deepEqual([you.runsLeft, limits.runsPerMinute, limits.runsPerDay], [1, 3, 4]);
  // The minute is over, also for the questions: on a slow computer those about the three runs have used it up.
  db.prepare("DELETE FROM swarm_rate WHERE bucket LIKE 'ml:%:60000:%'").run();
  assert.equal((await go(me)).http, 202);
  no(await go(me), 429, 'RATE_DAY');
  // New keys don't help for long: an address has an end too, here after 8 runs.
  let more = 0;
  for (let i = 0; i < 6; i++) { db.prepare("DELETE FROM swarm_rate WHERE bucket LIKE 'ml:%:60000:%'").run(); if ((await go(browser({ from: me.from }))).http === 202) more += 1; }
  assert.equal(more, 4);
});
test('at the same time: two for a guest', async () => {
  await calm();
  const me = browser(), ids = [];
  for (let i = 0; i < 2; i++) ids.push((await me.slow({ steps: 1e6, ms: 1 })).id);
  no(await me.post('/runs', quick), 429, 'TOO_MANY');
  // And four for an address, whoever they are.
  const friends = [1, 2, 3].map(() => browser({ from: me.from }));
  for (const one of friends.slice(0, 2)) ids.push((await one.slow({ steps: 1 })).id);
  const full = await friends[2].post('/runs', quick);
  no(full, 429, 'TOO_MANY');
  assert.match(full.message, /^4 runs from this internet connection/);
  for (const id of ids) for (const one of [me, ...friends]) await one.post(`/runs/${id}/stop`);
});
test('time at work is counted in seconds, and a run ends when it is used up', async () => {
  const me = browser(), left = async () => (await me.get('/status')).data.you.secondsLeft.server, run = await me.slow({ steps: 1e6, ms: 1 });
  await me.runs(run.id);
  await sleep(1500);
  await me.post(`/runs/${run.id}/stop`);
  await me.ends(run.id);
  const after2 = await left();
  assert.ok(after2 <= 18 && after2 >= 14, `${after2}`);
  addTime(guestOwner(me.key), null, 'server', after2);
  assert.equal((await me.get('/status')).data.you.secondsLeft.server, 0);
  no(await me.post('/runs', quick), 429, 'TIME_USED');
});
test('data sets: how many, how large together, and how much a day from one address', async () => {
  const me = browser(), columns = [{ name: 'a', kind: 'number' }], of = (n) => bytes({ columns, name: 'x' }, new Float64Array(n).fill(1.5));
  const first = await me.post('/datasets', of(50_000));
  assert.equal(first.http, 201, first.text);
  assert.equal(first.data.dataset.source, 'file');                       // nothing was said about it
  assert.equal((await me.post('/datasets', of(50_000))).http, 201);
  no(await me.post('/datasets', of(50_000)), 507, 'FULL');
  assert.equal((await me.post('/datasets', of(10))).http, 201);
  no(await me.post('/datasets', of(10)), 507, 'FULL');
  assert.ok((await me.get('/status')).data.you.bytes > 800_000);
  // Deleted and sent again and again: the room is free, but the day has an end.
  let sent = 800_000, last;
  for (let i = 0; i < 6; i++) { for (const d of (await me.get('/datasets')).data.items) await me.del(`/datasets/${d.id}`); last = await me.post('/datasets', of(50_000)); if (last.http !== 201) break; sent += 400_000; }
  no(last, 429, 'RATE_DAY');
  assert.match(last.message, /^You have sent/);
  assert.ok(sent <= 2 * 1024 * 1024);
  // Another browser of the same address still can, until the address has sent its share.
  const friend = browser({ from: me.from });
  assert.equal((await friend.post('/datasets', of(50_000))).http, 201);
  for (let i = 0; i < 6; i++) { for (const d of (await friend.get('/datasets')).data.items) await friend.del(`/datasets/${d.id}`); last = await friend.post('/datasets', of(50_000)); if (last.http !== 201) break; }
  no(last, 429, 'RATE_DAY');
  assert.match(last.message, /your internet connection/);
});
test('pieces: a file that is too much for a day is refused at the order, and what is sent counts', async () => {
  await calm();
  const me = browser();
  no(await me.post('/runs', { where: 'server', ...order(madeFile({ rows: 100_000 })) }), 429, 'PIECES_USED');
  const file = madeFile({ rows: 20_000 }), { id } = await me.order(order(file)), before = (await me.get('/status')).data.you.pieceBytesLeft, body = file.piece(0, 0);
  const a = await me.put(`/runs/${id}/pieces/0/0`, body, { headers: { 'x-piece-sum': sumOf(body) } });
  assert.deepEqual(a.data, { taken: true }, a.text);
  assert.equal(before - (await me.get('/status')).data.you.pieceBytesLeft, body.length);
  await me.post(`/runs/${id}/stop`);
});
test('pieces: somebody signed in, alone at one address, can use all that is his, and /status says the number that goes through', async () => {
  await calm();
  const me = browser(); await me.join('pieces1');
  const left = async () => (await me.get('/status')).data.you.pieceBytesLeft, all = await left(), file = madeFile({ rows: 25_000 });
  assert.equal(all, 3 * 1024 * 1024);
  assert.equal((await me.get('/status')).data.limits.pieceBytes, all);
  let sent = 0;
  const put = me.put; me.put = async (url, body, more) => { const a = await put(url, body, more); if (a.data?.taken) sent += body.length; return a; };
  // Each sends 1 MB in two passes, so the third one needs more than two guests have. The last one is as large as what is left then, without the heads of its pieces.
  const go = async (data) => {
    const { id } = await me.order(order(data)), f = feeder(me, id, data);
    await f.ears.done; f.stop();
    assert.equal((await me.run(id)).status, 'done');
    assert.equal(all - (await left()), sent);
  };
  for (let i = 0; i < 3; i++) await go(file);
  await go(madeFile({ rows: Math.floor(((await left()) - 2 * 600) / (2 * 20)), modified: 2 }));
  assert.ok(sent <= all && all - sent < 1200, `${all - sent} of ${all} could not be used`);
  no(await me.post('/runs', { where: 'server', ...order(file) }), 429, 'PIECES_USED');
  // The next browser at this address finds the same amount used.
  assert.ok((await browser({ from: me.from }).get('/status')).data.you.pieceBytesLeft <= all - sent);
});
test('questions and pieces of one address have a minute each of their own', async () => {
  await calm();
  const me = browser(), id = 'a'.repeat(22), body = Buffer.from('x');
  let pieces = 0, calls = 0, last;
  while ((last = await me.put(`/runs/${id}/pieces/0/0`, body)).http === 404) pieces += 1;
  no(last, 429, 'RATE_MINUTE');
  while ((last = await me.get('/runs')).http === 200) calls += 1;
  no(last, 429, 'RATE_MINUTE');
  assert.deepEqual([pieces, calls], [70, 60]);
  // The others behind the same address go on, until all of them together have asked 90 times.
  const friend = browser({ from: me.from });
  let more = 0;
  while ((last = await friend.get('/runs')).http === 200) more += 1;
  no(last, 429, 'RATE_MINUTE');
  assert.equal(more, 30);
  assert.match(last.message, /Very many people/);
});
test('open streams: three for a visitor, five for an address', async () => {
  await calm();
  const me = browser(), { id } = await me.slow({ steps: 1e6, ms: 1 }), ears = [1, 2, 3].map(() => me.listen(id));
  for (const e of ears) while (!e.events.length) await sleep(10);
  no(await me.get(`/runs/${id}/events`), 429, 'RATE_MINUTE');
  ears[0].close(); await sleep(100);
  const again = me.listen(id);
  while (!again.events.length) await sleep(10);
  const friend = browser({ from: me.from }), other = (await friend.slow({ steps: 1 })).id, more = [1, 2].map(() => friend.listen(other));
  for (const e of more) while (!e.events.length) await sleep(10);
  const full = await friend.get(`/runs/${other}/events`);
  no(full, 429, 'RATE_MINUTE');
  assert.match(full.message, /Very many people/);
  for (const e of more) e.close();
  await friend.del(`/runs/${other}`);
  await me.post(`/runs/${id}/stop`);
  await Promise.all([again, ...ears.slice(1)].map((e) => e.done));
});
test('orders that are only tried cost as well', async () => {
  await calm();
  const me = browser();
  let tried = 0, last;
  while ((last = await me.post('/runs', { ...quick, model: 'not-there' })).http === 404) tried += 1;
  no(last, 429, 'RATE_MINUTE');
  assert.equal(tried, 12);
});
test('the limits of an account are larger, and those of the address stay', async () => {
  const me = browser();
  await me.join('limits-ada');
  const { limits, you } = (await me.get('/status')).data;
  assert.deepEqual([you.signedIn, limits.runsPerDay, limits.runsPerMinute, limits.atOnce, limits.datasets], [true, 9, 5, 3, 60]);
});
