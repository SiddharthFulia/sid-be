// Public libraries leave out jobs nobody will finish any more; the vault and a
// filter by status still show them.
import '../ownFolder.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { isLeftover, noLeftovers, removeOldQueued } from '../../services/aiVideo/leftovers.js';
import { db } from '../../services/aiVideo/db.js';
import { listAudioJobs } from '../../services/aiVideo/audioStore.js';
import { getAudioList } from '../../controllers/studio/index.js';

const now = Date.parse('2026-12-29T12:00:00Z');
const ago = (hours, from = now) => new Date(from - hours * 3_600_000).toISOString();
const JOBS = [
  ['failed', 1, false], ['failed', 25, true],
  ['processing', 2, false], ['processing', 25, true],
  ['queued', 25, false], ['queued', 24 * 8, true],
  ['completed', 1, false], ['completed', 24 * 400, false],
];

test('only old unfinished jobs count as left over', () => {
  for (const [status, hours, gone] of JOBS) assert.equal(isLeftover({ status, createdAt: ago(hours) }, now), gone, `${status} after ${hours} h`);
});

test('the database rule says the same', () => {
  const mem = new Database(':memory:');
  mem.exec('CREATE TABLE jobs (id INTEGER, status TEXT, createdAt TEXT, startedAt TEXT, completedAt TEXT)');
  JOBS.forEach(([status, hours], id) => mem.prepare('INSERT INTO jobs (id, status, createdAt) VALUES (?, ?, ?)').run(id, status, ago(hours)));
  const rule = noLeftovers(now);
  const kept = mem.prepare(`SELECT id FROM jobs WHERE ${rule.sql} ORDER BY id`).all(rule.params).map((r) => r.id);
  assert.deepEqual(kept, JOBS.flatMap(([, , gone], id) => (gone ? [] : [id])));
});

// One old failure of its own kind, so other local rows don't matter.
const kind = `test-${Date.now()}`;
const columns = db.prepare('PRAGMA table_info(audio_jobs)').all();
const row = { jobId: `aud_${kind}`, kind, status: 'failed', createdAt: ago(48, Date.now()), prompt: 'old', vault: 0 };
const need = columns.filter((c) => c.name in row || (c.notnull && c.dflt_value === null));
db.prepare(`INSERT INTO audio_jobs (${need.map((c) => c.name)}) VALUES (${need.map(() => '?')})`).run(...need.map((c) => row[c.name] ?? (/INT|REAL/.test(c.type) ? 0 : '')));
after(() => db.prepare('DELETE FROM audio_jobs WHERE kind = ?').run(kind));

const ask = (query, vault = false) => {
  let body;
  getAudioList({ query: { kind, ...query }, vault }, { status() { return this; }, json(b) { body = b; } });
  return body.data;
};

test('the public audio list hides an old failure, the vault and the filter show it', () => {
  assert.deepEqual([ask({}).items.length, ask({}).total], [0, 0]);
  assert.equal(ask({ status: 'all' }).total, 0);
  assert.equal(ask({ status: 'failed' }).total, 1);
  assert.equal(ask({}, true).total, 1);
  assert.equal(listAudioJobs({ kind }).total, 1);
});

test('a job that waited for days and only started or failed now is no leftover', () => {
  assert.equal(isLeftover({ status: 'processing', createdAt: ago(72), startedAt: ago(1) }, now), false);
  assert.equal(isLeftover({ status: 'failed', createdAt: ago(72), startedAt: ago(30), completedAt: ago(2) }, now), false);
  assert.equal(isLeftover({ status: 'processing', createdAt: ago(72), startedAt: ago(25) }, now), true);
  for (const createdAt of [now - 30 * 24 * 3_600_000, String(now - 30 * 24 * 3_600_000), 0, '', null, undefined]) assert.equal(isLeftover({ status: 'queued', createdAt }, now), false, `created: ${createdAt}`);
});

test('the hourly sweep removes old waiting and stuck jobs from every queue, and nothing else', () => {
  const KEYS = { jobs: 'videoId', enhanced_images: 'imageId', mesh_jobs: 'jobId', lipsync_jobs: 'jobId', audio_jobs: 'jobId', deepfake_jobs: 'jobId' };
  const RESULT = { jobs: 'videoUrl', mesh_jobs: 'glbUrl' };
  const rows = [
    ['sweep-waits-8-days', 'queued', 24 * 8, null, null, true],
    ['sweep-waits-2-days', 'queued', 48, null, null, false],
    ['sweep-stuck', 'processing', 80, 30, null, true],
    ['sweep-started-now', 'processing', 80, 1, null, false],
    ['sweep-has-a-result', 'processing', 80, 30, 'https://example.com/x', false],
    ['sweep-failed', 'failed', 24 * 30, 24 * 30, null, false],
    ['sweep-done', 'completed', 24 * 30, 24 * 30, 'https://example.com/y', false],
  ];
  for (const [table, key] of Object.entries(KEYS)) {
    // Every column without a default that must be filled gets a word.
    const must = db.prepare(`PRAGMA table_info(${table})`).all().filter((c) => c.notnull && c.dflt_value === null && !['status', 'createdAt', key].includes(c.name)).map((c) => c.name);
    const result = RESULT[table] || 'outputUrl';
    const cols = [key, 'status', 'createdAt', 'startedAt', result, ...must.filter((c) => c !== result)];
    const add = db.prepare(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`);
    // Milliseconds sort before every date, as a number and as the text these
    // columns make of it. They must not count as old.
    add.run('sweep-odd-time', 'queued', now, null, null, ...cols.slice(5).map(() => 'x'));
    for (const [id, status, created, started, url] of rows) add.run(id, status, ago(created), started && ago(started), url, ...cols.slice(5).map(() => 'x'));
  }
  const gone = removeOldQueued(db, now);
  for (const [table, key] of Object.entries(KEYS)) {
    assert.deepEqual(gone[table].filter((id) => id.startsWith('sweep-')).sort(), rows.filter((r) => r[5]).map((r) => r[0]).sort(), table);
    const left = db.prepare(`SELECT ${key} AS id FROM ${table} WHERE ${key} LIKE 'sweep-%' ORDER BY id`).all().map((r) => r.id);
    assert.deepEqual(left, [...rows.filter((r) => !r[5]).map((r) => r[0]), 'sweep-odd-time'].sort(), table);
    db.prepare(`DELETE FROM ${table} WHERE ${key} LIKE 'sweep-%'`).run();
  }
  assert.deepEqual(removeOldQueued(db, now), {});
});
