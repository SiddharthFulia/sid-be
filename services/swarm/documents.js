// Shared documents with full version history. Every save names the version it
// was based on, so an agent and a person can't overwrite each other unseen.

import { randomUUID } from 'crypto';
import { db, ftsQuery, searchTerms, assertStorage } from './schema.js';
import { LIMITS } from './config.js';
import { SwarmError, invalid, notFound } from './errors.js';

const plain = (s) => String(s).replace(/[#>*_`|[\]-]+/g, ' ').replace(/\s+/g, ' ').trim();
const summary = (r, snippet) => ({
  docId: r.docId, title: r.title, version: r.version, chars: r.chars ?? r.content.length,
  createdBy: r.createdBy, updatedBy: r.updatedBy, createdAt: r.createdAt, updatedAt: r.updatedAt,
  snippet: snippet ?? plain(r.head ?? r.content.slice(0, 400)).slice(0, 160),
});
const full = (r) => ({ ...summary(r), content: r.content });

const COLS = 'docId, title, version, length(content) AS chars, substr(content, 1, 400) AS head, createdBy, updatedBy, createdAt, updatedAt';
const getStmt  = db.prepare('SELECT * FROM swarm_documents WHERE workspaceId = ? AND docId = ?');
const listStmt = db.prepare(`SELECT ${COLS} FROM swarm_documents WHERE workspaceId = ? ORDER BY updatedAt DESC`);
const findStmt = db.prepare(`
  SELECT d.* FROM (SELECT rowid AS id, bm25(swarm_doc_fts, 0, 4, 1) AS score FROM swarm_doc_fts WHERE swarm_doc_fts MATCH ? ORDER BY score LIMIT ?) f
    JOIN swarm_documents d ON d.id = f.id WHERE d.workspaceId = ? ORDER BY f.score`);

const cleanTitle = (t) => {
  const s = String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, LIMITS.docTitleChars);
  if (!s) throw invalid('Give the document a title.');
  return s;
};
const cleanContent = (c) => {
  if (typeof c !== 'string') throw invalid('The document has no text.');
  if (c.length > LIMITS.docChars) {
    throw new SwarmError(413, 'TOO_LARGE', `Documents can hold ${LIMITS.docChars.toLocaleString('en-US')} characters. This one has ${c.length.toLocaleString('en-US')}.`);
  }
  return c;
};

export function getDocument(workspaceId, docId) {
  const row = getStmt.get(workspaceId, docId);
  if (!row) throw notFound('That document');
  return full(row);
}

export const listDocuments = (workspaceId) => listStmt.all(workspaceId).map((r) => summary(r));

export function searchDocuments(workspaceId, query, limit = 8) {
  const q = ftsQuery(workspaceId, 'title content', query);
  if (!q) return [];
  const terms = searchTerms(query);
  return findStmt.all(q, limit, workspaceId).map((row) => summary(row, excerpt(row.content, terms)));
}

// The text around the first match. (FTS5 has snippet() for this, but on a text
// that repeats the search words it takes seconds.)
function excerpt(content, terms) {
  const lower = content.toLowerCase();
  const at = terms.map((t) => lower.indexOf(t)).filter((i) => i >= 0).sort((a, b) => a - b)[0];
  if (at === undefined || at < 120) return undefined;
  const from = content.lastIndexOf(' ', at - 60) + 1;
  return `… ${plain(content.slice(from, from + 400)).slice(0, 220)}`;
}

const createTx = db.transaction(({ workspaceId, title, content, by }) => {
  assertStorage();
  const { n } = db.prepare('SELECT count(*) n FROM swarm_documents WHERE workspaceId = ?').get(workspaceId);
  if (n >= LIMITS.docsPerWorkspace) throw invalid(`This workspace is full (${LIMITS.docsPerWorkspace} documents). Delete a few first.`);
  const now = Date.now();
  const docId = `doc_${randomUUID().slice(0, 12)}`;
  const { lastInsertRowid: id } = db.prepare(`INSERT INTO swarm_documents (docId, workspaceId, title, content, version, createdBy, updatedBy, createdAt, updatedAt)
              VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?)`).run(docId, workspaceId, title, content, by, by, now, now);
  db.prepare('INSERT INTO swarm_document_versions (docId, version, title, content, editedBy, at) VALUES (?, 1, ?, ?, ?, ?)').run(docId, title, content, by, now);
  db.prepare('INSERT INTO swarm_doc_fts (rowid, workspaceId, title, content) VALUES (?, ?, ?, ?)').run(id, workspaceId, title, content);
  return getStmt.get(workspaceId, docId);
});
export const createDocument = ({ workspaceId, title, content, by }) =>
  full(createTx.immediate({ workspaceId, title: cleanTitle(title), content: cleanContent(content ?? ''), by }));

const saveTx = db.transaction(({ workspaceId, docId, title, content, baseVersion, by }) => {
  const row = getStmt.get(workspaceId, docId);
  if (!row) throw notFound('That document');
  if (Number(baseVersion) !== row.version) {
    throw new SwarmError(409, 'STALE_VERSION', 'This document changed while you were editing.', { data: full(row) });
  }
  const nextTitle = title === undefined ? row.title : cleanTitle(title);
  const nextContent = content === undefined ? row.content : cleanContent(content);
  if (nextTitle === row.title && nextContent === row.content) return row;
  assertStorage();
  const version = row.version + 1;
  const now = Date.now();
  db.prepare('UPDATE swarm_documents SET title = ?, content = ?, version = ?, updatedBy = ?, updatedAt = ? WHERE docId = ?').run(nextTitle, nextContent, version, by, now, docId);
  db.prepare('INSERT INTO swarm_document_versions (docId, version, title, content, editedBy, at) VALUES (?, ?, ?, ?, ?, ?)').run(docId, version, nextTitle, nextContent, by, now);
  db.prepare('DELETE FROM swarm_document_versions WHERE docId = ? AND version <= ?').run(docId, version - LIMITS.versionsPerDoc);
  db.prepare('UPDATE swarm_doc_fts SET title = ?, content = ? WHERE rowid = ?').run(nextTitle, nextContent, row.id);
  return getStmt.get(workspaceId, docId);
});
export const saveDocument = (args) => full(saveTx.immediate(args));

const deleteTx = db.transaction((workspaceId, docId) => {
  const row = getStmt.get(workspaceId, docId);
  if (!row) throw notFound('That document');
  db.prepare('DELETE FROM swarm_documents WHERE id = ?').run(row.id);
  db.prepare('DELETE FROM swarm_doc_fts WHERE rowid = ?').run(row.id);
});
export const deleteDocument = (workspaceId, docId) => deleteTx.immediate(workspaceId, docId);

export function listVersions(workspaceId, docId) {
  if (!getStmt.get(workspaceId, docId)) throw notFound('That document');
  return db.prepare(`SELECT version, title, editedBy, at, length(content) AS chars
                       FROM swarm_document_versions WHERE docId = ? ORDER BY version DESC`).all(docId);
}

/** Size of an old version, to count a restore as the save it is. */
export const versionChars = (docId, version) =>
  db.prepare('SELECT length(content) n FROM swarm_document_versions WHERE docId = ? AND version = ?').get(docId, Number(version))?.n || 0;

// Restoring writes a new version, so the restore itself can be undone.
const restoreTx = db.transaction((workspaceId, docId, version) => {
  const row = getStmt.get(workspaceId, docId);
  if (!row) throw notFound('That document');
  const old = db.prepare('SELECT * FROM swarm_document_versions WHERE docId = ? AND version = ?').get(docId, Number(version));
  if (!old) throw notFound('That version');
  return saveTx({ workspaceId, docId, title: old.title, content: old.content, baseVersion: row.version, by: 'person' });
});
export const restoreDocument = (workspaceId, docId, version) => full(restoreTx.immediate(workspaceId, docId, version));
