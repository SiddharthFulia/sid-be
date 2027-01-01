// GET /live: one stream for a tab, with what is going on in both places and how the own runs are. And GET and DELETE
// /mine: everything of a visitor, counted and gone at once.
import test, { after, afterEach } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { ML_STILL_MS: '1500', ML_STREAMS_PER_IP: '40' });
const { PAGE, PASS, address, browser, bytes, close, db, lanes, log, remains, sleep, tables, until, vault, worker } = await import('./stand.mjs');
const { LIMITS } = await import('../../services/ml/config.js');
const live = await import('../../services/ml/live.js');

after(close);
const opened = [];
// Whatever a test left open when it failed is no fault of the next one.
afterEach(async () => { for (const t of opened.splice(0)) t.close(); await until('nobody listens', () => live.tabsNow() === 0); });
/** Opens /live: { events, state: the whole as the page lays it together, runs: id → run, ended, close() }. */
function tab(me, { key = true } = {}) {
  const stop = new AbortController(), out = { events: [], state: {}, runs: new Map(), ended: false, beats: 0, http: null, close: () => stop.abort() };
  out.done = (async () => {
    const res = await fetch(`${me.base}/ml/live`, { headers: { origin: PAGE, 'x-real-ip': me.from, ...(key && { 'x-client-key': me.key }), ...(me.cookie && { cookie: `sid_player=${me.cookie}` }) }, signal: stop.signal });
    out.http = res.status;
    if (res.status !== 200) { out.text = await res.text(); return; }
    let text = '';
    for await (const part of res.body) {
      text += Buffer.from(part).toString('utf8');
      for (let at; (at = text.indexOf('\n\n')) >= 0; text = text.slice(at + 2)) {
        const block = text.slice(0, at), data = /^data: (.*)$/m.exec(block)?.[1];
        if (block.startsWith(': hb')) out.beats += 1;
        if (!data) continue;
        const e = JSON.parse(data);
        e.came = Date.now();
        out.events.push(e);
        if (e.type === 'live.status') for (const name of ['you', 'server', 'gpu', 'limits']) if (e[name] !== undefined) out.state[name] = e[name] && { ...out.state[name], ...e[name] };
        if (e.type === 'live.run') { if (e.gone) out.runs.delete(e.id); else out.runs.set(e.run.id, e.run); }
      }
    }
  })().catch((err) => { if (!stop.signal.aborted) out.error = err; }).finally(() => { out.ended = true; });
  opened.push(out);
  out.of = (type) => out.events.filter((e) => e.type === `live.${type}`);
  out.opens = () => until('the first state', () => out.events.length > 0 || out.ended);
  return out;
}
const same = (a, b, what) => assert.deepEqual(a, b, what);

test('the first event is the whole state, after that only what changed, and laid together it is what /status says', async () => {
  const me = browser(), t = tab(me);
  await t.opens();
  const [first] = t.events, { data } = await me.get('/status');
  same([first.type, 'seq' in first, Object.keys(first).sort()], ['live.status', false, ['at', 'came', 'gpu', 'limits', 'server', 'type', 'you']]);
  for (const name of ['limits', 'you', 'gpu']) same(first[name], data[name], name);
  same({ ...first.server, pace: 0 }, { ...data.server, pace: 0 });
  await sleep(2300);
  same(t.events.slice(1).map((e) => JSON.stringify(e)), [], 'nothing happens, so nothing is said');

  const a = await me.slow({ ms: 20, steps: 60 }), b = await me.slow({ ms: 20, steps: 5 });
  await until('both are told', () => t.runs.size === 2);
  await until('one waits', () => t.state.server.waiting === 1 && t.state.server.running === 1);
  for (const e of t.of('status').slice(1)) { assert.ok(!('limits' in e)); assert.ok(!e.server || !('on' in e.server), 'a field that stayed as it was'); }
  same(t.state.you.waiting, 2);
  const now = (await me.get('/status')).data;
  same([t.state.server.slots, t.state.you.runsLeft, t.state.gpu.on], [now.server.slots, now.you.runsLeft, false]);
  same(Object.keys(t.runs.get(b.id)).filter((k) => ['result', 'curves'].includes(k)), []);
  await until('both are done', () => [a, b].every((r) => t.runs.get(r.id)?.status === 'done'));
  for (const { id } of [a, b]) {
    const { curves, result, error, ...run } = await me.run(id);
    same({ ...t.runs.get(id), error: 0 }, { ...run, error: 0 }, 'the last word about a run is the whole run');
    const told = t.of('run').filter((e) => e.run?.id === id);
    told.forEach((e, i) => { if (i) assert.ok(e.at - told[i - 1].at >= 900, `${e.at - told[i - 1].at} ms after the one before`); });
  }
  await until('the line is empty again', () => t.state.server.waiting === 0 && t.state.server.running === 0 && t.state.you.waiting === 0);
  t.close();
});

test('a new name, a deleted run and a deleted data set are told at once', async () => {
  const me = browser(), set = await me.save(), run = await me.ends((await me.order({ model: 'ridge-regression', data: { dataset: set.id, recipe: { target: 'b' } } })).id), t = tab(me);
  await t.opens();
  same([t.runs.size, t.state.you.datasets, t.state.you.runs], [0, 1, 1], 'one that is over stands in the list, not here');
  const asked = Date.now();
  await me.patch(`/runs/${run.id}`, { name: 'Another name' });
  await until('the name', () => t.runs.get(run.id)?.name === 'Another name');
  assert.ok(t.of('run')[0].came - asked < 700);
  await me.del(`/datasets/${set.id}`);
  await until('it is gone', () => t.of('run').some((e) => e.gone && e.id === run.id));
  await until('and no longer counted', () => t.state.you.datasets === 0 && t.state.you.runs === 0 && t.state.you.models === 0);
  const other = await me.slow({ steps: 1 });
  await me.ends(other.id);
  await me.del(`/runs/${other.id}`);
  await until('the second one too', () => t.of('run').some((e) => e.gone && e.id === other.id));
  t.close();
});

test('nobody hears of the runs of others, and without a key there is only what everybody may know', async () => {
  // The one who trains listens as well: what is said to them is said to nobody else.
  const me = browser(), other = browser(), mine = tab(me), none = tab(browser(), { key: false }), theirs = tab(other);
  await Promise.all([mine.opens(), none.opens(), theirs.opens()]);
  const run = await other.slow({ ms: 20, steps: 150 });
  await until('the place is taken', () => mine.state.server.running === 1 && none.state.server.running === 1);
  await other.ends(run.id);
  await until('and free', () => mine.state.server.running === 0 && none.state.server.running === 0);
  await until('the owner hears of the end', () => theirs.runs.get(run.id)?.status === 'done');
  await other.del(`/runs/${run.id}`); await until('and that it is deleted', () => !theirs.runs.size); await sleep(200);
  same([mine.runs.size, none.runs.size, none.state.you], [0, 0, null]);
  const said = JSON.stringify([mine.events, none.events]);
  assert.ok(!said.includes(run.id));
  mine.close(); none.close(); theirs.close();
});

test('who opens it while something is going on gets each run that is not over', async () => {
  const me = browser(), a = await me.slow({ ms: 20, steps: 200 }), b = await me.slow({ steps: 1 });
  await me.runs(a.id);
  const t = tab(me);
  await until('both', () => t.runs.size === 2);
  same([t.runs.get(a.id).status, t.runs.get(b.id).status, t.runs.get(b.id).position], ['running', 'queued', 1]);
  await until('its steps are told', () => t.runs.get(a.id).step > 5);
  await me.post(`/runs/${a.id}/stop`);
  await until('the end', () => t.runs.get(a.id).status === 'stopped' && t.runs.get(b.id).status === 'done');
  t.close();
});

test('the card: on, warm, off, and a wait is not told again each second', async () => {
  const pc = worker(), me = browser(), t = tab(me);
  await t.opens();
  same([t.state.gpu.on, t.state.gpu.estimateMs], [false, null]);
  await pc.beat({ temperature: 51 });
  await until('on', () => t.state.gpu.on === true && t.state.gpu.temperature === 51 && t.state.gpu.estimateMs === 0);
  await pc.beat({ temperature: 79, warm: true });
  await until('warm', () => t.state.gpu.warm === true && t.state.gpu.estimateMs === null);
  await pc.beat({ off: true });
  await until('off', () => t.state.gpu.on === false);
  lanes.server.closed = { why: 'test', at: Date.now() };
  await until('switched off', () => t.state.server.closed === true && t.state.server.on === false && t.state.server.estimateMs === null);
  lanes.server.closed = null;
  await until('and on', () => t.state.server.closed === false && t.state.server.on === true && t.state.server.estimateMs === 0);
  t.close();
});

test('logging in ends the stream of the browser, logging out that of the account', async () => {
  const me = browser(), guest = tab(me);
  await guest.opens();
  const run = await me.slow({ ms: 20, steps: 100 });
  await until('told', () => guest.runs.has(run.id));
  await me.join('live-ada');
  await until('the stream of the guest is over', () => guest.ended);
  const t = tab(me);
  await t.opens();
  same([t.state.you.signedIn, t.runs.has(run.id)], [true, true], 'and the run came along');
  await me.ask('POST', '/player/logout', {});
  // Looked at once a minute: here the minute is over.
  live.minuteIsOver();
  await until('the stream of the account is over', () => t.ended);
  const gone = browser();
  await gone.join('live-bea');
  const last = tab(gone);
  await last.opens();
  await gone.ask('DELETE', '/player/me', { password: PASS });
  await until('an account that is deleted hears nothing more', () => last.ended);
});

test('many tabs: 12 of one person, 40 behind one address, and each gives its place back', async () => {
  const from = address(), me = browser({ from }), mine = Array.from({ length: 12 }, () => tab(me));
  await Promise.all(mine.map((t) => t.opens()));
  const more = tab(me);
  await more.done;
  same([more.http, JSON.parse(more.text).code], [429, 'RATE_MINUTE']);
  const others = Array.from({ length: 28 }, (_, i) => tab(browser({ from }), { key: i % 2 === 0 }));
  await Promise.all(others.map((t) => t.opens()));
  const last = tab(browser({ from }), { key: false });
  await last.done;
  same(last.http, 429);
  same(live.tabsNow(), 40);
  for (const t of [...mine, ...others]) t.close();
  await until('all are closed', () => live.tabsNow() === 0);
  const again = tab(me);
  await again.opens();
  same(again.http, 200);
  again.close();
  await until('nobody listens', () => live.tabsNow() === 0);
});

test('everybody together: a tab more is asked to come back, and who follows a run of their own gets a place all the same', async () => {
  const before = [LIMITS.allStreams, LIMITS.allTabs], [ada, ben, cat, dan] = [1, 2, 3, 4].map(() => browser()), figures = async () => (await browser().ask('GET', '/admin/ml', undefined, vault())).data.watching;
  const turned = (await figures()).turnedAway, { id } = await ben.slow({ ms: 20, steps: 5000 }), other = (await dan.slow({ ms: 20, steps: 5000 })).id, ears = [];
  Object.assign(LIMITS, { allStreams: 3, allTabs: 2 });
  try {
    const own = tab(ben), only = tab(ada); await own.opens(); await only.opens();
    const more = tab(cat); await more.opens(); const no = JSON.parse(more.text);
    same([more.http, no.code, no.retryAfterMs >= 20_000 && no.retryAfterMs <= 40_000], [503, 'BUSY', true]);
    assert.match(no.message, /Too many people are watching/);
    const first = ben.listen(id); ears.push(first); await until('he hears of his run', () => first.events.length);
    same([only.ended, own.ended, await figures()], [false, false, { open: 3, tabs: 2, most: 3, mostTabs: 2, turnedAway: turned + 1 }]);
    // All three are taken. Now somebody wants to follow a run: the one without a run leaves, not the one who trains.
    const second = dan.listen(other); ears.push(second); await until('she hears of hers', () => second.events.length); await until('the tab is closed', () => only.ended);
    same([second.http, own.ended, (await figures()).tabs], [200, false, 1]);
    const third = ben.listen(id); ears.push(third); await until('the last tab goes as well', () => own.ended); await until('he hears it twice', () => third.events.length);
    const last = await dan.get(`/runs/${other}/events`); same([last.http, last.code], [503, 'BUSY'], 'only runs are left, and nobody is sent away for another run');
    for (const one of ears) one.close();
    await until('all places are free', async () => (await figures()).open === 0);
    const again = tab(cat); await again.opens(); same(again.http, 200);
  } finally { [LIMITS.allStreams, LIMITS.allTabs] = before; for (const one of ears) one.close(); for (const [me, run] of [[ben, id], [dan, other]]) await me.del(`/runs/${run}`); }
});
test('what the environment sets otherwise is named for the owner, with names and numbers only', async () => {
  const { settings } = (await browser().ask('GET', '/admin/ml', undefined, vault())).data;
  same(settings.find((s) => s.name === 'ML_STREAMS_PER_IP'), { name: 'ML_STREAMS_PER_IP', value: 40, standard: 400 });
  for (const s of settings) { same(Object.keys(s), ['name', 'value', 'standard']); assert.match(s.name, /^ML_[A-Z_]+$/); same([typeof s.value, typeof s.standard], ['number', 'number']); assert.notEqual(s.value, s.standard); }
  assert.ok(log.some((l) => /the environment sets .*ML_STREAMS_PER_IP to 40 \(standard 400\)/.test(l)));
});

test('a hundred tabs cost one look a second, and no question of their own', async () => {
  const people = Array.from({ length: 100 }, () => browser()), all = people.map((me) => tab(me));
  await Promise.all(all.map((t) => t.opens()));
  // A run of the tests before that ends just now asks for the room on the disk.
  await until('nobody trains any more', () => Object.values(lanes).every((l) => !l.jobs.length && !l.rows().length));
  await sleep(1100);
  const { q } = tables(), names = ['room', 'countActive', 'activeOf', 'pausedOf', 'waiting'], count = Object.fromEntries(names.map((n) => [n, 0])), real = names.map((n) => q[n]);
  for (const n of names) q[n] = new Proxy(q[n], { get: (on, key) => { const v = on[key]; return typeof v === 'function' ? (...a) => { count[n] += 1; return v.apply(on, a); } : v; } });
  await sleep(4000);
  names.forEach((n, i) => { q[n] = real[i]; });
  same([count.room, count.countActive, count.activeOf, count.pausedOf], [0, 0, 0, 0]);
  const t = performance.now();
  live.lookNow();
  assert.ok(performance.now() - t < 20, `${performance.now() - t} ms`);
  for (const one of all) one.close();
  await until('nobody listens', () => live.tabsNow() === 0);
});

test('who reads nothing is cut off, and who reads slowly gets the state of then', async () => {
  const said = [], line = { full: () => line.stuck, write: (t) => said.push(t), cut: () => said.push('cut'), end: () => said.push('end'), stuck: false };
  const me = browser(), { owner } = { owner: `k:${'0'.repeat(40)}` };
  await me.get('/status');
  const open = live.openTab({ owner, ip: 'x', signedIn: false, left: null }, line);
  said.length = 0;
  line.stuck = true;
  const run = await me.slow({ ms: 20, steps: 150 });
  await until('it works', () => lanes.server.jobs.length === 1);
  await sleep(1200);
  same(said, [], 'nothing is put behind what is not read');
  line.stuck = false;
  open.drained();
  same(said.length, 1);
  assert.match(said[0], /event: live\.status\ndata: \{"type":"live\.status","at":\d+,"you":\{.*"server":\{"on":true.*"running":1/);
  await me.ends(run.id);
  line.stuck = true;
  await until('cut off', () => said.at(-1) === 'cut', 10_000);
  same(live.tabsNow(), 0);
});

test('/mine: counted, and gone at once with what is at work', async () => {
  const me = browser(), other = browser(), keeps = await other.save('Not yours');
  for (let i = 0; i < 3; i++) await me.save(`Set ${i}`);
  const done = await me.ends((await me.order({ model: 'ridge-regression', data: { dataset: (await me.save('Used')).id, recipe: { target: 'b' } } })).id);
  same(done.status, 'done');
  const a = await me.slow({ ms: 20, steps: 2000 }), b = await me.slow({ steps: 1 }), t = tab(me);
  await until('both', () => t.runs.size === 2);
  const { data } = await me.get('/mine');
  same({ ...data, bytes: data.bytes > 0 }, { runs: 3, datasets: 4, models: 1, bytes: true, maxBytes: 40 * 1024 ** 2, atWork: 2, most: { runs: 60, datasets: 10, models: 20 } });
  for (const body of [{}, { sure: 'yes' }]) { const no = await me.ask('DELETE', '/ml/mine', body); same([no.http, no.code], [400, 'VALIDATION']); }
  same((await me.get('/mine')).data.runs, 3);
  const gone = await me.ask('DELETE', '/ml/mine', { sure: true });
  same([gone.http, gone.data.deleted.runs, gone.data.deleted.datasets, gone.data.deleted.models], [200, 3, 4, 1], gone.text);
  same((await me.get('/mine')).data, { runs: 0, datasets: 0, models: 0, bytes: 0, maxBytes: 40 * 1024 ** 2, atWork: 0, most: { runs: 60, datasets: 10, models: 20 } });
  await until('the place is free', () => lanes.server.jobs.length === 0);
  await until('told', () => [a.id, b.id, done.id].every((id) => t.of('run').some((e) => e.gone && e.id === id)) && t.state.you.runs === 0);
  await until('nothing is left of it', () => remains(a.id) + remains(b.id) + remains(done.id) === 0);
  same((await other.get(`/datasets/${keeps.id}`)).http, 200, 'of others nothing');
  t.close();
});

test('/mine with a great many: others are answered in between, and what comes meanwhile stays', async () => {
  const me = browser(), { q } = tables(), first = await me.slow({ steps: 1 }), { owner } = db.prepare('SELECT owner FROM ml_runs WHERE id = ?').get(first.id);
  await me.ends(first.id);
  const store = await import('../../services/ml/store.js'), { removeAll } = await import('../../services/ml/mine.js'), at = Date.now() - 1000;
  const copy = db.prepare(`INSERT INTO ml_runs SELECT ${Object.keys(db.prepare('SELECT * FROM ml_runs LIMIT 1').get()).map((c) => (c === 'id' ? '@id' : c === 'createdAt' ? '@at' : `"${c}"`)).join()} FROM ml_runs WHERE id = @from`);
  db.transaction(() => { for (let i = 0; i < 2000; i++) copy.run({ id: store.newId(), at: at - i, from: first.id }); })();
  // How long that takes says more about the computer than about the server. So it is counted how many go between two turns of the loop.
  const real = q.dropRun;
  let most = 0, n = 0, longest = 0, before = performance.now(), on = true;
  q.dropRun = { run: (what) => { n += 1; return real.run(what); } };
  const beat = () => { const now = performance.now(); longest = Math.max(longest, now - before); most = Math.max(most, n); before = now; n = 0; if (on) setImmediate(beat); };
  setImmediate(beat);
  const going = removeAll(owner);
  await sleep(1);
  const late = store.newId();
  copy.run({ id: late, at: Date.now() + 1, from: db.prepare('SELECT id FROM ml_runs WHERE owner = ? LIMIT 1').pluck().get(owner) });
  same((await going).runs, 2001);
  on = false;
  q.dropRun = real;
  same(store.roomOf(owner).runs, 1);
  same((await me.run(late)).id, late);
  assert.ok(most > 0 && most <= 20, `${most} without an answer in between`);
  process.stdout.write(`# 2,001 runs of one person deleted, the longest standstill ${longest.toFixed(1)} ms\n`);
  assert.deepEqual(log.filter((l) => /live state/.test(l)), []);
});
