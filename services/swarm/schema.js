// Tables for the agent chat. Chats and messages reuse chat_conversations and
// chat_messages (services/aiVideo/db.js); everything else is new.

import { db } from '../aiVideo/db.js';
import { LIMITS } from './config.js';
import { SwarmError } from './errors.js';

const columns = (table) => db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);

// The API and the consumer both load this file, often at the same moment on a
// deploy, so a column the other process just added is not an error.
function addColumn(table, column, definition) {
  if (columns(table).includes(column)) return;
  try {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  } catch (err) {
    if (!/duplicate column/i.test(err.message)) throw err;
  }
}

addColumn('chat_conversations', 'workspaceId', 'TEXT');
addColumn('chat_messages', 'runId', 'TEXT');

db.exec(`
  CREATE INDEX IF NOT EXISTS idx_chat_conv_workspace ON chat_conversations(workspaceId, updatedAt DESC);

  CREATE TABLE IF NOT EXISTS swarm_runs (
    runId         TEXT PRIMARY KEY,
    workspaceId   TEXT NOT NULL,
    ipHash        TEXT,                        -- while unfinished only, to share the queue fairly
    chatId        TEXT NOT NULL REFERENCES chat_conversations(chatId) ON DELETE CASCADE,
    userMessageId TEXT NOT NULL,
    status        TEXT NOT NULL,               -- queued | running | done | failed | stopped
    published     INTEGER NOT NULL DEFAULT 0,  -- 0 = waiting behind an earlier run in the same chat
    publishedAt   INTEGER,
    attempt       INTEGER NOT NULL DEFAULT 0,
    stopRequested INTEGER NOT NULL DEFAULT 0,
    input         TEXT NOT NULL,               -- JSON { docIds, imageUrl }
    partial       TEXT NOT NULL DEFAULT '',
    error         TEXT,
    errorCode     TEXT,
    usage         TEXT,                        -- JSON { calls, tokens, agents, ms }
    createdAt     INTEGER NOT NULL,
    startedAt     INTEGER,
    heartbeatAt   INTEGER,
    finishedAt    INTEGER
  );
  CREATE INDEX IF NOT EXISTS idx_swarm_runs_chat      ON swarm_runs(chatId, createdAt);
  CREATE INDEX IF NOT EXISTS idx_swarm_runs_status    ON swarm_runs(status, createdAt);
  CREATE INDEX IF NOT EXISTS idx_swarm_runs_workspace ON swarm_runs(workspaceId, status);
  CREATE INDEX IF NOT EXISTS idx_swarm_runs_finished  ON swarm_runs(finishedAt);

  CREATE TABLE IF NOT EXISTS swarm_events (
    runId TEXT NOT NULL REFERENCES swarm_runs(runId) ON DELETE CASCADE,
    seq   INTEGER NOT NULL,
    type  TEXT NOT NULL,
    data  TEXT NOT NULL,
    at    INTEGER NOT NULL,
    PRIMARY KEY (runId, seq)
  ) WITHOUT ROWID;

  CREATE TABLE IF NOT EXISTS swarm_memories (
    id          INTEGER PRIMARY KEY,           -- also the rowid in swarm_memory_fts
    memoryId    TEXT NOT NULL UNIQUE,
    workspaceId TEXT NOT NULL,
    text        TEXT NOT NULL,
    source      TEXT NOT NULL,                 -- agent | person
    pinned      INTEGER NOT NULL DEFAULT 0,
    createdAt   INTEGER NOT NULL,
    updatedAt   INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_swarm_memories ON swarm_memories(workspaceId, pinned DESC, updatedAt DESC);

  CREATE TABLE IF NOT EXISTS swarm_documents (
    id          INTEGER PRIMARY KEY,           -- also the rowid in swarm_doc_fts
    docId       TEXT NOT NULL UNIQUE,
    workspaceId TEXT NOT NULL,
    title       TEXT NOT NULL,
    content     TEXT NOT NULL,
    version     INTEGER NOT NULL,
    createdBy   TEXT NOT NULL,
    updatedBy   TEXT NOT NULL,
    createdAt   INTEGER NOT NULL,
    updatedAt   INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_swarm_documents ON swarm_documents(workspaceId, updatedAt DESC);

  CREATE TABLE IF NOT EXISTS swarm_document_versions (
    docId    TEXT NOT NULL REFERENCES swarm_documents(docId) ON DELETE CASCADE,
    version  INTEGER NOT NULL,
    title    TEXT NOT NULL,
    content  TEXT NOT NULL,
    editedBy TEXT NOT NULL,
    at       INTEGER NOT NULL,
    PRIMARY KEY (docId, version)
  );

  CREATE TABLE IF NOT EXISTS swarm_lane_usage (
    day       TEXT NOT NULL,
    lane      TEXT NOT NULL,
    requests  INTEGER NOT NULL DEFAULT 0,
    tokens    INTEGER NOT NULL DEFAULT 0,
    neurons   REAL    NOT NULL DEFAULT 0,
    remaining INTEGER,                         -- requests left, from the provider's headers
    resetAt   INTEGER,
    updatedAt INTEGER,
    PRIMARY KEY (day, lane)
  );

  CREATE TABLE IF NOT EXISTS swarm_rate (
    bucket    TEXT PRIMARY KEY,
    count     INTEGER NOT NULL,
    expiresAt INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_swarm_rate_expires ON swarm_rate(expiresAt);

  CREATE VIRTUAL TABLE IF NOT EXISTS swarm_memory_fts USING fts5(
    workspaceId, text, tokenize = 'porter unicode61');
  CREATE VIRTUAL TABLE IF NOT EXISTS swarm_doc_fts USING fts5(
    workspaceId, title, content, tokenize = 'porter unicode61');
`);

// How often a run was given back, by a restart or because the models were busy. `attempt` only goes up, so that
// it can tell two runners apart; what counts against RUN.maxAttempts is the two taken together.
addColumn('swarm_runs', 'given', 'INTEGER NOT NULL DEFAULT 0');

// Free text → the words worth searching for.
const STOP = new Set('a an and are as at be but by can do for from have how i in is it me my of on or our please so that the this to was we what when where which who why will with you your'.split(' '));
export function searchTerms(text, maxTerms = 12) {
  const terms = String(text || '').toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || [];
  return [...new Set(terms.filter((t) => !STOP.has(t)))].slice(0, maxTerms);
}

// A safe FTS5 query. Every term is quoted, so nothing a person or a model types
// can be read as syntax. The workspace is part of the query, so the index only
// walks that workspace's rows.
export function ftsQuery(workspaceId, columns, text) {
  const terms = searchTerms(text);
  return terms.length ? `workspaceId : "${workspaceId}" AND {${columns}} : (${terms.map((t) => `"${t}"`).join(' OR ')})` : null;
}

/** Refuses new text once the database is as big as this server should hold. */
export function assertStorage() {
  const pages = db.pragma('page_count', { simple: true }) - db.pragma('freelist_count', { simple: true });
  if (pages * db.pragma('page_size', { simple: true }) > LIMITS.databaseBytes) {
    throw new SwarmError(503, 'STORAGE_FULL', 'There is no room to save this right now. Please try again later.');
  }
}

export { db };
