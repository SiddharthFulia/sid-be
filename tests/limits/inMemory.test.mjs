// The limits are counted in memory and written down once a second (services/swarm/rateLimit.js). What visitors see stays as
// it was when each request wrote into the table: nobody gets more, a restart forgets nothing, and what was undone isn't counted.
import '../ownFolder.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { ask, start } from '../load/standstill.mjs';

const { db } = await import('../../services/swarm/schema.js');
const { writing } = await import('../../services/database/threads.js');
const { flushRates, giveBack, inMemory, take, usedNow, takeImage } = await import('../../services/swarm/rateLimit.js');
const DAY = 86_400_000, rule = (name, limit, more) => ({ name, limit, ms: DAY, ...more });
const inTable = (name) => db.prepare('SELECT COALESCE(SUM(count), 0) FROM swarm_rate WHERE bucket LIKE ?').pluck().get(`${name}:%`);
after(() => writing.end());

test('counted in memory, written down in one piece, and there again after a restart', async () => {
  inMemory();
  for (let i = 0; i < 3; i++) assert.equal(take([rule('a', 4), rule('b', 100, { cost: 10 })]).ok, true);
  assert.equal(inTable('a'), 0, 'nobody waited for the table');
  assert.deepEqual([usedNow('a', DAY), usedNow('b', DAY)], [3, 30]);
  await flushRates();
  assert.deepEqual([inTable('a'), inTable('b')], [3, 30]);
  await flushRates();
  assert.equal(inTable('a'), 3, 'nothing is written down twice');

  inMemory();                                                                // as a new process begins
  assert.equal(take([rule('a', 4)]).ok, true);
  const no = take([rule('c', 9), rule('a', 4)]);
  assert.deepEqual([no.ok, no.rule.name], [false, 'a']);
  assert.ok(no.retryAfterMs > 0 && no.retryAfterMs <= DAY);
  assert.equal(usedNow('c', DAY), 0, 'who is refused uses up nothing else');
  take([rule('a', 4, { cost: -1 })]);
  assert.equal(take([rule('a', 4)]).ok, true, 'what was given back can be used');
  await flushRates();
  assert.equal(inTable('a'), 4);
});

test('it is written down by itself, a second later', async () => {
  inMemory();
  take([rule('alone', 9)]);
  for (let i = 0; i < 60 && !inTable('alone'); i++) await new Promise((r) => { setTimeout(r, 50); });
  assert.equal(inTable('alone'), 1);
});

test('what is counted in a transaction that is undone is not counted', async () => {
  inMemory();
  const tx = db.transaction((fails) => { take([rule('t', 2)]); if (fails) throw new Error('no'); });
  for (let i = 0; i < 4; i++) assert.throws(() => tx.immediate(true), /no/);
  assert.equal(usedNow('t', DAY), 0);
  tx.immediate(false);
  assert.throws(() => db.transaction(() => { take([rule('t', 9)]); try { tx(true); } catch { /* only the inner one */ } assert.equal(usedNow('t', DAY), 2); throw new Error('no'); }).immediate(), /no/);
  assert.equal(take([rule('t', 2)]).ok, true);
  assert.equal(take([rule('t', 2)]).ok, false);
  await flushRates();
  assert.equal(inTable('t'), 2);
  assert.throws(() => tx.immediate(true), /no/);                             // and nobody asks before it is written down
  await flushRates();
  assert.equal(inTable('t'), 2);
});

test('nobody waits for another process that writes', async () => {
  inMemory();
  const other = new Database(db.name);
  other.exec('BEGIN IMMEDIATE');
  const from = performance.now();
  for (let i = 0; i < 100; i++) take([rule(`w${i}`, 9)]);
  const took = performance.now() - from, written = flushRates();
  await new Promise((r) => { setTimeout(r, 300); });
  assert.equal(inTable('w1'), 0);
  other.exec('COMMIT'); other.close();
  await written;
  assert.equal(inTable('w1'), 1);
  assert.ok(took < 100, `${took} ms`);
});

test('what could not be written is there for the next time', async () => {
  inMemory();
  take([rule('f', 9)]);
  const { run } = writing;
  writing.run = async () => { throw Object.assign(new Error('full'), { code: 'SQLITE_FULL' }); };
  await flushRates();
  writing.run = run;
  take([rule('f', 9)]);
  assert.deepEqual([inTable('f'), usedNow('f', DAY)], [0, 2]);
  await flushRates();
  assert.equal(inTable('f'), 2);
});

test('what the chat counts too stands in the table at once, and its numbers count', () => {
  inMemory();
  assert.equal(takeImage('someone', 2), true);
  assert.equal(inTable('img:ws:someone'), 1);
  db.prepare("UPDATE swarm_rate SET count = count + 1 WHERE bucket LIKE 'img:ws:someone:%'").run();     // the other process
  assert.equal(takeImage('someone', 2), false);
});

test('what is over doesn’t stay in memory', async () => {
  inMemory();
  const old = Date.now() - 3 * DAY;
  take([rule('old', 9)], old); take([rule('new', 9)]);
  await flushRates();
  db.prepare("UPDATE swarm_rate SET count = 7 WHERE bucket LIKE 'old:%' OR bucket LIKE 'new:%'").run();
  assert.deepEqual([usedNow('old', DAY, old), usedNow('new', DAY)], [7, 1]);
});

test('what came to nothing is given back, never more than was counted, and not at all when the transaction is undone', async () => {
  inMemory();
  const rules = [rule('given', 9, { cost: 4 })], now = Date.now();
  take(rules, now); take([rule('given', 9)], now); giveBack(rules, now);
  assert.equal(usedNow('given', DAY, now), 1);
  assert.throws(() => db.transaction(() => { giveBack([rule('given', 9)], now); throw new Error('undone'); })());
  assert.equal(usedNow('given', DAY, now), 1);
  giveBack(rules, now); assert.equal(usedNow('given', DAY, now), 0);
  await flushRates(); assert.equal(inTable('given'), 0);
});

// In memory each program knows only what it has counted itself. So what two of them count stands in the table.
const ONLY_IN_THE_API = {
  'services/limits/perVisitor.js': 'a step of a route', 'services/queues/keys.js': 'a step of a route', 'services/player/limits.js': 'routes of the players',
  'services/editor/limits.js': 'uploads, projects and exports, when they are ordered',
};
test('what other programs count besides the API is shared', () => {
  const ROOT = path.resolve(import.meta.dirname, '../..'), read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
  const entries = [...read('ecosystem.config.cjs').matchAll(/script:\s*'([^']+\.js)'/g)].map((m) => m[1]).filter((f) => f !== 'server.js');
  assert.ok(entries.length >= 3, entries.join());
  const seen = new Set(), open = [...entries];
  while (open.length) {
    const f = open.pop(); if (seen.has(f)) continue;
    seen.add(f);
    for (const [, to] of read(f).matchAll(/(?:from|import|import\()\s*['"](\.[^'"]+\.js)['"]/g)) { const at = path.posix.join(path.posix.dirname(f), to); if (fs.existsSync(path.join(ROOT, at))) open.push(at); }
  }
  const count = [...seen].filter((f) => /import \{[^}]*\btake\b[^}]*\} from '[^']*rateLimit\.js'/.test(read(f))).sort();
  assert.ok(count.includes('services/toolbox/limits.js') && count.includes('services/judge/limits.js'), count.join());
  assert.deepEqual(count.filter((f) => !ONLY_IN_THE_API[f] && !/shared: true/.test(read(f))), [], 'mark what such a program counts as shared, or say in ONLY_IN_THE_API why only the API does');
});

test('the API: an answer without the lock of the database, and an orderly end that writes the last second down', { timeout: 90_000 }, async (t) => {
  const server = await start({ full: 0.005 });
  t.after(() => { if (server.child.exitCode === null) server.child.kill(); server.agent.destroy(); try { fs.rmSync(server.home, { recursive: true, force: true }); } catch { /* Windows holds it for a moment */ } });
  const from = { 'x-real-ip': '10.99.0.1' }, get = () => ask(server, { method: 'GET', path: '/api/toolbox/limits', headers: from });
  const file = path.join(server.home, 'data', 'sid.db');
  assert.equal((await get()).status, 200);
  const other = new Database(file);
  other.exec('BEGIN IMMEDIATE');
  const { status, ms } = await get();
  other.exec('COMMIT');
  assert.equal(status, 200);
  assert.ok(ms < 1000, `${ms} ms`);
  for (let i = 0; i < 3; i++) await get();
  const gone = new Promise((r) => { server.child.once('exit', r); });
  server.child.send({ do: 'end' });
  assert.equal(await gone, 0);
  const rows = other.prepare("SELECT bucket, SUM(count) AS n FROM swarm_rate WHERE bucket LIKE 'toolbox:api:%' GROUP BY substr(bucket, 1, 30)").all();
  other.close();
  assert.equal(rows.reduce((n, r) => n + r.n, 0), 5);
});
