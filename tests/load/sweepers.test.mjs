// What cleans up now and then does it in small steps: whoever asks for something meanwhile is answered between two of them.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const { db } = await import('../../services/aiVideo/db.js');
const { default: films } = await import('../../crons/ytJobsSweeper.js');
await import('../../services/ytdl/store.js');
const { sweepWork } = await import('../../services/toolbox/work.js');
const { take, sweepRates } = await import('../../services/swarm/rateLimit.js');
/** How often others had their turn while this was at work. */
async function turns(work) {
  let n = 0, on = true;
  const turn = () => { n += 1; if (on) setImmediate(turn); };
  setImmediate(turn);
  const answer = await work();
  on = false;
  return [n, answer];
}
const count = (table) => db.prepare(`SELECT COUNT(*) FROM ${table}`).pluck().get();

test('finished downloads leave one after the other', async () => {
  const add = db.prepare("INSERT INTO yt_jobs (url, format, quality, status, createdAt, completedAt) VALUES ('https://example.org', 'mp3', '128', ?, '2027', datetime('now', ?))");
  for (let i = 0; i < 100; i++) add.run('completed', '-3 days');
  add.run('completed', '-1 hours'); add.run('queued', '-3 days');
  const [n] = await turns(films.handler);
  assert.equal(count('yt_jobs'), 2);
  assert.ok(n >= 100, `${n}`);
});

test('old work of the tools leaves in small steps, all of it', async () => {
  const add = db.prepare("INSERT INTO toolbox_work (ownerId, workId, tool, title, bytes, createdAt, updatedAt, data) VALUES ('o', ?, 't', 't', 2, 0, ?, '{}')");
  for (let i = 0; i < 65; i++) add.run(`old-${i}`, 1000);
  add.run('new', Date.now());
  const [n, gone] = await turns(() => sweepWork(Date.now()));
  assert.deepEqual([gone, count('toolbox_work')], [65, 1]);
  assert.ok(n >= 4, `${n}`);
  assert.equal(await sweepWork(Date.now()), 0);
});

test('limits that are over are found by an index, every 20 seconds', () => {
  take([{ name: 'old', limit: 9, ms: 60_000 }], 1000); take([{ name: 'new', limit: 9, ms: 60_000 }]);
  assert.match(db.prepare('EXPLAIN QUERY PLAN DELETE FROM swarm_rate WHERE expiresAt < ?').get(1).detail, /idx_swarm_rate_expires/);
  assert.equal(sweepRates(), 1);
  assert.equal(count('swarm_rate'), 1);
});
