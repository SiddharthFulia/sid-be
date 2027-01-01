// A restart costs nobody their place: the time of the order decides, as it did before. Who isn't back yet is passed over
// and keeps the turn, nobody is moved because the card hasn't spoken yet, and the told waits are as good as before.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

const { browser, close, second, sleep, until, worker } = await import('./stand.mjs'), { feeder, madeFile, order } = await import('./file.mjs');
after(close);

const same = (a, b, what) => assert.deepEqual(a, b, what);
/** It is killed, and comes back with the same folder. */
async function again(server, people, env) { await server.kill(); const next = await second({ folder: server.folder, env }); for (const me of people) me.base = next.base; return next; }
const line = (server, lane) => server.in(`return lanes.${lane}.look().list.map((run) => run.id)`);
const whys = (ears) => ears.of('queued').map((e) => e.why);

test('who had a turn already stands behind the others, as before', async () => {
  const [ada, ben, cat, dan] = [1, 2, 3, 4].map(() => browser()), people = [ada, ben, cat, dan];
  let server = await second(); for (const me of people) me.base = server.base;
  const first = await ada.slow({ steps: 10, ms: 30 }), more = await ada.slow({ steps: 2 }), long = await ben.slow({ steps: 2000, ms: 30 }), c = await cat.slow({ steps: 2 }), d = await dan.slow({ steps: 2 });
  await ada.ends(first.id); await ben.runs(long.id);
  const before = await line(server, 'server'); same(before, [c.id, d.id, more.id]);
  server = await again(server, people);
  await ben.runs(long.id);
  same(await line(server, 'server'), before);
  await server.stop();
});

test('the card has not spoken yet: nobody is moved to the server for that, and nobody there falls back', async () => {
  const people = Array.from({ length: 9 }, () => browser()), LARGE = { steps: 100_000, ms: 100 };
  const beat = (server) => worker(undefined, undefined, server.base).beat();
  let server = await second(); for (const me of people) me.base = server.base;
  await beat(server);
  const runs = []; for (const me of people) runs.push(await me.order({ model: 'test-slow', where: 'auto', params: LARGE }));
  await until('the server has one at work', async () => (await line(server, 'server')).length === runs.filter((r) => r.where === 'server').length - 1);
  const before = { server: await line(server, 'server'), gpu: await line(server, 'gpu') }; assert.ok(before.gpu.length > 3 && before.server.length, JSON.stringify(before));
  server = await again(server, people);
  await until('the same one is at work', () => server.in('return lanes.server.jobs.length'));
  for (let i = 0; i < 15; i++) { same({ server: await line(server, 'server'), gpu: await line(server, 'gpu') }, before, `after ${i / 10} s`); await sleep(100); }
  await beat(server); await sleep(500);
  same({ server: await line(server, 'server'), gpu: await line(server, 'gpu') }, before, 'the card is there again');
  await server.stop();
});

test('whoever comes back later, or cannot send yet, is passed over: not late, not away, and nobody is asked to press a button', async () => {
  // One at a time sends ahead, so somebody who can't send yet would hold up everybody behind.
  const env = { ML_PIECE_FIRST_MS: '700', ML_PIECE_LATE_MS: '1500', ML_AWAY_MS: '700', ML_AHEADS: '1' }, people = [1, 2, 3, 4].map(() => browser()), [ada, ben, cat, dan] = people, file = madeFile({ rows: 40_000 });
  let server = await second({ env }); for (const me of people) me.base = server.base;
  const runs = [], feeders = []; for (const me of people) { const { id } = await me.order(order(file, { ms: me === ada ? 400 : 5 })); runs.push(id); feeders.push(feeder(me, id, file)); await sleep(50); }
  await until('it learns', async () => (await ada.run(runs[0])).step > 0);
  const before = await line(server, 'server'); same(before, runs.slice(1));
  for (const f of feeders) f.stop();
  server = await again(server, people, env);
  const back = Date.now(), may = (ms) => () => Date.now() - back > ms;
  const a = feeder(ada, runs[0], file), b = feeder(ben, runs[1], file, { only: may(4000) }), d = feeder(dan, runs[3], file);
  // Ben's page listens, and waits before it sends again. Cat's page isn't back at all. So Dan is asked meanwhile.
  await until('Dan sends', () => d.sent.length > 0); assert.equal(b.sent.length, 0, 'and not only after Ben');
  await sleep(Math.max(0, 3500 - (Date.now() - back)));
  const [waits, gone] = [await ben.run(runs[1]), await cat.run(runs[2])];
  assert.ok(['queued', 'feeding'].includes(waits.status) && ['queued', 'feeding'].includes(gone.status), `${waits.status} ${waits.why}, ${gone.status} ${gone.why}`);
  same((await line(server, 'server')).filter((id) => [runs[1], runs[2]].includes(id)), [runs[1], runs[2]], 'the order of the two');
  const c = feeder(cat, runs[2], file), kick = setInterval(() => b.next(), 200);
  const ends = []; for (const [i, me] of people.entries()) ends.push(await me.ends(runs[i], 40_000));
  clearInterval(kick);
  same(ends.map((r) => r.status), people.map(() => 'done'));
  for (const f of [a, b, c, d]) { await f.ears.done; same([f.ears.of('paused').length, whys(f.ears).filter((w) => w === 'late')], [0, []]); }
  await server.stop();
});

test('a wait is told as soon as it is known: from the files of before, and without any nobody hears a number', async () => {
  const people = [1, 2, 3].map(() => browser()), [ada, ben, cat] = people, file = madeFile({ rows: 40_000 });
  let server = await second(); for (const me of people) me.base = server.base;
  // Ada's table is at work, so Ben's file can be told its wait as soon as something of it comes. Behind a file nobody knows: none was ever here.
  const long = await ada.slow({ steps: 2000, ms: 30 }); await ada.runs(long.id);
  const first = (await ben.order(order(file))).id, sends = feeder(ben, first, file);
  const next = await cat.slow({ steps: 2 });
  const told = async () => [(await ben.run(first)).estimateMs, (await cat.run(next.id)).estimateMs, (await cat.get('/status')).data.server.estimateMs];
  await until('Ben hears a wait', async () => (await told())[0] > 0);
  const before = await told(); assert.ok(before[0] > 0 && before[1] === null && before[2] === null, JSON.stringify(before));
  sends.stop();
  // Ten million rows with nine features and a target in ten seconds: ten million numbers a second. Without them it would guess a million.
  await server.in(`const add = db.prepare("INSERT INTO ml_runs (id, owner, model, params, seed, lane, kind, rows, columns, parts, passes, status, queuedAt, startedAt, finishedAt, ms, bytes, createdAt, endsAt) VALUES (?, 'k:x', 'pca', '{}', 1, 'server', 'file', 10000000, 9, 160, 1, 'done', 1, 1, ?, 10000, 0, 1, 9e12)");
    for (let i = 0; i < 6; i++) add.run('f'.repeat(21) + i, Date.now() - 60000 * i); return true`);
  server = await again(server, people);
  const ms = await server.in(`return lanes.server.rest({ id: 'x', model: 'pca', kind: 'file', ops: 0, ms: 0, pass: 0, part: 0, passes: 1, parts: 160, rows: 10000000, columns: 9 })`);
  assert.ok(ms > 8000 && ms < 14_000, `${ms} ms for a file that took 10 s before`);
  await until('everybody hears a wait', async () => (await told()).every((wait) => wait > 0));
  await server.stop();
});

test('a run at work on the card whose page is not back: somebody else goes first, and it keeps its turn', async () => {
  const env = { ML_PIECE_FIRST_MS: '700', ML_PIECE_LATE_MS: '1500', ML_AWAY_MS: '700', ML_GPU_POLL_MS: '5000' }, people = [browser(), browser()], [ada, ben] = people, file = madeFile({ rows: 40_000 });
  let server = await second({ env }), pc = worker(undefined, undefined, server.base); for (const me of people) me.base = server.base;
  await pc.beat();
  const one = (await ada.order(order(file, {}, { where: 'gpu' }))).id, a = feeder(ada, one, file);
  await until('it can begin', async () => (await pc.get('/ml-next')).data?.runId === one);
  assert.equal((await pc.get(`/ml-job/${one}`)).http, 200);
  for (const part of [0, 1]) await until('a piece', async () => (await pc.get(`/ml-piece/${one}/0/${part}`)).http === 200);
  await pc.post('/ml-keep', { runId: one, at: [0, 2], keep: { w: [1] } });
  const two = (await ben.order(order(file, {}, { where: 'gpu' }))).id, b = feeder(ben, two, file);
  a.stop(); b.stop();
  server = await again(server, people, env); pc = worker(undefined, undefined, server.base);
  await pc.beat({ running: [one] });
  const back = feeder(ben, two, file);
  assert.equal((await pc.get(`/ml-piece/${one}/0/2`)).http, 409, 'somebody else waits');
  await pc.post('/ml-keep', { runId: one, at: [0, 2], keep: { w: [1] }, release: true });
  same(await line(server, 'gpu'), [one, two], 'its turn');
  await until('the other one is called', async () => (await pc.get('/ml-next')).data?.runId === two);
  const run = await ada.run(one); same([run.status, run.feed.pass, run.feed.part], ['queued', 0, 2]);
  const again2 = feeder(ada, one, file);
  await until('it is asked for its pieces again', async () => (await ada.run(one)).status === 'feeding');
  again2.stop(); back.stop();
  await server.stop();
});

test('the PC goes away: the time of what is lost does not count, or everybody behind would hear a far too long wait', async () => {
  const ada = browser(), pc = worker(), file = madeFile({ rows: 40_000 }); await pc.beat();
  const { id } = await ada.order(order(file, {}, { where: 'gpu' })), f = feeder(ada, id, file);
  await until('it can begin', async () => (await pc.get('/ml-next')).data?.runId === id);
  await pc.get(`/ml-job/${id}`);
  const piece = (part) => until('a piece', async () => (await pc.get(`/ml-piece/${id}/0/${part}`)).http === 200);
  await piece(0); await pc.post('/ml-keep', { runId: id, at: [0, 1], keep: { w: [1] } });
  for (const part of [1, 2, 3]) await piece(part);
  await sleep(1500);
  const was = (await ada.run(id)).ms; assert.ok(was > 1500, `${was}`);
  await pc.post('/ml-failed', { runId: id, code: 'CLOSED' });
  const run = await ada.run(id);
  same([run.status === 'queued' || run.status === 'feeding', run.feed.part], [true, 1]);
  assert.ok(run.ms < was / 2, `${run.ms} of ${was} ms, one piece of four is still there`);
  f.stop(); await ada.del(`/runs/${id}`);
});
