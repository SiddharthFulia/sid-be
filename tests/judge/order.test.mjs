// Who is next, and the file that says what is true. Only arithmetic and SQLite, no process.
import '../ownFolder.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test, { after } from 'node:test';
import { Worker } from 'node:worker_threads';

process.env.NODE_ENV = 'test';
const { ADDRESS_ROUND, AGED_MS, DATA_DIR, KEEP, QUICK } = await import('../../services/judge/config.js');
const { order, waits } = await import('../../services/judge/order.js');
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

const add = (more = {}) => { const id = store.newId(); store.add({ id, owner: 'k:a', ip: 'x', kind: 'run', lang: 'js', version: '24', slug: 's', same: `h${id}`, guess: 100, queuedAt: Date.now(), ...more }, { code: 'x' }, more.result); return id; };
test('only one can begin a run, and only who has it can end it', () => {
  const id = add();
  assert.equal(store.claim(id, 'one'), true);
  assert.equal(store.claim(id, 'two'), false);
  assert.equal(store.end(id, 'two', {}), false);
  assert.equal(store.end(id, 'one', { result: { verdict: 'accepted' }, cpuMs: 12.4 }), true);
  assert.equal(store.end(id, 'one', {}), false, 'once');
  const { status, attempt, turn, cpuMs } = store.runOf(id);
  assert.deepEqual([status, attempt, turn, cpuMs, store.briefly(id).verdict], ['done', 1, 1, 12, 'accepted']);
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
  assert.equal(store.setCounted(id), true);
  assert.equal(store.setCounted(id), false, 'its time is counted once');
  store.setTold(id, 'name');
  assert.equal(store.orderOf(id), null);
  assert.equal(store.runOf(id).saved, 'name');
  while (store.tidy(Date.now() + KEEP.doneMs + 1000));
  assert.deepEqual([store.runOf(id), store.textOf(id)], [null, null]);
});
test('somebody who goes takes everything along', () => {
  const mine = [add({ owner: 'k:gone' }), add({ owner: 'k:gone' })], other = add({ owner: 'k:b' });
  store.claim(mine[0], 'j');
  assert.deepEqual(store.dropAll('k:gone').sort(), [...mine].sort());
  assert.deepEqual([store.runOf(mine[0]), store.orderOf(mine[1]), store.end(mine[0], 'j', {})], [null, null, false]);
  assert.ok(store.runOf(other));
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
