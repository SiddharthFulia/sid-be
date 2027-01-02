// Pieces that need no running system: addresses, claims, housekeeping, storage.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.DOTENV_CONFIG_PATH = 'none.env';
process.env.SWARM_DB_MAX_MB = '3';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'swarm-unit-'));
process.chdir(dir);
const S = new URL('../../services/swarm/', import.meta.url);
const { addressGroup } = await import(new URL('workspace.js', S));
const runs = await import(new URL('runs.js', S));
const documents = await import(new URL('documents.js', S));
const memory = await import(new URL('memory.js', S));
const { db } = await import(new URL('schema.js', S));
test.after(async () => { await (await import('../../services/database/threads.js')).looking.end(); process.chdir(os.tmpdir()); db.close(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); });

test('every spelling of one IPv6 network counts as one address', () => {
  const same = ['2600:3c00::1', '2600:3c00:0:0:ffff::2', '2600:3c00:0:00ff:1:2:3:4', '2600:3C00::abcd:1:2'];
  assert.equal(new Set(same.map(addressGroup)).size, 1, same.map(addressGroup).join());
  assert.notEqual(addressGroup('2600:3c00:0:100::1'), addressGroup('2600:3c00::1'));
  assert.equal(addressGroup('::ffff:203.0.113.9'), '203.0.113.9'); assert.equal(addressGroup('203.0.113.9'), '203.0.113.9');
  assert.equal(addressGroup('unknown'), 'unknown'); assert.equal(typeof addressGroup('fe80::1%eth0'), 'string');
});

const who = { workspaceId: 'w'.repeat(40), ipHash: 'ip' };
const start = (text = 'x', person = who) => runs.createRun({ who: person, chatId: null, text, imageUrl: null, docs: [] }).run.runId;

test('a redelivered message leaves a live run alone and takes over a dead one', () => {
  const id = start();
  assert.equal(runs.claimRun(id).attempt, 1);
  assert.equal(runs.claimRun(id), null);
  const { waitMs } = runs.claimRun(id, { redelivered: true });
  assert.ok(waitMs > 5_000 && waitMs < 13_000); assert.equal(runs.getRunRow(id).attempt, 1);
  db.prepare('UPDATE swarm_runs SET heartbeatAt = ? WHERE runId = ?').run(Date.now() - 13_000, id);
  assert.equal(runs.claimRun(id).attempt, 2);
  runs.finishRun(id, { status: 'done', content: 'ok' });
  assert.equal(runs.getRunRow(id).ipHash, null, 'the address is forgotten when the run ends');
});

test('each claim has a number, and only the newest may say something', () => {
  const id = start(), first = runs.claimRun(id).attempt, old = () => db.prepare('UPDATE swarm_runs SET heartbeatAt = ? WHERE runId = ?').run(Date.now() - 13_000, id);
  assert.equal(runs.heartbeat(id, first, 'so far'), true);
  old(); const second = runs.claimRun(id).attempt; assert.equal(second, first + 1);
  assert.equal(runs.heartbeat(id, first, 'late'), false); assert.equal(runs.releaseRun(id, first), false); assert.equal(runs.finishRun(id, { status: 'done', content: 'late' }, first), null);
  assert.deepEqual([runs.getRunRow(id).status, runs.getRunRow(id).partial], ['running', '']);
  assert.equal(runs.releaseRun(id, second), true); const third = runs.claimRun(id).attempt; assert.equal(third, second + 1, 'a number is never given twice');
  old(); assert.equal(runs.claimRun(id).exhausted, true, 'given back costs nothing, but two runners are gone by now');
  assert.ok(runs.finishRun(id, { status: 'done', content: 'ok' }, third)); assert.equal(runs.finishRun(id, { status: 'done', content: 'twice' }, third), null);
  assert.equal(db.prepare("SELECT count(*) n FROM chat_messages WHERE runId = ? AND role = 'assistant'").get(id).n, 1);
});

test('silent for a while, back in the line and not taken by anybody: the same one goes on', () => {
  const id = start(), { attempt } = runs.claimRun(id);
  db.prepare('UPDATE swarm_runs SET heartbeatAt = 1 WHERE runId = ?').run(id);
  assert.ok(runs.sweepRuns().publish.includes(id)); assert.equal(runs.getRunRow(id).status, 'queued');
  assert.equal(runs.heartbeat(id, attempt, 'still here'), true); assert.equal(runs.getRunRow(id).status, 'running'); assert.equal(runs.claimRun(id), null);
  runs.finishRun(id, { status: 'done', content: 'ok' }, attempt);
});

test('a free place goes to whoever has the fewest at work, then to who waits longest, and never to a second one of a chat', () => {
  const person = (n) => ({ workspaceId: String(n).repeat(40), ipHash: `ip${n}` }), take = () => runs.claimRun('run_whatever', { any: true })?.runId;
  const a = [start('1', person(1)), start('2', person(1)), start('3', person(1))];
  a.forEach((id, i) => db.prepare('UPDATE swarm_runs SET createdAt = createdAt - ? WHERE runId = ?').run(1000 - i, id));
  assert.equal(take(), a[0]); const b = start('1', person(2)); assert.equal(take(), b, 'the second person before the second order of the first');
  const chat = runs.createRun({ who: person(3), chatId: null, text: 'x', imageUrl: null, docs: [] }), behind = runs.createRun({ who: person(3), chatId: chat.chat.chatId, text: 'y', imageUrl: null, docs: [] }).run.runId;
  assert.equal(take(), chat.run.runId); assert.equal(runs.claimRun(behind), null); assert.equal(take(), a[1]); assert.equal(take(), a[2]); assert.equal(take(), undefined, 'the one behind waits for its chat');
  const plan = db.prepare("EXPLAIN QUERY PLAN SELECT runId FROM swarm_runs r WHERE (status = 'queued' AND published = 1 AND publishedAt <= 1) OR (status = 'running' AND heartbeatAt < 1) ORDER BY (SELECT count(*) FROM swarm_runs w WHERE w.status = 'running' AND w.heartbeatAt >= 1 AND w.ipHash = r.ipHash), createdAt LIMIT 1").all();
  for (const { detail } of plan) assert.doesNotMatch(detail, /^SCAN/, detail);
  const { attempt } = runs.getRunRow(a[2]); runs.releaseRun(a[2], attempt, 60_000); assert.equal(take(), undefined, 'the models are busy: not before its time');
  for (const id of [...a, b, chat.run.runId, behind]) runs.finishRun(id, { status: 'done', content: 'ok' });
});

test('a run is taken at once, also when the clock of whoever wrote it is a little ahead', () => {
  const id = start(), ahead = (ms) => db.prepare('UPDATE swarm_runs SET publishedAt = ? WHERE runId = ?').run(Date.now() + ms, id), take = () => runs.claimRun('run_whatever', { any: true })?.runId;
  ahead(5_000); assert.equal(take(), undefined, 'this one really waits');
  ahead(50); assert.equal(take(), id);
  runs.finishRun(id, { status: 'done', content: 'ok' });
});

test('old traces go away, all of them; documents of real people stay', async () => {
  const ids = Array.from({ length: 700 }, (_, i) => { const id = start('x', i % 5 ? { workspaceId: String(i % 5).repeat(40), ipHash: 'ip' } : who); runs.finishRun(id, { status: 'done', content: 'ok' }); return id; });
  const month = Date.now() - 31 * 86_400_000;
  db.prepare('UPDATE swarm_runs SET finishedAt = ?').run(month);
  for (let i = 0; i < 16; i++) await runs.pruneOld();
  assert.equal(db.prepare('SELECT count(*) n FROM swarm_events').get().n, 0); assert.ok(runs.getRunRow(ids[0]));

  const make = (workspaceId) => { documents.createDocument({ workspaceId, title: 'T', content: 'kept words', by: 'person' }); memory.addMemory({ workspaceId, text: 'a note', source: 'person' }); };
  make('a'.repeat(40)); make(who.workspaceId);
  db.prepare('UPDATE swarm_documents SET updatedAt = 1').run(); db.prepare('UPDATE swarm_memories SET updatedAt = 1').run();
  make('b'.repeat(40));
  assert.equal((await runs.pruneOld()).workspaces, 1);
  assert.equal(documents.searchDocuments('a'.repeat(40), 'words').length, 0);
  for (const w of [who.workspaceId, 'b'.repeat(40)]) { assert.equal(documents.searchDocuments(w, 'words').length, 1); assert.equal(memory.searchMemories(w, 'note').length, 1); }
  assert.equal(db.prepare('SELECT count(*) n FROM swarm_doc_fts').get().n, 2);
});

test('a full database refuses new text and still allows deleting', () => {
  const w = 'c'.repeat(40);
  const doc = documents.createDocument({ workspaceId: w, title: 'T', content: 'x', by: 'person' });
  assert.throws(() => { for (let i = 0; i < 99; i++) documents.createDocument({ workspaceId: w, title: `n${i}`, content: `${i} `.repeat(20_000), by: 'person' }); }, { code: 'STORAGE_FULL' });
  assert.throws(() => start(), { code: 'STORAGE_FULL' });
  documents.deleteDocument(w, doc.docId);
});
