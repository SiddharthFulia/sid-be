// Who is next, and the file that says what is true. Only arithmetic and SQLite, no process.
import '../ownFolder.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test, { after } from 'node:test';
import { Worker } from 'node:worker_threads';

process.env.NODE_ENV = 'test';
const { ADDRESS_ROUND, AGED_MS, DATA_DIR, HAD, KEEP, LIMITS, PRESS, QUICK } = await import('../../services/judge/config.js');
const { careful, order, waits } = await import('../../services/judge/order.js');
const { forgetRun } = await import('../../services/judge/account.js');
const { Built } = await import('../../services/judge/built.js');
const { countBytes, takeCall } = await import('../../services/judge/limits.js');
const { inTurn } = await import('../../services/judge/turns.js');
const store = await import('../../services/judge/store.js');
const { ending, passedOn, seqOf } = await import('../../services/judge/events.js');
const { atWork } = await import('../../services/judge/atWork.js');
after(() => store.closeTables());

const T = 1_000_000;
const row = (id, owner, queuedAt = T, ip = owner) => ({ id, owner, ip, queuedAt });
const ids = (list) => list.map((r) => r.id).join(' ');

test('one press of everybody, then the second one of everybody', () => {
  const rows = [row('a1', 'a', T), row('a2', 'a', T + 1), row('a3', 'a', T + 2), row('b1', 'b', T + 3), row('b2', 'b', T + 4), row('c1', 'c', T + 5)];
  assert.equal(ids(order(rows, { now: T + 10 })), 'a1 b1 c1 a2 b2 a3');
  assert.equal(ids(order([...rows].reverse(), { now: T + 10 })), 'a1 b1 c1 a2 b2 a3', 'however they come out of the file');
});
test('what is at work counts, and whoever just had a turn stands behind those who wait', () => {
  const rows = [row('a1', 'a', T), row('b1', 'b', T + 1)];
  assert.equal(ids(order(rows, { running: [{ owner: 'a', ip: 'a' }], now: T + 10 })), 'b1 a1');
  assert.equal(ids(order([row('a1', 'a', T + 5), row('b1', 'b', T + 6)], { served: new Map([['a', T + 8]]), now: T + 10 })), 'b1 a1');
});
test('a hundred made-up browsers at one address are not a hundred people', () => {
  // Nine others from nine addresses: eight of the many have their turn with them, and the rest comes behind.
  const few = Array.from({ length: 9 }, (_, i) => row(`f${i}`, `f${i}`, T + 500 + i));
  const many = Array.from({ length: 100 }, (_, i) => row(`m${String(i).padStart(3, '0')}`, `m${i}`, T, 'one address')), list = order([...many, ...few], { now: T + 1000 });
  assert.ok(list.findIndex((r) => r.id === 'f8') <= 9 + ADDRESS_ROUND);
  assert.equal(list.slice(0, 17).filter((r) => r.ip === 'one address').length, ADDRESS_ROUND);
});
test('one address never has two turns in a row while somebody else waits', () => {
  const rows = [row('a2', 'a2', T, 'one'), row('a3', 'a3', T, 'one'), row('z', 'z', T + 900, 'other'), row('y', 'y', T + 901, 'third')], now = T + 1000;
  assert.equal(ids(order(rows, { running: [{ owner: 'a1', ip: 'one' }], now })), 'z a2 y a3');
  assert.equal(ids(order(rows, { last: 'one', now })), 'z a2 y a3', 'also when the one before is over already');
  assert.equal(ids(order(rows, { last: 'other', now })), 'a2 z a3 y');
  assert.equal(ids(order([row('a2', 'a2', T, 'one')], { running: [{ owner: 'a1', ip: 'one' }], now: T + 1000 })), 'a2', 'alone it may have both');
});
test('what counts is how long an address had the place, not how often', () => {
  const rows = [row('b1', 'b1', T, 'busy'), row('b2', 'b2', T, 'busy'), row('y', 'y', T + 900), row('z1', 'z1', T + 901, 'z'), row('z2', 'z2', T + 902, 'z')], now = T + 1000;
  assert.equal(ids(order(rows, { spent: new Map([['busy', HAD.round]]), now })), 'y z1 z2 b1 b2', 'nobody lets it in between');
  assert.equal(ids(order(rows, { spent: new Map([['busy', HAD.round - 1]]), now })), 'b1 y b2 z1 z2');
  assert.equal(ids(order(rows, { spent: new Map([['busy', 5 * HAD.round]]), last: 'z', now: T + AGED_MS * 9 })), 'y z1 z2 b1 b2', 'waiting does not make it good');
  assert.equal(ids(order(rows.slice(0, 2), { spent: new Map([['busy', 5 * HAD.round]]), last: 'busy', now })), 'b1 b2', 'alone it has the place');
});
/**
 * Hours of one place. At so many addresses somebody has the slowest programs there are, always as many as they may have in the
 * line, and never stops. Every 97 seconds somebody else comes with one quick press. → how long those waited who came after
 * `from` hours, in ms, sorted.
 */
function hoursOf(slow, { hours = 6, addresses = 1, from: first = 0 } = {}) {
  const waiting = [], served = new Map(), had = [], waited = [];
  let now = 0, n = 0, running = null, next = 41_000;
  const press = (owner, guess, queuedAt) => waiting.push({ id: `r${n++}`, owner, ip: owner, guess, queuedAt });
  const again = () => { for (let i = 0; i < addresses; i++) while (waiting.filter((r) => r.owner === `slow${i}`).length + (running?.owner === `slow${i}`) < LIMITS.atOnce.guest) press(`slow${i}`, slow, now); };
  for (again(); now < hours * 3_600_000; again()) {
    const spent = new Map(), from = now - HAD.ms;
    for (const t of had) if (t.to > from) spent.set(t.ip, (spent.get(t.ip) ?? 0) + t.to - Math.max(t.from, from));
    [running] = order(waiting, { served, spent, last: had.at(-1)?.ip, now });
    waiting.splice(waiting.indexOf(running), 1);
    served.set(running.owner, now);
    if (running.owner.startsWith('other') && running.queuedAt >= first * 3_600_000) waited.push(now - running.queuedAt);
    again();
    const to = now + running.guess;
    for (; next <= to; next += 97_000) press(`other${n}`, 1000, next);
    had.push({ ip: running.ip, from: now, to });
    now = to;
    running = null;
  }
  return waited.sort((a, b) => a - b);
}
test('nobody has a limit for the day, and somebody with slow programs without end never keeps others waiting for more than the one at work', () => {
  const slowest = PRESS.wholeMs + 12_000;
  // Twenty who begin at the same moment are as new as everybody else, each with a first press. An hour later the line knows them.
  for (const [slow, addresses, from] of [[slowest, 1], [20_000, 1], [slowest, 5], [slowest, 20, 1]]) {
    const waited = hoursOf(slow, { addresses, from });
    assert.ok(waited.length > 180 && waited.at(-1) <= slow + 1000, `${addresses} with ${slow}: ${waited.length} people, at most ${waited.at(-1)} ms`);
  }
});
test('nobody is overtaken for ever', () => {
  const now = T + AGED_MS * 3 + 5, rows = [row('old1', 'a', T), row('old2', 'a', T + 1), row('old3', 'a', T + 2), ...Array.from({ length: 50 }, (_, i) => row(`n${i}`, `n${i}`, now - 10))];
  assert.equal(ids(order(rows, { now }).slice(0, 5)), 'old1 n0 old2 n1 old3', 'every second turn is theirs');
});
test('a quick one goes before a slow one that came a little earlier, and not before one that came much earlier', () => {
  const slow = { ...row('slow', 'a', T), guess: 4400 }, quick = (at) => ({ ...row('quick', 'b', at), guess: 400 }), now = T + 50_000;
  assert.equal(ids(order([slow, quick(T + 4000 * QUICK - 1)], { now })), 'quick slow');
  assert.equal(ids(order([slow, quick(T + 4000 * QUICK + 1)], { now })), 'slow quick');
  assert.equal(ids(order([slow, quick(T), { ...row('quick2', 'b', T), guess: 400 }], { now })), 'quick slow quick2', 'one press of everybody comes first');
});
test('waiting times add up', () => {
  const list = [1000, 2000, 500].map((guess, i) => ({ id: `r${i}`, guess }));
  assert.deepEqual([...waits(list, { slots: 1, now: T }).values()], [0, 1000, 3000]);
  assert.deepEqual([...waits(list, { slots: 2, now: T }).values()], [0, 0, 1000]);
  assert.deepEqual([...waits(list, { running: [{ guess: 4000, startedAt: T - 1000 }], slots: 1, now: T }).values()], [3000, 4000, 6000]);
  assert.deepEqual([...waits(list, { running: [{ guess: 4000, startedAt: T - 1000 }, { guess: 500, startedAt: T - 10 }], slots: 1, now: T }).values()], [3500, 4500, 6500], 'one that is prepared comes before them');
  assert.ok([...waits(list, { running: [{ guess: 1000, startedAt: T - 9000 }], slots: 1, now: T }).values()][0] >= 100, 'longer than it was guessed: soon, not now');
});

test('the first figure already has what usually comes and goes before a slow one', () => {
  const list = [{ id: 'quick', guess: 500, queuedAt: T }, ...Array.from({ length: 30 }, (_, i) => ({ id: `q${i}`, guess: 1000, queuedAt: T })), { id: 'slow', guess: 4000, queuedAt: T }], plain = waits(list, { now: T }), told = careful(list, plain, T);
  assert.equal(told.get('quick'), 0);
  assert.ok(told.get('q29') >= plain.get('q29') && told.get('q29') < plain.get('q29') * 1.1, 'a quick one is hardly overtaken');
  assert.ok(told.get('slow') > plain.get('slow') * 1.3, `${told.get('slow')} of ${plain.get('slow')}`);
  assert.equal(careful(list, plain, T + 120_000).get('slow'), plain.get('slow'), 'nobody came lately');
  assert.deepEqual([...careful([list.at(-1)], new Map([['slow', 0]]), T).values()], [0]);
});

test('no more than so many requests of one address in a minute, and the next one begins anew', () => {
  const now = Date.now(), refused = { code: 'RATE_MINUTE', status: 429 };
  for (let i = 0; i < LIMITS.ipCalls; i++) takeCall('many', {}, now);
  assert.throws(() => takeCall('many', {}, now + 59_000), { ...refused, more: { retryAfterMs: 1000 } });
  takeCall('somebody else', {}, now);
  takeCall('many', {}, now + 60_000);
  for (let i = 0; i < LIMITS.ipTold; i++) takeCall('streams', { told: true }, now);
  assert.throws(() => takeCall('streams', { told: true }, now), refused);
  takeCall('streams', {}, now);
  takeCall('large', { press: true, bytes: LIMITS.ipBytes - 10 }, now);
  assert.throws(() => takeCall('large', { press: true, bytes: 11 }, now), refused);
  countBytes('large', 11, now);
  assert.throws(() => takeCall('large', { told: true }, now), refused, 'what was sent counts too');
  takeCall('large', {}, now);
});

test('between two presses everybody else has their turn', async () => {
  const said = [], say = (what) => () => said.push(what);
  for (const n of [1, 2, 3]) inTurn(say(`press ${n}`), { press: true });
  inTurn(say('read 1'));
  setImmediate(() => { said.push('the rest of the site'); inTurn(say('read 2')); });
  for (let i = 0; i < 1000 && said.length < 6; i++) await new Promise((ok) => setTimeout(ok, 5));
  assert.deepEqual(said, ['read 1', 'the rest of the site', 'read 2', 'press 1', 'press 2', 'press 3']);
});

test('what a compiler made is for the visitor it was made for, for a while, and never too much of it', () => {
  const gone = new Set(), built = new Built({ alive: (id) => !gone.has(id), most: 100, ms: 1000 }), key = (all) => JSON.stringify(all), files = { 'main.cpp': 'text' };
  const of = (owner, id = owner, more = {}) => built.of({ id, owner, lang: 'cpp', version: 'v', ...more }, key), bytes = Buffer.alloc(40);
  of('a').keep(files, bytes, 0);
  assert.equal(of('a', 'later').get(files, 999), bytes);
  assert.equal(of('b').get(files, 1), null, 'somebody else with the same text');
  assert.equal(of('a').get({ 'main.cpp': 'other' }, 1), null);
  assert.equal(of('a', 'a', { version: 'w' }).get(files, 1), null);
  assert.equal(of('a').get(files, 1000), null, 'counted from when it was made, however often it was used');
  assert.equal(built.size, 0);
  of('a').keep(files, bytes, 0); of('b').keep(files, bytes, 0); of('c').keep(files, bytes, 0);
  assert.deepEqual([of('a').get(files, 1), built.size], [null, 80], 'the oldest goes');
  gone.add('b');
  built.tidy('a', 1);
  assert.equal(built.size, 80, 'only what one run made');
  built.tidy('b', 1);
  assert.deepEqual([of('b').get(files, 1), of('c').get(files, 1), built.size], [null, bytes, 40]);
  of('c').drop(files);
  of('d').keep(files, Buffer.alloc(101), 1);
  of('d').keep(files, null, 1);
  assert.equal(built.size, 0);
  assert.deepEqual([built.of({ id: 'x', owner: '', lang: 'cpp', version: 'v' }, key), built.of({ id: 'x', owner: 'a' }, undefined)], [null, null], 'nobody, or a room that cannot');
});

const add = (more = {}) => { const id = store.newId(); store.add({ id, owner: 'k:a', ip: 'x', kind: 'run', lang: 'js', version: '24', slug: 's', same: `h${id}`, guess: 100, queuedAt: Date.now(), ...more }, { code: 'x' }, more.result); return id; };
test('only one can begin a run, and only who has it can end it', () => {
  const id = add();
  assert.equal(store.claim(id, 'one'), true);
  assert.equal(store.claim(id, 'two'), false);
  assert.equal(store.end(id, 'two', {}), false);
  assert.equal(store.end(id, 'one', { result: { verdict: 'accepted' } }), true);
  assert.equal(store.end(id, 'one', {}), false, 'once');
  const { status, attempt, turn } = store.runOf(id);
  assert.deepEqual([status, attempt, turn, store.briefly(id).verdict], ['done', 1, 1, 'accepted']);
});
test('what was cut off comes again with its old place; what we ended ourselves does not count as an attempt', () => {
  const id = add({ queuedAt: 5 });
  store.claim(id, 'old');
  assert.equal(store.takeBack('new'), 1);
  assert.deepEqual([store.runOf(id).status, store.runOf(id).attempt, store.runOf(id).queuedAt], ['queued', 1, 5]);
  store.claim(id, 'new');
  assert.equal(store.giveBack(id, 'new', { free: true }), true);
  const { attempt, turn } = store.runOf(id);
  assert.deepEqual([attempt, turn], [1, 1], 'one that was only prepared never began');
  store.claim(id, 'new');
  store.begin(id, 'new');
  store.giveBack(id, 'new', { free: true });
  assert.deepEqual([store.runOf(id).attempt, store.runOf(id).turn, store.runOf(id).startedAt], [1, 2, null], 'the turn goes up every time, so no event has the number of another');
  store.endWaiting(id, 'failed', 'LEFT');
});
test('the line knows how long each address had the place in the last hour', () => {
  const now = Date.now(), had = (ip, from, to) => { const id = add({ ip }); store.claim(id, 'j'); store.begin(id, 'j', from); if (to) store.end(id, 'j', {}, to); return id; }, ids = [add({ ip: 'waits' })];
  had('a', now - 50_000, now - 20_000);
  had('a', now - 20_000, now - 15_000);
  had('b', now - HAD.ms - 30_000, now - HAD.ms + 1000);
  had('c', now - HAD.ms - 30_000, now - HAD.ms - 1000);
  ids.push(had('d', now - 4000), add({ ip: 'e' }));
  store.claim(ids.at(-1), 'j');
  const { spent, running, last } = store.line(now);
  assert.deepEqual([...spent].sort(), [['a', 35_000], ['b', 1000], ['d', 4000]]);
  assert.deepEqual([running.length, last, atWork().running.length, store.counts()], [2, 'd', 1, { waiting: 2, running: 1 }], 'one that is only prepared still waits');
  store.takeBack('nobody');
  for (const id of ids) store.endWaiting(id, 'failed', 'LEFT');
});
test('what everybody had is added up when one more press is over and otherwise once a second', () => {
  const now = Date.now(), ids = [add({ ip: 'waits' })], had = (from, to) => { const id = add({ ip: 'again' }); store.claim(id, 'j'); store.begin(id, 'j', from); store.end(id, 'j', {}, to); };
  const asked = (at) => { const before = added; store.line(at); return added - before; }, { q } = store.tables(), all = q.had;
  let added = 0;
  q.had = { all: (...args) => { added += 1; return all.all(...args); } };
  try {
    had(now - 900, now - 400);
    assert.deepEqual([asked(now), asked(now), asked(now + HAD.freshMs - 1)], [1, 0, 0]);
    had(now - 400, now - 100);
    assert.deepEqual([asked(now), store.line(now).spent.get('again')], [1, 800], 'the one that is just over counts at once');
    assert.deepEqual([asked(now + HAD.freshMs), asked(now + HAD.freshMs)], [1, 0]);
    const at = add({ ip: 'again' }); store.claim(at, 'j'); store.begin(at, 'j', now);
    assert.deepEqual([store.line(now + 1500).spent.get('again'), store.line(now + 1700).spent.get('again')], [2300, 2500], 'one at work counts as long as it has the place, and only once');
    store.end(at, 'j', {}, now + 1800);
  } finally { q.had = all; }
  for (const id of ids) store.endWaiting(id, 'failed', 'LEFT');
});
test('the line is looked at in one moment, although the judge takes a press out of it meanwhile', () => {
  const ids = Array.from({ length: 30 }, () => add()), judge = new Worker(`
    const { workerData: { file, url, ids } } = require('node:worker_threads'), db = new (require(file))(url);
    const claim = db.prepare("UPDATE runs SET status = 'running', startedAt = 1, judge = 'j' WHERE id = ?"), back = db.prepare("UPDATE runs SET status = 'queued', startedAt = NULL WHERE id = ?");
    require('node:worker_threads').parentPort.postMessage('here');
    for (;;) for (const id of ids) { claim.run(id); back.run(id); }`, { eval: true, workerData: { file: createRequire(import.meta.url).resolve('better-sqlite3'), url: path.join(DATA_DIR, 'judge.db'), ids } });
  return new Promise((done, fail) => {
    judge.once('error', fail);
    judge.once('message', () => setTimeout(() => {
      let twice = 0;
      for (const end = Date.now() + 1500; Date.now() < end;) { const { waiting, running } = store.line(), at = new Set(running.map((r) => r.id)); twice += waiting.filter((r) => at.has(r.id)).length; }
      judge.terminate().then(() => { assert.equal(twice, 0); for (const id of ids) store.endWaiting(id, 'failed', 'LEFT'); done(); }).catch(fail);
    }, 20));
  });
});
test('the owner sees how many programs run and wait, and nothing of whose they are', () => {
  const [a, b] = [add({ owner: 'k:secret' }), add()];
  store.claim(a, 'j');
  store.begin(a, 'j', Date.now() - 50);
  const { running, waiting } = atWork();
  assert.equal(waiting, 1);
  assert.deepEqual(Object.keys(running[0]), ['ref', 'at', 'progress']);
  assert.ok(running[0].ref === a && running[0].progress > 0 && running[0].progress <= 0.95);
  store.end(a, 'j', {});
  store.endWaiting(b, 'failed', 'LEFT');
  assert.deepEqual(atWork(), { running: [], waiting: 0 });
});
test('the same question has an answer for a while, unless its time was the trouble', () => {
  const a = add({ same: 'same' }), now = Date.now();
  store.claim(a, 'j');
  store.end(a, 'j', { result: { verdict: 'time' } });
  assert.equal(store.sameRun('same'), null);
  const b = add({ same: 'same' });
  store.claim(b, 'j');
  store.end(b, 'j', { result: { verdict: 'accepted' }, again: true });
  assert.equal(store.sameRun('same'), b);
  // It stands in the file once, for all who have it, and as long as one of them is there.
  const c = add({ same: 'same', owner: 'k:c', status: 'done', made: b, finishedAt: now });
  const text = (id) => { const t = store.textOf(id); return t && [JSON.parse(t.text).verdict, t.same]; };
  assert.deepEqual([text(b), text(c)], [['accepted', false], ['accepted', true]]);
  store.dropAll(store.runOf(b).owner);
  assert.deepEqual(text(c), ['accepted', true]);
  store.dropAll('k:c');
  assert.equal(store.tables().db.prepare('SELECT COUNT(*) AS n FROM results').get().n, 0);
  assert.equal(store.sameRun('same', now + KEEP.sameMs + 1000), null);
});
test('the file never holds more than it may, and gets smaller again', () => {
  const size = () => fs.statSync(path.join(DATA_DIR, 'judge.db')).size, MB = 2 ** 20, large = 'x'.repeat(80 * 1024), ids = [];
  for (let i = 0; i < 100; i++) { const id = add({ same: `large${i}` }); store.claim(id, 'j'); store.end(id, 'j', { result: { verdict: 'wrong', large } }); store.setTold(id); ids.push(id); }
  const tidy = (...how) => { let steps = 1; while (store.tidy(...how)) steps += 1; return steps; };
  assert.ok(store.size() > 7 * MB && tidy(Date.now(), 2 * MB) > 3, 'in small steps');
  assert.ok(store.size() <= 2 * MB);
  assert.deepEqual([store.runOf(ids[0]), store.briefly(ids.at(-1))?.verdict], [null, 'wrong'], 'the oldest go first');
  store.tables().db.pragma('wal_checkpoint(TRUNCATE)');
  assert.ok(size() < 6.5 * MB, `${size()}`);
  tidy(Date.now() + KEEP.doneMs + 1000);
  assert.equal(store.runOf(ids.at(-1)), null);
  store.tables().db.pragma('wal_checkpoint(TRUNCATE)');
  assert.ok(size() < 4.5 * MB, `${size()}`);
});
test('the program goes as soon as nobody needs it, and everything after an hour', () => {
  const id = add();
  store.claim(id, 'j');
  store.end(id, 'j', { result: { verdict: 'accepted' } });
  assert.ok(store.orderOf(id));
  store.setTold(id, 'name');
  assert.equal(store.orderOf(id), null);
  assert.equal(store.runOf(id).saved, 'name');
  while (store.tidy(Date.now() + KEEP.doneMs + 1000));
  assert.deepEqual([store.runOf(id), store.textOf(id)], [null, null]);
});
test('somebody who goes takes everything along, and only the time it took stays', () => {
  const now = Date.now(), ip = 'gone', mine = ['over', 'works', 'waits'].map((same) => add({ owner: 'k:gone', ip, same })), [over, works, waits] = mine, other = add({ owner: 'k:b' });
  for (const [id, at] of [[over, now - 9000], [works, now - 4000]]) { store.claim(id, 'j'); store.begin(id, 'j', at); }
  store.end(over, 'j', { result: { verdict: 'accepted', tests: [] }, again: true }, now - 6000);
  const spent = () => store.line(now).spent.get(ip);
  assert.deepEqual([store.sameRun('over', now), spent()], [over, 7000]);
  assert.deepEqual(store.dropAll('k:gone', { now }).sort((a, b) => mine.indexOf(a) - mine.indexOf(b)), mine);
  for (const id of mine) assert.deepEqual([store.runOf(id), store.orderOf(id), store.textOf(id), store.briefly(id), store.claim(id, 'j'), store.end(id, 'j', {})], [null, null, null, null, false, false]);
  assert.deepEqual([store.sameRun('over', now), store.countAt(ip), store.untold().filter((r) => r.ip === ip), spent()], [null, 0, [], 7000], 'the address had its turn all the same');
  assert.deepEqual([store.dropAll('k:gone'), store.dropAll('')], [[], []]);
  assert.ok(store.runOf(other));
});
test('one run that is deleted from the history goes here too, and the others of its visitor stay', () => {
  const ids = ['one', 'two'].map((same) => add({ owner: 'k:one', ip: 'one', same }));
  for (const [i, id] of ids.entries()) { store.claim(id, 'j'); store.begin(id, 'j'); store.end(id, 'j', { result: { verdict: 'accepted', tests: [] } }); store.setTold(id, `h${i}`); }
  const there = () => ids.map((id) => store.runOf(id) !== null);
  for (const [owner, name] of [['k:two', 'h0'], ['k:one', 'h7'], ['k:one'], ['k:one', null], ['k:one', '']]) { assert.equal(forgetRun(owner, name), true); assert.deepEqual(there(), [true, true], 'not for somebody else, no other, and nothing at all without a name'); }
  assert.equal(forgetRun('k:one', 'h0'), true);
  assert.deepEqual(there(), [false, true]);
  assert.deepEqual([store.runOf(ids[0]), store.textOf(ids[0]), store.runOf(ids[1]).saved, store.textOf(ids[1]) !== null], [null, null, 'h1', true]);
});
test('the end of a run is told in the bytes the judge has written, and what the API adds stands before them', () => {
  const read = ({ bytes }) => { const [, seq, type, data] = bytes.toString().match(/^id: (\d+)\nevent: (\w+)\ndata: (.*)\n\n$/); return [Number(seq), type, JSON.parse(data)]; };
  const text = Buffer.from(JSON.stringify({ verdict: 'time', tests: [{ name: 'grüße', output: 'a\n\nb' }] }));
  assert.deepEqual(read(ending({ status: 'done', code: null, turn: 2 }, text, true)), [2999, 'done', { type: 'done', same: true, verdict: 'time', tests: [{ name: 'grüße', output: 'a\n\nb' }] }]);
  assert.deepEqual(read(ending({ status: 'failed', code: 'INPUT', turn: 1 }, Buffer.from('{"code":"INPUT","message":"So."}'))), [1999, 'failed', { type: 'failed', code: 'INPUT', message: 'So.' }]);
  assert.match(read(ending({ status: 'failed', code: 'BROKEN', turn: 3 }))[2].message, /not your code/);
  assert.deepEqual([seqOf(2, { type: 'compiling' }), seqOf(2, { type: 'test', n: 1 })], [2001, 2003]);
  assert.deepEqual(read(passedOn({ seq: 2003, is: 'test' }, Buffer.from('{"n":1}'))), [2003, 'test', { n: 1 }]);
});
