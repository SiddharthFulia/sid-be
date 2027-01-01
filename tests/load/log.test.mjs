// The write-ahead log of sid.db (services/database/write.js). Whoever begins it anew waits for the disk, and all who want to
// write wait for him. So that is the thread, at a moment when nobody is being answered, and nobody else in any process.
import '../ownFolder.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import express from 'express';

const { db } = await import('../../services/aiVideo/db.js');
const { quiet, writing } = await import('../../services/database/threads.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), FILE = `${db.name}-wal`;
after(() => writing.end());

db.pragma('wal_autocheckpoint = 0');
db.exec('CREATE TABLE lines (x BLOB)');
const add = db.prepare('INSERT INTO lines VALUES (randomblob(?))');
/** So many pages more in the log, in pieces of 1 MB. */
const fill = (pages) => { for (let i = 0; i < pages; i += 250) add.run(1_000_000); };
/** Two random numbers at the start of the log: they change when it begins anew. */
const salt = () => { const fd = fs.openSync(FILE, 'r'), b = Buffer.alloc(8); fs.readSync(fd, b, 0, 8, 16); fs.closeSync(fd); return b.toString('hex'); };
const state = () => { const [{ log, checkpointed }] = db.pragma('wal_checkpoint(NOOP)'); return { log, open: log - Math.max(0, checkpointed) }; };

test('SQLite knows the word NOOP: it says how things stand and does nothing', () => {
  // An older one would take it for an ordinary PASSIVE, and the API would wait for the disk at every look.
  fill(500);
  const before = state();
  assert.ok(before.open > 400); assert.deepEqual(state(), before);
});

test('nobody is being answered: all of it goes into the file, and the thread begins the log anew', async () => {
  fill(500);
  const was = salt();
  assert.equal(await writing.run('log', [{ quiet: true }]), 0);
  const now = salt();
  assert.notEqual(now, was, 'begun already, before anybody else writes');
  add.run(10);
  assert.equal(salt(), now);
  assert.ok(state().log < 10);
});

test('somebody is being answered: it waits, then goes into the file, and nobody has to begin it anew', async () => {
  const was = salt(), ask = (isQuiet) => writing.run('log', [{ quiet: isQuiet }]);
  fill(1000);
  assert.ok(await ask(false) > 900, 'a little can wait');
  assert.ok(state().open > 900);
  fill(10_000);
  assert.equal(await ask(false), 0, 'much goes into the file');
  const { log } = state();
  for (let i = 0; i < 20; i++) add.run(10);
  assert.equal(salt(), was, 'who writes now goes on at the end of it');
  assert.ok(state().log > log);
  fill(10_500);
  assert.equal(await ask(false), 0, 'and a second time');
  add.run(10);
  assert.equal(salt(), was);
  // The first moment of quiet. What was written is there.
  assert.equal(await ask(true), 0);
  assert.notEqual(salt(), was);
  const other = new Database(db.name, { readonly: true });
  assert.equal(other.prepare('SELECT COUNT(*) FROM lines').pluck().get(), db.prepare('SELECT COUNT(*) FROM lines').pluck().get());
  assert.equal(other.pragma('integrity_check', { simple: true }), 'ok');
  other.close();
});

test('the log has an end, also when it is never quiet', async () => {
  const was = salt();
  fill(30_500);
  assert.equal(await writing.run('log', [{ quiet: false }]), 0);
  assert.notEqual(salt(), was);
});

test('cut off: nothing is left in it, and while somebody reads in it nobody waits', async () => {
  fill(500);
  const reader = new Database(db.name, { readonly: true });
  reader.exec('BEGIN'); reader.prepare('SELECT COUNT(*) FROM lines').get();
  const from = performance.now();
  assert.equal(await writing.run('cutLog'), false);
  assert.ok(performance.now() - from < 4000, 'not the five seconds of the others');
  reader.exec('COMMIT'); reader.close();
  assert.equal(await writing.run('cutLog'), true);
  assert.ok(fs.statSync(FILE).size < 50_000);
});

test('a request is a moment in which somebody is being answered', async () => {
  const { apiMetricsMiddleware } = await import('../../services/metrics/apiMetrics.js');
  const app = express(); app.use(apiMetricsMiddleware);
  let seen; app.get('/api/health', (_req, res) => { seen = quiet(); res.json({}); });
  const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  try {
    assert.equal(quiet(), true);
    await (await fetch(`http://127.0.0.1:${server.address().port}/api/health`)).text();
    assert.equal(seen, false);
    for (let i = 0; i < 100 && !quiet(); i++) await new Promise((r) => { setTimeout(r, 20); });
    assert.equal(quiet(), true);
  } finally { server.closeAllConnections(); server.close(); }
});

test('nobody else puts the log into the file: who opens sid.db to write says so', async () => {
  const skip = /^(node_modules|tests|scripts|db|data|python|\.git)$/, found = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) { if (!skip.test(e.name)) walk(path.join(dir, e.name)); continue; }
      if (!e.name.endsWith('.js')) continue;
      const code = fs.readFileSync(path.join(dir, e.name), 'utf8');
      if (/new Database\(/.test(code) && /sid\.db/.test(code)) found.push([path.relative(ROOT, path.join(dir, e.name)).replaceAll('\\', '/'), code]);
    }
  }(ROOT));
  assert.ok(found.length >= 4, `${found.map(([name]) => name)}`);
  for (const [name, code] of found) {
    const all = (code.match(/new Database\(/g) ?? []).length, only = (code.match(/new Database\([^\n]*readonly: true/g) ?? []).length;
    assert.ok(all === only || /wal_autocheckpoint = (0|60000)'/.test(code), `${name} leaves it to SQLite, which does it after 1000 pages`);
  }
  // The rooms' thread, as it runs.
  fill(1500);
  const thread = new Worker(path.join(ROOT, 'services/rooms/storeThread.js')), before = state();
  await new Promise((done, fail) => { thread.once('error', fail); thread.once('message', done); thread.postMessage({ id: 1, what: 'saveLoad', more: { day: '2027-01-01', hour: 1, live: 1, people: 1, load: 0.1, late99: 1, longest: 1, rate: 60, memory: 1, hardness: 1 } }); });
  assert.ok(state().open >= before.open, `${before.open}, then ${state().open}`);
  await thread.terminate();
});
