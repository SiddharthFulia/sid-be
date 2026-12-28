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
test.after(() => { process.chdir(os.tmpdir()); db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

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

test('old traces go away, all of them; documents of real people stay', () => {
  const ids = Array.from({ length: 700 }, (_, i) => { const id = start('x', i % 5 ? { workspaceId: String(i % 5).repeat(40), ipHash: 'ip' } : who); runs.finishRun(id, { status: 'done', content: 'ok' }); return id; });
  const month = Date.now() - 31 * 86_400_000;
  db.prepare('UPDATE swarm_runs SET finishedAt = ?').run(month);
  for (let i = 0; i < 4; i++) runs.pruneOld();
  assert.equal(db.prepare('SELECT count(*) n FROM swarm_events').get().n, 0); assert.ok(runs.getRunRow(ids[0]));

  const make = (workspaceId) => { documents.createDocument({ workspaceId, title: 'T', content: 'kept words', by: 'person' }); memory.addMemory({ workspaceId, text: 'a note', source: 'person' }); };
  make('a'.repeat(40)); make(who.workspaceId);
  db.prepare('UPDATE swarm_documents SET updatedAt = 1').run(); db.prepare('UPDATE swarm_memories SET updatedAt = 1').run();
  make('b'.repeat(40));
  assert.equal(runs.pruneOld().workspaces, 1);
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
