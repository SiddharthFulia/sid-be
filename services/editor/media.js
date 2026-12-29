// Files in a workspace: chunked uploads, the list, deleting.

import { db } from './schema.js';
import { LIMITS } from './config.js';
import { EditorError, invalid, notFound } from './errors.js';
import { mediaDir, makeDir, newId, isId } from './storage.js';
import { takeUpload, assertRoom, size } from './limits.js';
import { fileLink } from './links.js';

const parse = (text) => { try { return JSON.parse(text) || {}; } catch { return {}; } };
const chunkCount = (m) => Math.ceil(m.bytes / m.chunkBytes);

const getStmt = db.prepare('SELECT * FROM editor_media WHERE mediaId = ? AND workspaceId = ?');
/** The row, or the same 404 for a missing file and for somebody else's. */
export function mediaFor(workspaceId, mediaId) {
  const row = isId(mediaId) ? getStmt.get(mediaId, workspaceId) : null;
  if (!row) throw notFound('That file');
  return row;
}
const receivedStmt = db.prepare('SELECT idx FROM editor_chunks WHERE mediaId = ? ORDER BY idx').pluck();
export const receivedOf = (m) => (m.status === 'uploading' ? receivedStmt.all(m.mediaId) : Array.from({ length: chunkCount(m) }, (_, i) => i));

export function mediaShape(m) {
  const info = parse(m.info);
  const ready = m.status === 'ready';
  const link = (which) => fileLink('m', m.mediaId, which);
  return {
    id: m.mediaId, name: m.name, kind: m.kind, status: m.status, progress: m.progress, bytes: m.bytes, chunkBytes: m.chunkBytes,
    durationSec: m.durationSec, width: m.width, height: m.height, fps: m.fps, hasAudio: !!m.hasAudio, alpha: !!m.alpha, rotation: m.rotation,
    cleanStatus: m.cleanStatus, strip: info.strip || null, error: m.error, createdAt: m.createdAt,
    urls: {
      source: ready ? link('source') : null, proxy: ready ? link('proxy') : null, poster: ready && m.kind !== 'audio' ? link('poster') : null,
      strip: ready && info.strip ? link('strip') : null, peaks: ready && m.hasAudio ? link('peaks') : null, clean: m.cleanStatus === 'ready' ? link('clean') : null,
    },
  };
}

export const listMedia = (workspaceId) => db.prepare('SELECT * FROM editor_media WHERE workspaceId = ? ORDER BY createdAt DESC').all(workspaceId).map(mediaShape);

// ── Uploading ──────────────────────────────────────────────────

/** Shortened without cutting an emoji in half: half a character breaks links and headers. */
export const shorten = (v, max) => v.toWellFormed().slice(0, max).replace(/[\uD800-\uDBFF]$/, '');
// Control characters and those that turn the writing direction around. Joiners stay: Hindi and emoji need them.
const ODD = /[\p{Cc}\u200e\u200f\u2028-\u202e\u2066-\u2069\ufeff]/gu;
export const text = (v, max) => (typeof v === 'string' ? shorten(v.replace(ODD, ' ').replace(/\s+/g, ' ').trim(), max) : '');
export const cleanName = (v) => text(typeof v === 'string' ? v.split(/[\\/]/).pop() : '', LIMITS.nameChars) || 'Untitled';

const createTx = db.transaction((who, m) => {
  const open = (column, value) => db.prepare(`SELECT COUNT(*) AS n FROM editor_media WHERE ${column} = ? AND status = 'uploading'`).get(value).n;
  if (open('workspaceId', who.workspaceId) >= LIMITS.uploadsAtOnce || open('ipHash', who.ipHash) >= LIMITS.ipUploadsAtOnce) throw new EditorError(429, 'TOO_MANY_UPLOADS', 'Too many unfinished uploads. Finish or delete one first.');
  if (db.prepare('SELECT COUNT(*) AS n FROM editor_media WHERE workspaceId = ?').get(who.workspaceId).n >= LIMITS.filesPerWorkspace) throw new EditorError(409, 'TOO_MANY_FILES', `A workspace can hold ${LIMITS.filesPerWorkspace} files. Delete some first.`);
  assertRoom(who.workspaceId, m.bytes);
  takeUpload(who, m.bytes);
  db.prepare(`INSERT INTO editor_media (mediaId, workspaceId, ipHash, name, status, bytes, chunkBytes, fingerprint, createdAt, updatedAt)
    VALUES (@mediaId, @workspaceId, @ipHash, @name, 'uploading', @bytes, @chunkBytes, @fingerprint, @now, @now)`).run({ ...who, ...m, now: Date.now() });
});

/** Starts an upload, or finds the one this file already has in the workspace. */
export function startUpload(who, body) {
  const bytes = body?.bytes;
  if (!Number.isSafeInteger(bytes) || bytes < 1) throw invalid('The size of the file is missing.');
  if (bytes > LIMITS.maxFileBytes) throw new EditorError(413, 'TOO_LARGE', `That file is too large. The limit is ${size(LIMITS.maxFileBytes)}.`);
  const fingerprint = text(body.fingerprint, 256) || null;
  if (fingerprint) {
    const old = db.prepare("SELECT * FROM editor_media WHERE workspaceId = ? AND fingerprint = ? AND bytes = ? AND status != 'failed' ORDER BY createdAt DESC LIMIT 1").get(who.workspaceId, fingerprint, bytes);
    if (old) return { media: mediaShape(old), received: receivedOf(old), resumed: true };
  }
  const mediaId = newId();
  createTx.immediate(who, { mediaId, name: cleanName(body.name), bytes, chunkBytes: LIMITS.chunkBytes, fingerprint });
  makeDir(mediaDir(mediaId));
  return { media: mediaShape(mediaFor(who.workspaceId, mediaId)), received: [], resumed: false };
}
