// Public libraries leave out jobs nobody will finish any more; the vault and a
// filter by status still show them.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { isLeftover, noLeftovers } from '../../services/aiVideo/leftovers.js';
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
  mem.exec('CREATE TABLE jobs (id INTEGER, status TEXT, createdAt TEXT)');
  JOBS.forEach(([status, hours], id) => mem.prepare('INSERT INTO jobs VALUES (?, ?, ?)').run(id, status, ago(hours)));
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
