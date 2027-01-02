// What a bad day looks like: very many people at the same moment, and processes that go away in the middle. The programs are
// of straw (room.mjs), so it is the line that is tested here. Real ones run in live.test.mjs and press.test.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import '../ownFolder.mjs';
import * as code from './code.mjs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { kill, quit, sleep, startStack } from './stack.mjs';

const { SLUG } = code;
const submit = (text, more = {}) => ({ lang: 'js', slug: SLUG, kind: 'submit', code: text, ...more });
const quick = (text = code.straw(0)) => submit(text, { kind: 'run', only: ['Only the 0'] });
const last = (events) => events.findLast((e) => e.type === 'done' || e.type === 'failed');
const fine = (end, why = '') => assert.equal(end?.verdict, 'accepted', `${why} ${JSON.stringify(end)?.slice(0, 700)}`);
const at = async (opts, fn) => { const stack = await startStack(opts); try { await fn(stack); } finally { await stack.close(); } };
/** Awaited later. When something else fails before that, the streams that break then are only its echo. */
const later = (p) => { p.catch(() => {}); return p; };
/** n of them are at work or prepared, or more. */
const working = (stack, n = 1) => stack.until('at work', () => stack.ask("SELECT id FROM runs WHERE status = 'running'").length >= n);

// A busy computer needs minutes for this, and whoever waits that long isn't overtaken any more. That rule has its own test (order.test.mjs).
test('many people press at the same moment', () => at({ env: { JUDGE_AGED_MS: '3600000' } }, async (stack) => {
  const many = Number(process.env.JUDGE_TEST_PEOPLE) || 200, people = Array.from({ length: many }, () => stack.person()), from = Date.now();
  // One of them presses three times before anybody else, and a fourth time. The others don't wait for that.
  // Programs keep every slot until everybody stands in the line, however long this computer needs for that.
  const holding = await Promise.all([stack.person(), stack.person()].map(async (p) => { const { id } = await p.post(quick(code.straw(50_000))); return () => p.call('DELETE', `/runs/${id}`); }));
  await working(stack, 2);
  const greedy = stack.person(), three = [];
  for (let i = 0; i < 3; i++) three.push((await greedy.post(quick())).id);
  assert.equal((await greedy.call('POST', '/runs', quick())).code, 'AT_ONCE');
  const patient = later(Promise.all(three.map((id) => greedy.watch(id))));   // who doesn't listen loses a place that only waits
  const pressed = await Promise.all(people.map((p) => p.post(quick())));
  const accepted = Date.now() - from;
  for (const letGo of holding) await letGo();
  const free = Date.now();
  const slow = [];
  let asking = true;
  const asked = (async () => { while (asking) { const t = performance.now(); await stack.person().call('GET', '/languages'); slow.push(performance.now() - t); await sleep(50); } })();
  const streams = await Promise.all(people.map((p, i) => p.watch(pressed[i].id)));
  asking = false;
  await asked;
  assert.deepEqual(stack.ask('SELECT status, code, turn, startedAt, finishedAt, queuedAt FROM runs WHERE turn > 1'), [], `no press is cut off:\n${stack.judge.log.slice(-2500)}`);
  for (const events of streams) {
    assert.equal(last(events)?.verdict, 'accepted', JSON.stringify(last(events))?.slice(0, 300));
    const places = events.filter((e) => e.type === 'queued').map((e) => e.position);
    assert.deepEqual(places, [...places].sort((a, b) => b - a), `nobody is moved back: ${events.map((e) => `${e.type} ${e.position ?? ''}${e.again ? ' again' : ''} ${e.at - free}/${e.came - free}`).join(', ')}\n${stack.judge.log.slice(-1500)}`);
  }
  const ends = streams.map((events) => last(events).came - free).sort((a, b) => a - b);
  for (const events of await patient) fine(last(events), 'the greedy one too');
  const begun = (id) => stack.ask('SELECT startedAt FROM runs WHERE id = ?', id)[0].startedAt, others = pressed.map(({ id }) => begun(id)).sort((a, b) => a - b);
  // There are two places, and which of two programs gets ready a little sooner isn't a matter of the line.
  assert.ok(begun(three[0]) <= others[1], 'the first press keeps its place');
  assert.ok(begun(three[1]) >= Math.max(...others), 'the second press of somebody waits for the first one of everybody');
  slow.sort((a, b) => a - b);
  console.log(`# ${many} people: all in the line after ${accepted} ms, first result ${ends[0]} ms, last ${ends.at(-1)} ms, ${(many / (ends.at(-1) / 60_000)).toFixed(0)} a minute; the API answered meanwhile in ${slow[slow.length >> 1]?.toFixed(0)} ms (middle), ${slow.at(-1)?.toFixed(0)} ms (slowest of ${slow.length})`);
  await stack.until('every message is settled', () => stack.broker.open('code_runs') === 0);
}));

test('the judge is killed in the middle: the run comes again, and nobody has to do anything', () => at({}, async (stack) => {
  const me = stack.person(), { id } = await me.post(submit(code.straw(150))), watched = me.watch(id);
  await stack.until('some tests are told', () => stack.ask("SELECT id FROM runs WHERE status = 'running'").length === 1);
  await sleep(600);
  await kill(stack.judge);
  await sleep(300);
  await stack.startJudge();
  const events = await watched, again = events.findIndex((e) => e.type === 'compiling' && e.again);
  assert.ok(again > 0, 'the page hears that it begins anew');
  fine(last(events));
  const after = events.slice(again + 1).filter((e) => e.type === 'test');
  assert.equal(after.length, last(events).total, 'every test is told again');
  assert.ok(after[0].seq > 2000);
  assert.equal(stack.ask('SELECT attempt FROM runs WHERE id = ?', id)[0].attempt, 2);
  await stack.until('settled', () => stack.broker.open('code_runs') === 0);
}));

test('a run that is cut off every time ends with a sentence, not with a loop', () => at({ env: { JUDGE_SLOTS: '1' } }, async (stack) => {
  stack.trouble({ dies: true });
  const events = await stack.person().press(submit(code.straw(5000)));
  assert.deepEqual([last(events).type, last(events).code], ['failed', 'BROKEN']);
  assert.match(last(events).message, /not your code/);
  await stack.until('in the dead letters', () => stack.broker.depth('code_runs_failed') === 1);
  // The same when the room is fine and only this one never gets in.
  stack.trouble({ open: 'NO_ROOM' });
  assert.equal(last(await stack.person().press(quick())).code, 'BROKEN');
  stack.trouble({});
  fine(last(await stack.person().press(quick())), 'the next one is fine');
}));

test('an orderly end: what is nearly done is finished, the rest goes back without losing an attempt', () => at({ env: { JUDGE_SLOTS: '1' } }, async (stack) => {
  const a = stack.person(), b = stack.person(), short = await a.post(quick(code.straw(900))), next = await b.post(quick()), both = later(Promise.all([a.watch(short.id), b.watch(next.id)]));
  await working(stack);
  await quit(stack.judge);
  assert.equal(stack.ask('SELECT status FROM runs WHERE id = ?', short.id)[0].status, 'done');
  assert.equal(stack.ask('SELECT status FROM runs WHERE id = ?', next.id)[0].status, 'queued', 'nothing new is begun');
  await stack.startJudge();
  for (const events of await both) fine(last(events));
  const long = await a.post(submit(code.straw(900))), end = a.watch(long.id);
  await working(stack);
  await quit(stack.judge);
  assert.deepEqual(stack.ask('SELECT status, attempt, turn FROM runs WHERE id = ?', long.id), [{ status: 'queued', attempt: 0, turn: 1 }]);
  await a.call('DELETE', `/runs/${long.id}`);
  assert.equal(last(await end).verdict, 'stopped');
}));

test('a restart that waits: what is at work ends, nobody new begins, and when nobody comes it goes on', () => at({ env: { JUDGE_SLOTS: '1', CARE_FORGOTTEN_MS: '500' } }, async (stack) => {
  const care = path.join(stack.cwd, 'data', 'care'), card = () => JSON.parse(fs.readFileSync(path.join(care, 'process-sid-be-judge.json'), 'utf8'));
  assert.deepEqual([card().pid, card().ending], [stack.judge.pid, false]);
  const [a, b] = [stack.person(), stack.person()], first = later(a.press(submit(code.straw(150))));
  await working(stack);
  const { id } = await b.post(quick()), status = () => stack.ask('SELECT status, startedAt, attempt FROM runs WHERE id = ?', id)[0], until = Date.now() + 20_000;
  // An order that is over, or none at all, changes nothing.
  stack.judge.send('restart');
  fs.writeFileSync(path.join(care, 'restart.json'), JSON.stringify({ job: 'x', mode: 'normal', until: new Date(Date.now() - 1000).toISOString() }));
  stack.judge.send('restart');
  await sleep(300);
  assert.equal(card().ending, false);
  fs.writeFileSync(path.join(care, 'restart.json'), JSON.stringify({ job: 'x', mode: 'normal', until: new Date(until).toISOString() }));
  stack.judge.send('restart');
  await stack.until('it says so', () => card().ending && card().left >= 1);
  const log = () => fs.readFileSync(path.join(care, 'x.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)), states = () => log().filter((l) => l.step === 'item').map((l) => l.state);
  const [{ of, items }] = log();
  assert.deepEqual([of, items.length, items[0].label, items[0].where], ['sid-be-judge', 1, 'A program of a visitor', 'judge']);
  fine(last(await first));
  await stack.until('nothing is at work', () => card().left === 0);
  await stack.until('the log says so', () => states().length === 2);
  assert.deepEqual(states(), ['finishing', 'finished']);
  await sleep(1500);
  assert.deepEqual(status(), { status: 'queued', startedAt: null, attempt: 0 }, 'the next one keeps its place');
  assert.ok(Date.now() < until, 'this computer was too slow for the test');
  fine(last(await b.watch(id)), 'nobody came, so it goes on');
  assert.equal(card().ending, false);
  // One that takes longer than there is time for goes back into the line, and the log says that too.
  const long = await a.post(submit(code.straw(900))), end = later(a.watch(long.id));
  await stack.until('it runs', () => stack.ask('SELECT startedAt FROM runs WHERE id = ?', long.id)[0].startedAt);
  fs.writeFileSync(path.join(care, 'restart.json'), JSON.stringify({ job: 'x', mode: 'normal', until: new Date(Date.now() + 20_000).toISOString() }));
  stack.judge.send('restart');
  await stack.until('it says so', () => states().length === 3);
  await quit(stack.judge);
  assert.deepEqual(states().slice(2), ['finishing', 'gave-back']);
  assert.equal(stack.ask('SELECT status FROM runs WHERE id = ?', long.id)[0].status, 'queued');
  assert.ok(!fs.readFileSync(path.join(care, 'x.jsonl'), 'utf8').includes(long.id), 'nothing in it leads to a program');
  await a.call('DELETE', `/runs/${long.id}`);
  await end;
}));

test('the broker goes away and comes back', () => at({}, async (stack) => {
  const port = stack.broker.port, { startBroker } = await import('../swarm/broker.mjs');
  await stack.broker.close();
  const from = Date.now();
  fine(last(await stack.person().press(quick())), 'without it the short way is enough');
  assert.ok(Date.now() - from < 8000);
  stack.broker = await startBroker(port);
  await stack.until('the judge listens again', () => stack.broker.consumers('code_runs') === 1, 40_000);
  fine(last(await stack.person().press(quick())));
  await stack.until('settled', () => stack.broker.open('code_runs') === 0);
}));

test('the API restarts while somebody waits: the page comes back and hears everything', () => at({}, async (stack) => {
  const me = stack.person(), { id } = await me.post(submit(code.straw(200)));
  const first = await me.watch(id, { stopAt: (e) => e.type === 'test' });
  await quit(stack.api);
  await stack.startApi();
  const rest = await me.watch(id, { after: first.at(-1).seq }), all = [...first, ...rest].filter((e) => e.type === 'test').map((e) => e.n);
  fine(last(rest));
  assert.deepEqual(all, [...Array(last(rest).total).keys()], 'no test is missing and none comes twice');
}));

test('the file is out of reach while one program ends and the next one is prepared: afterwards everybody gets their result', () => at({ env: { JUDGE_SLOTS: '1' } }, async (stack) => {
  const people = [1, 2, 3].map(() => stack.person()), ids = [];
  for (const p of people) ids.push((await p.post(quick(code.straw(1500)))).id);
  const heard = people.map((p, i) => later(p.watch(ids[i])));
  await working(stack, 2);
  const file = new Database(path.join(stack.cwd, 'data', 'judge', 'judge.db')), held = Date.now();
  file.exec('BEGIN IMMEDIATE');
  const no = await stack.person().call('POST', '/runs', quick());
  assert.deepEqual([no.http, no.code, no.retryAfterMs > 0], [503, 'NOT_READY', true], 'the page goes on without us');
  // Every try to write waits for three seconds. Long enough for all of them: the end of the first, giving it back, and the
  // beginning of the second, each behind the beat of the judge.
  await sleep(25_000);
  if (process.env.JUDGE_TEST_TELL) console.log(Date.now() - held, stack.judge.log.slice(-2500));
  file.exec('ROLLBACK');
  file.close();
  await stack.until('all are over', () => ids.every((id) => stack.ask('SELECT status FROM runs WHERE id = ?', id)[0].status === 'done'), 40_000);
  for (const [i, events] of heard.entries()) fine(last(await events), `number ${i + 1}`);
  assert.ok(!/nobody waited/.test(stack.judge.log), stack.judge.log.slice(-2500));
}));

test('somebody presses and deletes again and again, and the rooms are slow to go: nobody else loses their turn', () => at({ env: { JUDGE_SLOTS: '1' } }, async (stack) => {
  stack.trouble({ door: 3, lag: 500 });
  const ready = [], others = [];
  let asking = true;
  const asked = (async () => { const me = stack.person(); while (asking) { ready.push((await me.call('GET', '/languages')).data.ready); await sleep(100); } })();
  for (let i = 0; i < 8; i++) {
    const me = stack.person({ ip: '203.0.113.40' }), three = await Promise.all([1, 2, 3].map(() => me.post(quick(code.straw(4000)))));
    others.push(later(stack.person().press(quick())));
    await sleep(150);
    await Promise.all(three.map(({ id }) => me.call('DELETE', `/runs/${id}`)));
  }
  for (const events of await Promise.all(others)) fine(last(events));
  asking = false;
  await asked;
  assert.ok(/NO_ROOM/.test(stack.judge.log), 'some did stand before a full door');
  assert.ok(ready.every(Boolean), 'the judge is there all the time');
  assert.equal(stack.ask('SELECT MAX(attempt) AS n FROM runs')[0].n, 1, 'and it costs nobody an attempt');
}));

test('too many rooms at the same moment: the press waits for its turn, and nobody hears that there is no room', () => at({}, async (stack) => {
  stack.trouble({ open: 'TOO_MANY', after: 700 });
  const me = stack.person(), { id } = await me.post(quick()), events = later(me.watch(id));
  await stack.until('it was sent away twice', () => (stack.judge.log.match(/TOO_MANY/g) ?? []).length >= 2);
  assert.equal((await me.call('GET', '/languages')).data.ready, true);
  stack.trouble({});
  fine(last(await events));
  assert.equal(stack.ask('SELECT attempt FROM runs')[0].attempt, 1);
  assert.ok(!/no room, nothing runs/.test(stack.judge.log));
}));

test('the room breaks while the file is out of reach: it is looked at again all the same, and the line goes on', () => at({ env: { JUDGE_AGAIN_MS: '1000' } }, async (stack) => {
  const file = new Database(path.join(stack.cwd, 'data', 'judge', 'judge.db')), ready = async () => (await stack.person().call('GET', '/languages')).data.ready;
  file.exec('BEGIN IMMEDIATE');
  stack.trouble({ state: true });
  await stack.until('it has noticed', () => /no room, nothing runs/.test(stack.judge.log));
  await sleep(4000);                                   // what it wanted to write then has been given up
  file.exec('ROLLBACK');
  file.close();
  await stack.until('it says so', async () => !await ready());
  stack.trouble({});
  await stack.until('it is there again', ready, 15_000);
  fine(last(await stack.person().press(quick())));
}));

test('the disk is full: it tries to write only now and then, nobody new begins, and with room again everything goes on', () => at({ env: { JUDGE_BEAT_MS: '2000', JUDGE_FULL_MS: '6000' } }, async (stack) => {
  const me = stack.person(), tries = () => (stack.judge.log.match(/^\[full\]$/gm) ?? []).length;
  fine(last(await me.press(quick())));
  stack.judge.send({ full: true });
  await stack.until('it has noticed', () => tries() > 0);
  const { id } = await me.post(quick(code.straw(1))), heard = later(me.watch(id));
  await sleep(4500);
  assert.equal(tries(), 1, `it says that it is there every 2 s, and looks for work every second:\n${stack.judge.log.slice(-1500)}`);
  assert.equal(stack.judge.log.match(/SQLITE_FULL/g).length, 1, 'one line in the log');
  assert.equal(stack.ask('SELECT status FROM runs WHERE id = ?', id)[0].status, 'queued');
  stack.judge.send({ full: false });
  fine(last(await heard));
  // One that is at work when it happens: nobody could write down how it ended, so it is run once more.
  const two = await me.post(quick(code.straw(1500))), twice = later(me.watch(two.id));
  await working(stack);
  stack.judge.send({ full: true });
  await stack.until('its end went nowhere', () => /could not be ended/.test(stack.judge.log));
  stack.judge.send({ full: false });
  fine(last(await twice));
  assert.equal(stack.ask('SELECT attempt FROM runs WHERE id = ?', two.id)[0].attempt, 2);
}));

test('no judge, no room: the page is told so at once, and nothing runs without the walls', () => at({ judge: false }, async (stack) => {
  const me = stack.person(), none = await me.call('POST', '/runs', quick());
  assert.deepEqual([none.http, none.code, none.data], [503, 'NOT_READY', null]);
  assert.equal((await me.call('GET', '/languages')).data.ready, false);
  stack.trouble({ state: true });
  stack.startJudge().catch(() => {});                  // it never gets as far as that
  await stack.until('it says so, and why', () => /no room, nothing runs: all a test says so/.test(stack.judge?.log));
  await sleep(1000);
  assert.equal((await me.call('POST', '/runs', quick())).code, 'NOT_READY');
  assert.deepEqual((await me.call('GET', '/languages')).data.languages.filter((l) => l.ready), []);
}));

test('a stop that comes while the judge is away ends the run that was at work', () => at({ env: { JUDGE_SLOTS: '1' } }, async (stack) => {
  const me = stack.person(), { id } = await me.post(submit(code.straw(5000))), watched = me.watch(id);
  await working(stack);
  await kill(stack.judge);
  await me.call('DELETE', `/runs/${id}`);
  await stack.startJudge();
  await stack.until('it is over', () => stack.ask('SELECT status FROM runs WHERE id = ?', id)[0].status === 'done', 8000);
  assert.equal(last(await watched).verdict, 'stopped');
  fine(last(await me.press(quick())), 'the next one is fine');
}));

test('somebody deletes what they have here while it runs', () => at({}, async (stack) => {
  const me = stack.person(), { id } = await me.post(submit(code.straw(2500)));
  let heard = false;
  const watched = me.watch(id, { stopAt: () => { heard = true; return false; } });
  await stack.until('it listens', () => heard);
  await stack.until('it has the place', () => stack.ask('SELECT startedAt FROM runs WHERE id = ?', id)[0].startedAt);
  await sleep(1500);
  const [{ owner, ip }] = stack.ask('SELECT owner, ip FROM runs WHERE id = ?', id);
  stack.api.send({ forget: id });
  const events = await watched;
  assert.ok(events.ended && !last(events));
  await stack.until('nothing is left', () => !stack.ask("SELECT id FROM runs WHERE owner <> ''").length && !stack.ask('SELECT id FROM orders').length && !stack.ask('SELECT id FROM results').length);
  // Only the time it had the place, for the line, and that time is counted although it never came to its end.
  const [left, ...more] = stack.ask('SELECT * FROM runs');
  assert.deepEqual([more.length, left.ip, left.lang, left.version, left.kind, left.slug, left.same, left.made, left.saved, left.status], [0, ip, '', '', '', null, '', null, null, 'done']);
  assert.ok(left.finishedAt - left.startedAt >= 1500);
  for (const name of [owner, ip, 'all']) assert.ok(stack.seconds(name) >= 2, `${stack.seconds(name)} s`);
  assert.equal((await me.call('GET', `/runs/${id}/events`)).http, 404);
  fine(last(await me.press(quick())), 'and the next press runs');
}));
