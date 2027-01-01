// Who is next, and the file that says what is true. Only arithmetic and SQLite, no process.
import '../ownFolder.mjs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import test, { after } from 'node:test';
import { Worker } from 'node:worker_threads';

process.env.NODE_ENV = 'test';
const { ADDRESS_ROUND, AGED_MS, DATA_DIR, KEEP } = await import('../../services/judge/config.js');
const { order, waits } = await import('../../services/judge/order.js');
const store = await import('../../services/judge/store.js');
const { numbered, retold } = await import('../../services/judge/events.js');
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
  const many = Array.from({ length: 100 }, (_, i) => row(`m${String(i).padStart(3, '0')}`, `m${i}`, T, 'one address')), list = order([...many, row('z', 'z', T + 500)], { now: T + 1000 });
  assert.equal(list.findIndex((r) => r.id === 'z'), ADDRESS_ROUND);
});
test('nobody is overtaken for ever', () => {
  const now = T + AGED_MS * 3 + 5, rows = [row('old1', 'a', T), row('old2', 'a', T + 1), row('old3', 'a', T + 2), ...Array.from({ length: 50 }, (_, i) => row(`n${i}`, `n${i}`, now - 10))];
  assert.equal(ids(order(rows, { now }).slice(0, 3)), 'old1 old2 old3');
});
test('waiting times add up', () => {
  const list = [1000, 2000, 500].map((guess, i) => ({ id: `r${i}`, guess }));
  assert.deepEqual([...waits(list, { slots: 1, now: T }).values()], [0, 1000, 3000]);
  assert.deepEqual([...waits(list, { slots: 2, now: T }).values()], [0, 0, 1000]);
  assert.deepEqual([...waits(list, { running: [{ guess: 4000, startedAt: T - 1000 }], slots: 1, now: T }).values()], [3000, 4000, 6000]);
  assert.ok([...waits(list, { running: [{ guess: 1000, startedAt: T - 9000 }], slots: 1, now: T }).values()][0] >= 100, 'longer than it was guessed: soon, not now');
});

const add = (more = {}) => { const id = store.newId(); store.add({ id, owner: 'k:a', ip: 'x', kind: 'run', lang: 'js', version: '24', slug: 's', same: `h${id}`, guess: 100, queuedAt: Date.now(), ...more }, { code: 'x' }, more.result); return id; };
test('only one can begin a run, and only who has it can end it', () => {
  const id = add();
  assert.equal(store.claim(id, 'one'), true);
  assert.equal(store.claim(id, 'two'), false);
  assert.equal(store.end(id, 'two', {}), false);
  assert.equal(store.end(id, 'one', { result: { verdict: 'accepted' }, cpuMs: 12.4 }), true);
  assert.equal(store.end(id, 'one', {}), false, 'once');
  const { status, attempt, turn, cpuMs } = store.runOf(id);
  assert.deepEqual([status, attempt, turn, cpuMs, store.resultOf(id).verdict], ['done', 1, 1, 12, 'accepted']);
});
test('what was cut off comes again with its old place; what we ended ourselves does not count as an attempt', () => {
  const id = add({ queuedAt: 5 });
  store.claim(id, 'old');
  assert.equal(store.takeBack('new'), 1);
  assert.deepEqual([store.runOf(id).status, store.runOf(id).attempt, store.runOf(id).queuedAt], ['queued', 1, 5]);
  store.claim(id, 'new');
  assert.equal(store.giveBack(id, 'new', { free: true, cpuMs: 7 }), true);
  const { attempt, turn, cpuMs } = store.runOf(id);
  assert.deepEqual([attempt, turn, cpuMs], [1, 2, 7], 'the turn goes up every time, so no event has the number of another');
  store.endWaiting(id, 'failed', 'LEFT');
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
  store.claim(a, 'j', Date.now() - 50);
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
  assert.equal(store.sameResult('same'), null);
  const b = add({ same: 'same' });
  store.claim(b, 'j');
  store.end(b, 'j', { result: { verdict: 'accepted' }, again: true });
  assert.equal(store.sameResult('same').verdict, 'accepted');
  assert.equal(store.sameResult('same', now + KEEP.sameMs + 1000), null);
});
test('the program goes as soon as nobody needs it, and everything after an hour', () => {
  const id = add();
  store.claim(id, 'j');
  store.end(id, 'j', { result: { verdict: 'accepted' } });
  assert.ok(store.orderOf(id));
  assert.equal(store.setCounted(id), true);
  assert.equal(store.setCounted(id), false, 'its time is counted once');
  store.setTold(id, 'name');
  assert.equal(store.orderOf(id), null);
  assert.equal(store.runOf(id).saved, 'name');
  store.sweep(Date.now() + KEEP.doneMs + 1000);
  assert.deepEqual([store.runOf(id), store.resultOf(id)], [null, null]);
});
test('somebody who goes takes everything along', () => {
  const mine = [add({ owner: 'k:gone' }), add({ owner: 'k:gone' })], other = add({ owner: 'k:b' });
  store.claim(mine[0], 'j');
  assert.deepEqual(store.dropAll('k:gone').sort(), [...mine].sort());
  assert.deepEqual([store.runOf(mine[0]), store.orderOf(mine[1]), store.end(mine[0], 'j', {})], [null, null, false]);
  assert.ok(store.runOf(other));
});
test('a stream can be told again from the result', () => {
  const result = { verdict: 'time', total: 3, tests: [{ name: 'a', status: 'right' }, { name: 'b', status: 'slow' }, { name: 'c', status: 'skipped' }] }, events = retold({ status: 'done', turn: 2 }, result);
  assert.deepEqual(events.map((e) => [e.seq, e.type]), [[2001, 'compiling'], [2002, 'test'], [2003, 'test'], [2999, 'done']]);
  assert.deepEqual([events[0].again, retold({ status: 'done', turn: 1 }, result)[0].again], [true, undefined], 'cut off once: the page forgets what it has');
  assert.equal(numbered(2, { type: 'test', n: 1 }).seq, 2003);
  assert.match(retold({ status: 'failed', code: 'BROKEN', turn: 3 }, null)[0].message, /not your code/);
});
