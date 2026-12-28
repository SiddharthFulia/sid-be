// What a workspace remembers. Agents and people read and write the same list.

import { randomUUID } from 'crypto';
import { db, ftsQuery, assertStorage } from './schema.js';
import { LIMITS } from './config.js';
import { SwarmError, invalid, notFound } from './errors.js';

const shape = (r) => r && ({
  memoryId: r.memoryId, text: r.text, source: r.source, pinned: !!r.pinned, createdAt: r.createdAt, updatedAt: r.updatedAt,
});

const getStmt  = db.prepare('SELECT * FROM swarm_memories WHERE workspaceId = ? AND memoryId = ?');
const listStmt = db.prepare('SELECT * FROM swarm_memories WHERE workspaceId = ? ORDER BY pinned DESC, updatedAt DESC');
const sameStmt = db.prepare('SELECT * FROM swarm_memories WHERE workspaceId = ? AND lower(text) = lower(?)');
const findStmt = db.prepare(`
  SELECT m.* FROM swarm_memory_fts f JOIN swarm_memories m ON m.id = f.rowid
   WHERE swarm_memory_fts MATCH ? AND m.workspaceId = ? ORDER BY bm25(swarm_memory_fts, 0, 1) LIMIT ?`);

function cleanText(text) {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!t) throw invalid('Write something to remember.');
  if (t.length > LIMITS.memoryChars) throw invalid(`Keep a memory under ${LIMITS.memoryChars} characters. Longer notes fit better in a document.`);
  return t;
}

export const listMemories = (workspaceId) => listStmt.all(workspaceId).map(shape);

const addTx = db.transaction(({ workspaceId, text, source, pinned }) => {
  const now = Date.now();
  const same = sameStmt.get(workspaceId, text);
  if (same) {
    db.prepare('UPDATE swarm_memories SET updatedAt = ?, pinned = max(pinned, ?) WHERE memoryId = ?').run(now, pinned ? 1 : 0, same.memoryId);
    return getStmt.get(workspaceId, same.memoryId);
  }
  const { n } = db.prepare('SELECT count(*) n FROM swarm_memories WHERE workspaceId = ?').get(workspaceId);
  if (n >= LIMITS.memoriesPerWorkspace) {
    throw new SwarmError(400, 'VALIDATION', `This workspace is full (${LIMITS.memoriesPerWorkspace} memories). Delete a few first.`);
  }
  assertStorage();
  const memoryId = `mem_${randomUUID().slice(0, 12)}`;
  const { lastInsertRowid: id } = db.prepare(`INSERT INTO swarm_memories (memoryId, workspaceId, text, source, pinned, createdAt, updatedAt)
              VALUES (?, ?, ?, ?, ?, ?, ?)`).run(memoryId, workspaceId, text, source, pinned ? 1 : 0, now, now);
  db.prepare('INSERT INTO swarm_memory_fts (rowid, workspaceId, text) VALUES (?, ?, ?)').run(id, workspaceId, text);
  return getStmt.get(workspaceId, memoryId);
});
export const addMemory = ({ workspaceId, text, source, pinned = false }) =>
  shape(addTx.immediate({ workspaceId, text: cleanText(text), source, pinned }));

const updateTx = db.transaction((workspaceId, memoryId, patch) => {
  const row = getStmt.get(workspaceId, memoryId);
  if (!row) throw notFound('That memory');
  const text = patch.text === undefined ? row.text : cleanText(patch.text);
  const pinned = patch.pinned === undefined ? row.pinned : (patch.pinned ? 1 : 0);
  const source = text === row.text ? row.source : 'person';
  db.prepare('UPDATE swarm_memories SET text = ?, pinned = ?, source = ?, updatedAt = ? WHERE memoryId = ?').run(text, pinned, source, Date.now(), memoryId);
  if (text !== row.text) db.prepare('UPDATE swarm_memory_fts SET text = ? WHERE rowid = ?').run(text, row.id);
  return getStmt.get(workspaceId, memoryId);
});
export const updateMemory = (workspaceId, memoryId, patch) => shape(updateTx.immediate(workspaceId, memoryId, patch));

const deleteTx = db.transaction((workspaceId, memoryId) => {
  const row = getStmt.get(workspaceId, memoryId);
  if (!row) throw notFound('That memory');
  db.prepare('DELETE FROM swarm_memories WHERE id = ?').run(row.id);
  db.prepare('DELETE FROM swarm_memory_fts WHERE rowid = ?').run(row.id);
});
export const deleteMemory = (workspaceId, memoryId) => deleteTx.immediate(workspaceId, memoryId);

export function searchMemories(workspaceId, query, limit = 8) {
  const q = ftsQuery(workspaceId, 'text', query);
  return q ? findStmt.all(q, workspaceId, limit).map(shape) : [];
}

// What the lead sees at the start of a run: pinned first, then whatever matches
// the message, then the newest.
export function memoriesFor(workspaceId, message, limit = 12) {
  const all = listMemories(workspaceId);
  const picked = new Map();
  for (const m of [...all.filter((x) => x.pinned), ...searchMemories(workspaceId, message, limit), ...all]) {
    if (picked.size >= limit) break;
    picked.set(m.memoryId, m);
  }
  return [...picked.values()];
}
