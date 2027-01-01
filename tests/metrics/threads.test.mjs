// services/database/threads.js and the counted calls: nothing is lost at an orderly end, and the log of the database
// never grows without somebody who empties it.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setTimeout as pause } from 'node:timers/promises';
import express from 'express';
const { db } = await import('../../services/aiVideo/db.js');
const { keepLog, writing } = await import('../../services/database/threads.js');
const { apiMetricsMiddleware, flushMetrics } = await import('../../services/metrics/apiMetrics.js');

const until = async (is, what) => { for (let i = 0; i < 300 && !is(); i++) await pause(10); assert.ok(is(), what); };
const rows = () => db.prepare('SELECT COALESCE(SUM(calls), 0) AS calls, COALESCE(SUM(errors), 0) AS errors, MAX(latency_max_ms) AS longest FROM api_metrics').get();

test('calls are counted in memory and all of them are in the table after an orderly end', async (t) => {
  const app = express(); app.use(apiMetricsMiddleware); app.get('/api/health', (req, res) => res.status(req.query.bad ? 500 : 200).json({}));
  const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); }); t.after(() => server.close());
  const ask = (q = '') => fetch(`http://127.0.0.1:${server.address().port}/api/health${q}`).then((r) => r.text());
  await Promise.all(Array.from({ length: 40 }, (_, i) => ask(i % 4 ? '' : '?bad=1')));
  await pause(50); assert.equal(rows().calls, 0, 'not one write for each');
  await flushMetrics();
  assert.deepEqual([rows().calls, rows().errors], [40, 10]);
  await Promise.all([ask(), ask()]); await pause(50); await Promise.all([flushMetrics(), flushMetrics()]);
  assert.equal(rows().calls, 42);
});

test('what could not be written is written the next time, once', async (t) => {
  const run = writing.run; writing.run = () => Promise.reject(new Error('no')); t.after(() => { writing.run = run; });
  const app = express(); app.use(apiMetricsMiddleware); app.get('/api/health', (_req, res) => res.json({}));
  const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); }); t.after(() => server.close());
  await fetch(`http://127.0.0.1:${server.address().port}/api/health`).then((r) => r.text()); await pause(50);
  await flushMetrics(); assert.equal(rows().calls, 42);
  writing.run = run; await flushMetrics(); await flushMetrics(); assert.equal(rows().calls, 43);
});

test('the thread empties the log', async () => {
  db.pragma('wal_autocheckpoint = 0');
  db.exec('CREATE TABLE much (x BLOB)');
  for (let i = 0; i < 30; i++) db.prepare('INSERT INTO much VALUES (randomblob(200000))').run();
  const file = `${db.name}-wal`, size = fs.statSync(file).size; assert.ok(size > 5e6);
  assert.equal(await writing.run('log'), 0, 'all of it is in the file');
  for (let i = 0; i < 20; i++) db.prepare('INSERT INTO much VALUES (randomblob(200000))').run();
  assert.equal(fs.statSync(file).size, size, 'the log begins anew and grows no further');
});

test('a thread that fails or hangs: the API does it itself, until the thread is back', async (t) => {
  const said = []; let does = () => 0;
  const timer = keepLog({ look: () => does(), alone: (yes) => said.push(yes), every: 10, hangs: 60 }); t.after(() => clearInterval(timer));
  await pause(60); assert.deepEqual(said, []);
  does = () => Promise.reject(new Error('gone')); await until(() => said.length === 1, 'it fails');
  does = () => 0; await until(() => said.length === 2, 'it is back');
  let free; does = () => new Promise((r) => { free = r; }); await until(() => said.length === 3, 'it hangs');
  does = () => 0; free(0); await until(() => said.length === 4, 'it is back again');
  assert.deepEqual(said, [true, false, true, false]);
});
test.after(() => writing.end());
