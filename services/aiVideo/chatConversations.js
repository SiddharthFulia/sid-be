// SQLite store for chat conversations + messages, used by the agent chat
// (services/swarm). Mirrors the pattern used by audioStore / lipsyncStore.

import { randomUUID } from 'crypto';
import { db } from './db.js';

export function newChatId() { return `cv_${Date.now()}_${randomUUID().slice(0, 8)}`; }
export function newMessageId() { return `mg_${Date.now()}_${randomUUID().slice(0, 8)}`; }

// ─── Conversations ─────────────────────────────────────────────

const convInsertStmt = db.prepare(`INSERT INTO chat_conversations
  (chatId, title, model, provider, pinned, archived, vault, createdAt, updatedAt)
  VALUES (@chatId, @title, @model, @provider, @pinned, @archived, @vault, @createdAt, @updatedAt)`);

const convSelectStmt = db.prepare('SELECT * FROM chat_conversations WHERE chatId = ?');
const convDeleteStmt = db.prepare('DELETE FROM chat_conversations WHERE chatId = ?');

const CONV_COLS = new Set([
  'title', 'model', 'provider', 'pinned', 'archived', 'vault', 'updatedAt',
  'temperature', 'maxTokens',
  'imageGenEnabled', 'imageGenModel',
]);

export function createConversation({ title = 'New chat', model = null, provider = null } = {}) {
  const now = new Date().toISOString();
  const row = {
    chatId: newChatId(),
    title: String(title || 'New chat').slice(0, 200),
    model,
    provider,
    pinned: 0,
    archived: 0,
    vault: 0,
    createdAt: now,
    updatedAt: now,
  };
  convInsertStmt.run(row);
  return row;
}

export function getConversation(chatId) {
  return convSelectStmt.get(chatId) || null;
}

export function updateConversation(chatId, patch) {
  const existing = convSelectStmt.get(chatId);
  if (!existing) return null;
  // Always bump updatedAt
  patch = { ...patch, updatedAt: new Date().toISOString() };
  const cols = Object.keys(patch).filter(c => CONV_COLS.has(c));
  if (cols.length === 0) return existing;
  const set = cols.map(c => `${c} = @${c}`).join(', ');
  db.prepare(`UPDATE chat_conversations SET ${set} WHERE chatId = @chatId`)
    .run({ chatId, ...Object.fromEntries(cols.map(c => [c, patch[c]])) });
  return convSelectStmt.get(chatId);
}

// Databases from before the agent chat still hold a chat_jobs table. Nothing
// writes to it any more and new databases never get one, but a deleted
// conversation must take its old rows with it.
const hasLegacyChatJobs = !!db.prepare(
  "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'chat_jobs'"
).get();

// Deletes run in one transaction:
//   - chat_messages      → CASCADE FK handles it automatically
//   - chat_jobs          → legacy table, plain TEXT chatId without an FK
//   - chat_conversations → the row itself
// Cloudinary-stored images / docs referenced by deleted messages are
// NOT cleaned up — they may be referenced elsewhere and orphan files
// cost almost nothing. A future cron can prune unreferenced URLs.
export function deleteConversation(chatId) {
  const tx = db.transaction((id) => {
    if (hasLegacyChatJobs) db.prepare('DELETE FROM chat_jobs WHERE chatId = ?').run(id);
    return convDeleteStmt.run(id).changes;
  });
  return tx(chatId) > 0;
}

export function deleteConversations(ids) {
  if (!Array.isArray(ids) || !ids.length) return 0;
  const placeholders = ids.map(() => '?').join(',');
  const tx = db.transaction((arr) => {
    if (hasLegacyChatJobs) db.prepare(`DELETE FROM chat_jobs WHERE chatId IN (${placeholders})`).run(...arr);
    return db.prepare(`DELETE FROM chat_conversations WHERE chatId IN (${placeholders})`)
      .run(...arr).changes;
  });
  return tx(ids);
}

// ─── Messages ──────────────────────────────────────────────────

const msgInsertStmt = db.prepare(`INSERT INTO chat_messages
  (messageId, chatId, role, content, imageUrl, docName, docText, model, provider,
   tokensIn, tokensOut, elapsedMs, jobId, createdAt)
  VALUES (@messageId, @chatId, @role, @content, @imageUrl, @docName, @docText, @model, @provider,
          @tokensIn, @tokensOut, @elapsedMs, @jobId, @createdAt)`);

// Older conversations can hold messages with compacted = 1: a role='system'
// summary row took their place, so they stay hidden from the FE and the
// prompt history. includeCompacted returns every row.
const msgListStmt = db.prepare(
  `SELECT * FROM chat_messages WHERE chatId = ? AND compacted = 0 ORDER BY createdAt ASC`
);
const msgListAllStmt = db.prepare(
  `SELECT * FROM chat_messages WHERE chatId = ? ORDER BY createdAt ASC`
);

export function appendMessage({
  chatId, role, content, imageUrl = null, docName = null, docText = null,
  model = null, provider = null, tokensIn = null, tokensOut = null,
  elapsedMs = null, jobId = null,
} = {}) {
  if (!chatId) throw new Error('chatId required');
  if (!role || !content) throw new Error('role + content required');
  const row = {
    messageId: newMessageId(),
    chatId, role, content,
    imageUrl, docName, docText, model, provider,
    tokensIn, tokensOut, elapsedMs, jobId,
    createdAt: new Date().toISOString(),
  };
  msgInsertStmt.run(row);
  // Bump the conversation's updatedAt so the sidebar resorts it to top
  db.prepare('UPDATE chat_conversations SET updatedAt = ? WHERE chatId = ?')
    .run(row.createdAt, chatId);
  return row;
}

export function listMessages(chatId, { includeCompacted = false } = {}) {
  return (includeCompacted ? msgListAllStmt : msgListStmt).all(chatId);
}
