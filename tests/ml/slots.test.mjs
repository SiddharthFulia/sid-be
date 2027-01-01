// Two at work at the same time, and what a slow line may cost the others: nothing but the time its pieces take to learn.
import test, { after, afterEach } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { ML_SERVER_SLOTS: '2', ML_AHEADS: '3', ML_PIECE_SLOW_MS: '1500', ML_PIECE_LATE_MS: '6000', ML_PIECE_FIRST_MS: '3000', ML_FEED_MS: '400', ML_GUEST_AT_ONCE: '4', ML_GPU_LOST_MS: '1500', ML_GPU_ON_MS: '5000' });
const { browser, close, db, lanes, sleep, tables, until, worker } = await import('./stand.mjs');
const { all, feeder, madeFile, order, same: sameModel } = await import('./file.mjs');
const { meter } = await import('../../services/ml/slots.js');
const { heldNow } = await import('../../services/ml/window.js'), { LIMITS } = await import('../../services/ml/config.js');

after(close);
const same = (a, b, what) => assert.deepEqual(a, b, what), state = { free: 8 * 2 ** 30, late: 0 }, feeders = [];
Object.assign(meter, { free: () => state.free, late: () => state.late });
afterEach(async () => {
  Object.assign(state, { free: 8 * 2 ** 30, late: 0 });
  for (const f of feeders.splice(0)) f.stop();
  for (const lane of Object.values(lanes)) { for (const run of lane.rows()) db.prepare('DELETE FROM ml_runs WHERE id = ?').run(run.id); for (const job of [...lane.jobs]) job.stop(); }
  await until('all is quiet', () => Object.values(lanes).every((l) => !l.jobs.length && !l.rows().length));
});
const feed = (...given) => { const f = feeder(...given); feeders.push(f); return f; };
const oneSlot = () => { state.free = 0; return until('one slot', () => lanes.server.slots() === 1); };
const atWork = () => lanes.server.jobs.map((job) => job.run.id);

test('two at the same time, a third waits, and /status says how many', async () => {
  const people = [1, 2, 3].map(() => browser()), ids = [];
  for (const p of people) ids.push((await p.slow({ ms: 20, steps: 5000 })).id);
  await until('two are at work', () => atWork().length === 2);
  const { server } = (await people[0].get('/status')).data, third = await people[2].run(ids[2]);
  same([server.slots, server.running, server.waiting, third.status, third.position], [2, 2, 1, 'queued', 1]);
  same(atWork(), ids.slice(0, 2));
  await people[0].post(`/runs/${ids[0]}/stop`);
  await until('the third has its turn', () => atWork().includes(ids[2]));
  same((await people[0].run(ids[0])).status, 'stopped');
});

test('without room for a second one it gets none, and nobody is ended for it', async () => {
  const [a, b, c] = [1, 2, 3].map(() => browser()), one = (await a.slow({ ms: 20, steps: 5000 })).id, two = (await b.slow({ ms: 20, steps: 5000 })).id, three = (await c.slow({ steps: 1 })).id;
  await until('two are at work', () => atWork().length === 2);
  for (const less of [{ free: 2 ** 30 }, { free: 8 * 2 ** 30, late: 80 }]) {
    Object.assign(state, less);
    await until('one slot', async () => (await a.get('/status')).data.server.slots === 1);
    same(atWork().length, 2);
  }
  await b.post(`/runs/${two}/stop`);
  await until('one is left', () => atWork().length === 1);
  await sleep(1500);
  same([atWork(), (await c.run(three)).status], [[one], 'queued']);
  state.late = 0;
  same((await c.ends(three)).status, 'done');
});

test('a slow line: while its pieces come somebody else has the slot, and it loses neither its turn nor a piece', async () => {
  await oneSlot();                                                        // so that they are in each other's way
  const slow = browser(), quick = [1, 2, 3].map(() => browser()), file = madeFile({ rows: 30_000 }), one = (await slow.order(order(file, { ms: 1 }))).id, f = feed(slow, one, file, { slow: 2500, atOnce: 1 });
  await until('it is at work', () => atWork().includes(one));
  const others = [], begun = Date.now();
  for (const p of quick) others.push([p, (await p.slow({ ms: 20, steps: 20 })).id]);
  const back = await until('it gave the slot back', () => lanes.server.aheadOf(one)?.window); same(back.atWork, false, 'at the door it is no longer one of the first');
  for (const [p, id] of others) same((await p.ends(id)).status, 'done');
  assert.ok(Date.now() - begun < 15_000, `${Date.now() - begun} ms for three short ones`);
  same((await slow.run(one)).finishedAt, null);
  const run = await slow.ends(one, 90_000);
  same([run.status, run.code], ['done', null]);
  await sameModel(slow, one, file);
  same(new Set(f.sent).size, all(file).length);
  assert.ok(run.pauses >= 1 && f.ears.of('queued').some((e) => e.why === 'late' && e.position === 1), JSON.stringify(f.ears.of('queued')));
  same([lanes.server.slow.size, heldNow()], [0, 0]);
});

test('nobody else is there: a slow line keeps its slot', async () => {
  const me = browser(), file = madeFile({ rows: 20_000 }), { id } = await me.order(order(file, { ms: 1 }));
  feed(me, id, file, { slow: 2000, atOnce: 1 });
  same([(await me.ends(id, 60_000)).status, (await me.run(id)).pauses], ['done', 0]);
});

test('a line that is known to be slow gives the slot back as soon as its window is empty, not only with the next beat', async () => {
  await oneSlot();
  const lane = lanes.server, slow = browser(), quick = [1, 2, 3].map(() => browser()), file = madeFile({ rows: 120_000 }), waits = [], { begin } = lane;
  lane.begin = (run, how) => { const job = begin.call(lane, run, how), { leave } = job; job.leave = (why) => { if (why === 'slow' && !job.leaving && lane.slow.has(run.id)) waits.push(Math.round(job.waits(Date.now()))); return leave.call(job, why); }; if (lane.slow.has(run.id)) job.beat = () => {}; return job; };
  try {
    const { id } = await slow.order(order(file, { ms: 1 })); feed(slow, id, file, { slow: 250, atOnce: 1 });
    await until('it is at work', () => atWork().includes(id));
    // Somebody is ready all the time.
    for (const p of quick) for (let i = 0; i < 4; i++) await p.slow({ ms: 20, steps: 50 });
    same((await slow.ends(id, 90_000)).status, 'done');
    await sameModel(slow, id, file);
  } finally { delete lane.begin; }
  // Without any beat in those turns: nobody but the run itself can have seen it.
  waits.sort((a, b) => a - b);
  assert.ok(waits.length >= 2 && waits[0] >= 100 && waits[waits.length >> 1] < 350, `ms without a piece before it gave back: ${waits}`);
});

test('whose page finds no place to listen is passed over until it is back: not late, not away, and it keeps its turn', async () => {
  const most = LIMITS.allStreams, [holder, me, next] = [1, 2, 3].map(() => browser()), file = madeFile({ rows: 10_000 }), ear = holder.listen((await holder.slow({ ms: 20, steps: 5000 })).id);
  await until('the only place is taken', () => ear.events.length);
  LIMITS.allStreams = 1;
  try {
    const { id } = await me.order(order(file, { ms: 1 })), no = await me.get(`/runs/${id}/events`);
    same([no.http, no.code, no.retryAfterMs >= 5000 && no.retryAfterMs <= 10_000], [503, 'BUSY', true]);
    // Longer than an empty slot waits for the first byte (3 s). Somebody behind it has the slot meanwhile.
    const { id: behind } = await next.slow({ steps: 1 }); same((await next.ends(behind)).status, 'done');
    await sleep(4500);
    const run = await me.run(id); same([run.status, run.pauses, run.position], ['queued', 0, 1]);
    ear.close(); LIMITS.allStreams = most; feed(me, id, file);
    const end = await me.ends(id); same([end.status, end.pauses], ['done', 0]);
  } finally { LIMITS.allStreams = most; ear.close(); }
});

test('two slow lines and nobody else: the slot goes over only for a full window, not for each piece', async () => {
  await oneSlot();
  const lane = lanes.server, people = [browser(), browser()], file = madeFile({ rows: 60_000 }), ids = [], turns = [], { begin } = lane;
  lane.begin = (run, how) => { const window = lane.aheadOf(run.id)?.window; turns.push({ id: run.id, slow: lane.slow.has(run.id), full: !!window?.full(), here: window?.here.size ?? 0, alone: !lane.rows().some((r) => r.id !== run.id) }); return begin.call(lane, run, how); };
  try {
    for (const p of people) ids.push((await p.order(order(file, { ms: 1 }))).id);
    people.forEach((p, i) => feed(p, ids[i], file, { slow: 400, atOnce: 1 }));
    for (const [i, p] of people.entries()) same([(await p.ends(ids[i], 120_000)).status, (await p.run(ids[i])).code], ['done', null]);
  } finally { delete lane.begin; }
  const again = turns.filter((t) => t.slow), why = JSON.stringify(turns);
  assert.ok(again.length >= 1, `neither was slow: ${why}`);
  // Whoever is the last one left needs no full window: nobody else could use the slot.
  assert.ok(again.every((t) => t.full || t.alone), why);
  // Both have 24 pieces. A new process for every one of them would be 48 turns.
  assert.ok(turns.length <= 10, why);
  for (const [i, p] of people.entries()) await sameModel(p, ids[i], file);
});

test('three in the line send ahead, the fourth is not asked yet, and whoever is ready first begins first', async () => {
  await oneSlot();
  const busy = browser(), long = (await busy.slow({ ms: 20, steps: 5000 })).id, file = madeFile({ rows: 30_000 }), people = [1, 2, 3, 4].map(() => browser()), ids = [];
  await until('the slot is taken', () => atWork().includes(long));
  for (const p of people) ids.push((await p.order(order(file, { ms: 1 }))).id);
  // The first one in the line listens, and its first piece isn't here yet.
  let comes = false;
  const fs = people.map((p, i) => feed(p, ids[i], file, i === 0 ? { only: () => comes } : {}));
  await until('the two behind it are ready', () => ids.slice(1, 3).every((id) => lanes.server.aheadOf(id)?.window.ready()));
  same(lanes.server.ahead.map((one) => one.id), ids.slice(0, 3));
  const last = await people[3].run(ids[3]);
  same([last.status, last.feed.want, fs[3].sent], ['queued', [], []]);
  lanes.server.aheadOf(ids[0]).window.begun = true;
  await busy.post(`/runs/${long}/stop`);
  await until('the second one begins', () => atWork().some((id) => ids.slice(1).includes(id)));
  same((await people[0].run(ids[0])).finishedAt, null);
  comes = true;
  for (const [i, p] of people.entries()) { same((await p.ends(ids[i], 90_000)).status, 'done'); await sameModel(p, ids[i], file); }
});

test('whoever pauses comes back into a line that is full', async () => {
  const me = browser(), { queue } = lanes.server.numbers, run = await me.slow({ steps: 3 }), file = madeFile({ rows: 30_000 });
  await me.ends(run.id);
  await oneSlot();
  const long = await browser().slow({ ms: 20, steps: 5000 }), { id } = await me.order(order(file, { ms: 1 }));
  feed(me, id, file);
  await me.post(`/runs/${id}/pause`);
  same((await me.run(id)).status, 'paused');
  lanes.server.numbers.queue = 2;
  try {
    for (let i = 0; i < 2; i++) await browser().slow({ steps: 1 });
    const full = await browser().post('/runs', { model: 'test-slow', where: 'server', params: { steps: 1, ms: 1 }, data: null });
    same([full.http, full.code], [503, 'QUEUE_FULL']);
    const back = await me.post(`/runs/${id}/resume`, { print: file.print });
    same([back.http, back.data?.run.id], [200, id], back.text);
  } finally { lanes.server.numbers.queue = queue; }
  same([tables().q.runById.get({ id }).finishedAt, !!long.id], [null, true]);
});

test('the card: a slow line that is called gets in at the first try, and is called once', async () => {
  const pc = worker(), me = browser(), file = madeFile({ rows: 60_000 }); await pc.beat();
  const { id } = await me.order(order(file, { ms: 1 }, { where: 'gpu' })), lane = lanes.gpu;
  await until('it is asked for pieces', () => lane.aheadOf(id)?.window.want().length);
  lane.slow.set(id, Date.now());                                          // as after a turn in which it was
  let called = 0; const { start } = lane.work;
  lane.work.start = (run) => { const before = lane.called; start(run); if (lane.called !== before) called += 1; };
  try {
    feed(me, id, file, { only: (pass, part) => pass === 0 && part === 0 });
    await until('a run is called', async () => (await pc.get('/ml-next')).data?.runId === id);
    assert.ok(!lane.aheadOf(id).window.full()); await sleep(600);
    same([(await pc.get(`/ml-job/${id}`)).http, called], [200, 1]);
  } finally { lane.work.start = start; await pc.beat({ off: true }); }
});

test('the card: as many as the PC says, one of them called at a time, and a run it does not know any more begins again', async () => {
  const pc = worker(), people = [1, 2, 3].map(() => browser()), ids = [], set = { model: 'linear-regression', where: 'gpu', data: { set: 'line', rows: 200 } };
  await pc.beat();
  for (const p of people) ids.push((await p.order(set)).id);
  const call = () => until('a run is called', async () => (await pc.get('/ml-next')).data?.runId), slots = async () => (await people[0].get('/status')).data.gpu.slots;
  const first = await call();
  same((await pc.get(`/ml-job/${first}`)).http, 200);
  await pc.beat();
  same([await slots(), (await pc.get('/ml-next')).data.runId], [1, null], 'an old worker takes one');
  await pc.beat({ slots: 2, running: [first] });
  const second = await call();
  same((await pc.get(`/ml-job/${second}`)).http, 200);
  await pc.beat({ slots: 9, running: [first, second] });
  same([await slots(), (await pc.get('/ml-next')).data.runId, lanes.gpu.jobs.map((job) => job.run.id)], [2, null, [first, second]]);
  // It has time for none: what is at work goes on.
  await pc.beat({ slots: 0, running: [first, second] });
  same([await slots(), (await pc.post('/ml-progress', { runId: first, step: 1, of: 3 })).http], [0, 200]);
  await pc.post('/ml-stopped', { runId: second });
  await sleep(300);
  same((await pc.get('/ml-next')).data.runId, null);
  // The worker was started anew and knows nothing of the first one.
  const was = Date.now();
  while (lanes.gpu.jobOf(first) && Date.now() - was < 10_000) { await pc.beat({ slots: 1, running: [] }); await sleep(200); }
  assert.ok(Date.now() - was >= 1000, 'not at once: its first word may be on the way');
  same([(await people[ids.indexOf(first)].run(first)).status, await call()], ['queued', first]);
  await pc.beat({ off: true });
});
