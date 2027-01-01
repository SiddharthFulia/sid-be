// The log of a run (run.log): the same lines for both places, in order, each fact once, and nothing of anybody's data.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { ML_SERVER_SLICE_MS: '600', ML_FEED_MS: '400', ML_KEEP_MS: '300' });
const { browser, bytes, close, lanes, log, second, sleep, tables, until, unpack, worker } = await import('./stand.mjs');
const { feeder, madeFile, order } = await import('./file.mjs');

after(close);
const same = (a, b, what) => assert.deepEqual(a, b, what);
/** The lines of a run as somebody gets them who comes late. */
async function logOf(me, id) { const ears = me.listen(id); await ears.done; return ears.of('log').flatMap((e) => e.lines); }
const whats = (lines) => lines.map((l) => l.what), some = (lines, what) => lines.filter((l) => l.what === what);
const KNOWN = ['ordered', 'line', 'moved', 'slot', 'loaded', 'piece', 'phase', 'round', 'use', 'kept', 'gave', 'test', 'saved', 'end'];
/** What is true of every log. */
function fine(lines, status) {
  for (const l of lines) { assert.ok(KNOWN.includes(l.what), l.what); for (const [k, v] of Object.entries(l)) assert.ok(typeof v === 'number' ? Number.isFinite(v) : ['string', 'boolean'].includes(typeof v), `${l.what}.${k}`); }
  lines.forEach((l, i) => assert.ok(!i || l.at >= lines[i - 1].at, `${l.what} before ${lines[i - 1]?.what}`));
  same([whats(lines)[0], lines.at(-1).what, lines.at(-1).status, some(lines, 'end').length], ['ordered', 'end', status, 1]);
  const phases = some(lines, 'phase').map((l) => l.phase);
  same(phases, [...new Set(phases)]);
}

test('a run on the server from the order to its model', async () => {
  const me = browser(), X = Float64Array.from({ length: 900 }, (_, i) => Math.sin(i) * 7.123457), columns = ['a secret', 'another'].map((name) => ({ name, kind: 'number' }));
  const a = await me.post('/runs', bytes({ run: { model: 'linear-regression', where: 'server' }, d: 2, columns, target: { name: 'the third', kind: 'number' }, y: true }, X.subarray(0, 600), X.subarray(600)));
  assert.equal(a.http, 202, a.text);
  const run = await me.ends(a.data.run.id), lines = await logOf(me, run.id);
  assert.equal(run.status, 'done', log.at(-1));
  fine(lines, 'done');
  same(lines[0], { at: lines[0].at, what: 'ordered', where: 'server', auto: false });
  same(whats(lines).filter((w) => ['slot', 'loaded', 'test', 'saved', 'end'].includes(w)), ['slot', 'loaded', 'test', 'saved', 'end']);
  const [loaded] = some(lines, 'loaded'), [tested] = some(lines, 'test'), [saved] = some(lines, 'saved'), rounds = some(lines, 'round');
  same([loaded.rows, loaded.columns, loaded.bytes, loaded.ms >= 0], [300, 2, 300 * 3 * 8, true]);
  same(tested.rows, run.result.held.rows);
  same(saved.bytes, (await me.get('/models')).data.items[0].bytes);
  assert.ok(rounds.length && rounds.at(-1).loss >= 0 && rounds.at(-1).of > 0, JSON.stringify(rounds));
  assert.ok(lines.at(-1).ms > 0);
  const text = JSON.stringify(lines);
  for (const secret of ['a secret', 'another', 'the third', String(X[1]), String(X[601])]) assert.ok(!text.includes(secret), secret);
});

test('rounds come once a second at most, the first at once and the last always; what it takes every five seconds', async () => {
  const me = browser(), { id } = await me.slow({ ms: 50, steps: 130 }), ears = me.listen(id), run = await me.ends(id);
  await ears.done;
  const lines = ears.of('log').flatMap((e) => e.lines), rounds = some(lines, 'round'), [slot] = some(lines, 'slot');
  fine(lines, 'done');
  assert.ok(rounds.length >= 5 && rounds.length <= 10, `${rounds.length} rounds in ${run.ms} ms`);
  rounds.slice(0, -1).forEach((r, i) => assert.ok(!i || r.at - rounds[i - 1].at >= 990));
  same([rounds.at(-1).step, rounds.at(-1).of, rounds.at(-1).loss], [130, 130, 0.00769231]);
  const [use] = some(lines, 'use');
  assert.ok(use && use.at - slot.at >= 4900 && use.memory > 2e7 && use.load > 20 && use.load < 400 && !('temperature' in use), JSON.stringify(use));
  same(some(lines, 'phase').map((l) => l.phase), ['count']);
  same(run.status, 'done');
  // Once a second at most it is written down.
  const at = ears.of('log').map((e) => e.at);
  assert.ok(at.length <= 12, `${at.length} events`);
});

test('a file: its pieces, what was put aside, and the slot given back and taken again', async () => {
  const file = madeFile({ rows: 60_000 }), a = browser(), b = browser();
  // Several turns long, however quick this machine is: a run that is done within another turn keeps the slot.
  const one = (await a.order(order(file, { ms: 150 }))).id, f = feeder(a, one, file);
  await until('it learns', async () => (await a.run(one)).step > 0);
  const two = (await b.order(order(file, { ms: 5 }))).id, g = feeder(b, two, file), run = await a.ends(one);
  await b.ends(two);
  await f.ears.done; await g.ears.done;
  const lines = f.ears.of('log').flatMap((e) => e.lines), pieces = some(lines, 'piece');
  fine(lines, 'done');
  same(run.status, 'done');
  same([pieces.reduce((n, p) => n + p.rows, 0), pieces.reduce((n, p) => n + (p.count ?? 1), 0)], [120_000, 24], JSON.stringify(pieces));
  same([pieces.at(-1).pass, pieces.at(-1).passes, pieces.at(-1).part, pieces.at(-1).parts], [2, 2, 12, 12]);
  assert.ok(pieces.every((p) => p.bytes >= p.rows * 20 && p.ms >= 0 && p.part >= 1));
  const slots = some(lines, 'slot'), gave = some(lines, 'gave');
  assert.ok(slots.length >= 2 && gave.length === slots.length - 1 && gave.every((g) => g.why === 'slice'), JSON.stringify([slots, gave]));
  same(slots.map((s) => s.attempt), slots.map((_, i) => i + 1));
  assert.ok(some(lines, 'kept').length >= gave.length && some(lines, 'kept').every((k) => k.bytes > 0));
  same(some(lines, 'loaded'), [], 'a file is never there as a whole');
  const waited = some(g.ears.of('log').flatMap((e) => e.lines), 'line');
  same([waited[0].position, waited[0].inLine], [1, 1]);
});

test('stopped and failed: why it ended is in the last line, before the last event', async () => {
  const me = browser(), { id } = await me.slow({ ms: 20, steps: 5000 }), ears = me.listen(id);
  await me.runs(id);
  await me.post(`/runs/${id}/stop`);
  await ears.done;
  const last = ears.events.filter((e) => e.seq).slice(-2);
  same([last[0].type, last[0].lines.at(-1).status, last[1].type], ['run.log', 'stopped', 'run.stopped']);
  const wait = await me.slow({ ms: 20, steps: 5000 }), behind = await me.slow({ steps: 1 });
  await me.runs(wait.id);
  await me.post(`/runs/${behind.id}/stop`);
  const lines = await logOf(me, behind.id);
  same([whats(lines), lines.at(-1).status], [['ordered', 'line', 'end'], 'stopped']);
  // It is deleted in the middle: no line comes after that.
  await sleep(1100);
  await me.del(`/runs/${wait.id}`);
  await sleep(1300);
  same(tables().own.prepare('SELECT COUNT(*) FROM events WHERE id = ?').pluck().get(wait.id), 0);
});

test('a place in the line stands in the log when it changes, and not each time', async () => {
  const { config } = await import('./stand.mjs'), me = browser(), busy = await me.slow({ ms: 20, steps: 5000 });
  await me.runs(busy.id);
  const people = Array.from({ length: 30 }, () => browser()), ids = [];
  for (const p of people) ids.push((await p.slow({ steps: 1 })).id);
  const of = (id) => tables().p.events.all({ id, after: 0, limit: 200 }).filter((e) => e.type === 'run.log').flatMap((e) => JSON.parse(e.body).lines).filter((l) => l.what === 'line').map((l) => l.position);
  await until('each has its first', () => ids.every((id) => of(id).length === 1));
  same(ids.map((id) => of(id)[0]).every((p, i) => p >= 1 && p <= i + 1), true);
  // Ten go. Nobody is told again within 20 seconds.
  for (let i = 0; i < 10; i++) await people[i].post(`/runs/${ids[i]}/stop`);
  await sleep(1500);
  assert.ok(ids.slice(10).every((id) => of(id).length === 1));
  for (const [id, was] of lanes.server.logged) lanes.server.logged.set(id, { ...was, at: was.at - 21_000 });
  await until('and then once', () => ids.slice(10).every((id) => of(id).length === 2));
  same(of(ids[29])[1], 20);
  assert.ok(config);
  await me.post(`/runs/${busy.id}/stop`);
  for (const [i, id] of ids.entries()) if (i >= 10) await people[i].ends(id);
  same(lanes.server.logged.size, 0);
});

test('the card: what the PC writes stands between the lines made here, by the clock of this server; anything else is dropped', async () => {
  const pc = worker(), me = browser();
  await pc.beat();
  const { id } = await me.order({ model: 'linear-regression', where: 'gpu', data: { set: 'line', rows: 200 } }), ears = me.listen(id);
  await until('it is called', async () => (await pc.get('/ml-next')).data.runId === id);
  const job = await pc.get(`/ml-job/${id}`), far = 7 * 3_600_000, clock = () => Date.now() - far;
  assert.equal(unpack(job.buf, { rows: 2e6 }).head.runId, id);
  await sleep(600);
  const begun = clock();
  await pc.post('/ml-progress', { runId: id, phase: 'fit', step: 1, of: 3, points: [{ step: 1, loss: 0.5, accuracy: 0.25 }], memory: 4e8, temperature: 61, now: clock(), log: [
    { at: begun, what: 'loaded', rows: 160, columns: 1, bytes: 2560, ms: 12, name: 'C:/secret' }, { at: clock(), what: 'use', memory: 4e8, temperature: 61, load: 97, speed: 1e6 },
    { at: clock(), what: 'say', text: 'anything' }, { what: 'end', status: 'done' }, null, 7, { at: 'x', what: 'use', memory: 'much' },
  ] });
  await pc.post('/ml-complete', { runId: id, result: { slug: 'linear-regression', scores: { test: { r2: 0.9 }, train: null }, held: { rows: 40 }, values: { loss: 0.1 }, steps: 3 }, state: { w: [1, 2] }, memory: 5e8, temperature: 62, now: clock(), log: [{ at: clock(), what: 'test', rows: 40 }] });
  await ears.done;
  const lines = ears.of('log').flatMap((e) => e.lines);
  fine(lines, 'done');
  same(whats(lines).filter((w) => w !== 'line'), ['ordered', 'slot', 'loaded', 'phase', 'round', 'use', 'test', 'saved', 'end'].sort((x, y) => whats(lines).indexOf(x) - whats(lines).indexOf(y)));
  const [loaded] = some(lines, 'loaded'), [use] = some(lines, 'use');
  same(loaded, { at: loaded.at, what: 'loaded', rows: 160, columns: 1, bytes: 2560, ms: 12 });
  same({ ...use, at: 0 }, { at: 0, what: 'use', memory: 4e8, temperature: 61, load: 97, speed: 1e6 });
  assert.ok(Math.abs(loaded.at - Date.now()) < 10_000, 'seven hours are not in it');
  assert.ok(loaded.at - some(lines, 'slot')[0].at >= 500, 'when it really was, and not when the turn began');
  same([some(lines, 'round')[0].loss, some(lines, 'round')[0].score], [0.5, 0.25]);
  await pc.beat({ off: true });
});

test('after a restart of the server the log goes on: the slot is given back, and the phases are not told again', async () => {
  const server = await second(), me = browser({ base: server.base });
  const file = madeFile({ rows: 60_000 }), { id } = await me.order(order(file, { ms: 60 })), f = feeder(me, id, file);
  await until('something of it is kept', () => f.ears.of('log').some((e) => e.lines.some((l) => l.what === 'kept')));
  await server.kill();
  f.stop();
  const next = await second({ folder: server.folder }), you = browser({ base: next.base, key: me.key }), g = feeder(you, id, file);
  await you.ends(id);
  await g.ears.done;
  const lines = g.ears.of('log').flatMap((e) => e.lines);
  fine(lines, 'done');
  same(some(lines, 'gave').map((l) => l.why), ['restart']);
  same(some(lines, 'slot').map((l) => l.attempt), [1, 2]);
  await next.kill();
});
