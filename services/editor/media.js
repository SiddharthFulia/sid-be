// Files in a workspace: chunked uploads, the list, deleting.

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { db } from './schema.js';
import { LIMITS } from './config.js';
import { EditorError, invalid, notFound } from './errors.js';
import { FORMATS, sniff } from './sniff.js';
import { mediaDir, makeDir, newId, isId, remove, sizeOf } from './storage.js';
import { takeUpload, takeClean, assertRoom, assertDisk, size } from './limits.js';
import { drain } from '../../helpers/refuse.js';
import { enqueue, cancelJobs } from './jobs.js';
import { fileLink, inTurns } from './links.js';

const parse = (text) => { try { return JSON.parse(text) || {}; } catch { return {}; } };
const chunkCount = (m) => Math.ceil(m.bytes / m.chunkBytes);
export const uploadPath = (id) => path.join(mediaDir(id), 'upload.part');
export const sourcePath = (m) => path.join(mediaDir(m.mediaId), `source.${FORMATS[m.format].ext}`);
export const madePath = (m, which) => path.join(mediaDir(m.mediaId), {
  proxy: m.kind === 'audio' ? 'proxy.m4a' : m.kind === 'image' ? (m.alpha ? 'proxy.png' : 'proxy.jpg') : 'proxy.mp4',
  poster: m.alpha ? 'poster.png' : 'poster.jpg', strip: 'strip.jpg', peaks: 'peaks.dat', clean: 'clean.m4a',
}[which]);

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

export const listMedia = (workspaceId) => inTurns(db.prepare('SELECT * FROM editor_media WHERE workspaceId = ? ORDER BY createdAt DESC').all(workspaceId), mediaShape);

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
  assertRoom(who.workspaceId, m.bytes, LIMITS.maxUploadTotalBytes);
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

const busy = new Map();      // "mediaId:index" -> promise, while a chunk is being written

/**
 * Writes one chunk to its place in the file. Chunks may come in any order and
 * several at once. One that is already here is read and dropped, so a repeat can
 * never damage a good one.
 */
export async function putChunk(workspaceId, mediaId, rawIndex, req) {
  const m = mediaFor(workspaceId, mediaId);
  const index = /^\d{1,6}$/.test(rawIndex) ? Number(rawIndex) : -1;
  if (index < 0 || index >= chunkCount(m)) throw invalid('There is no such chunk in this file.');
  if (!req.is('application/octet-stream') || req.headers['content-encoding']) throw new EditorError(415, 'CHUNK_TYPE', 'Chunks must be sent as application/octet-stream.');
  const wanted = Math.min(m.chunkBytes, m.bytes - index * m.chunkBytes);
  const announced = req.headers['content-length'];
  if (announced !== undefined && Number(announced) !== wanted) throw new EditorError(400, 'CHUNK_SIZE', `Chunk ${index} must have ${wanted} bytes.`);
  const hash = req.headers['x-chunk-sha256'];
  if (hash !== undefined && !/^[a-fA-F0-9]{64}$/.test(hash)) throw invalid('X-Chunk-Sha256 must be 64 hex digits.');

  const lock = `${m.mediaId}:${index}`;
  while (busy.has(lock)) await busy.get(lock);
  const here = () => m.status !== 'uploading' || db.prepare('SELECT 1 FROM editor_chunks WHERE mediaId = ? AND idx = ?').get(m.mediaId, index);
  if (here()) { await drain(req); return { received: receivedOf(mediaFor(workspaceId, mediaId)) }; }
  assertDisk();

  let free; busy.set(lock, new Promise((r) => { free = r; }));
  let file = null;
  try {
    file = await fs.promises.open(uploadPath(m.mediaId), fs.constants.O_WRONLY | fs.constants.O_CREAT, 0o600);
    let n = 0; const digest = hash ? crypto.createHash('sha256') : null;
    // Not closed when this stops early: the answer has to get back on the same connection.
    for await (const part of req.iterator({ destroyOnReturn: false })) {
      if (n + part.length > wanted) throw new EditorError(400, 'CHUNK_SIZE', `Chunk ${index} must have ${wanted} bytes.`);
      digest?.update(part);
      await file.write(part, 0, part.length, index * m.chunkBytes + n);
      n += part.length;
    }
    if (n !== wanted) throw new EditorError(400, 'CHUNK_SIZE', `Chunk ${index} must have ${wanted} bytes.`);
    if (digest && digest.digest('hex') !== hash.toLowerCase()) throw new EditorError(422, 'CHUNK_HASH', `Chunk ${index} was damaged on the way. Send it again.`);
    if (index === 0) await refuseEarly(m);
    const saved = db.transaction(() => {
      if (!db.prepare("UPDATE editor_media SET updatedAt = ? WHERE mediaId = ? AND status = 'uploading'").run(Date.now(), m.mediaId).changes) return false;
      db.prepare('INSERT OR IGNORE INTO editor_chunks (mediaId, idx) VALUES (?, ?)').run(m.mediaId, index);
      return true;
    }).immediate();
    if (!saved) throw notFound('That file');
  } catch (err) {
    if (['ECONNRESET', 'ERR_STREAM_PREMATURE_CLOSE'].includes(err.code) || req.errored) throw new EditorError(400, 'CHUNK_SIZE', 'The upload was cut off. Send the chunk again.');
    if (err.code === 'ENOSPC') throw new EditorError(507, 'DISK_FULL', 'The server is out of space. Please try again later.');
    if (err.code === 'ENOENT') throw notFound('That file');
    throw err;
  } finally {
    await file?.close().catch(() => {});
    busy.delete(lock); free();
  }
  return { received: receivedOf(mediaFor(workspaceId, mediaId)) };
}

async function headOf(file, bytes = 4096) {
  const handle = await fs.promises.open(file, 'r');
  try { const b = Buffer.alloc(bytes); const { bytesRead } = await handle.read(b, 0, bytes, 0); return b.subarray(0, bytesRead); } finally { await handle.close(); }
}
const heic = (b) => b.toString('latin1', 4, 8) === 'ftyp';
const refusal = (b) => new EditorError(415, 'UNSUPPORTED', heic(b)
  ? 'HEIC and AVIF pictures are not supported. Save the picture as JPEG or PNG first.'
  : 'That is not a video, sound or picture the editor can open. Use MP4, MOV, WebM, MKV, AVI, MP3, WAV, M4A, OGG, FLAC, PNG, JPEG, WebP or GIF.');

/** The first chunk already tells what the file is, so a wrong one stops there. */
async function refuseEarly(m) {
  const head = await headOf(uploadPath(m.mediaId));
  if (!sniff(head)) { await dropMedia(m); throw refusal(head); }
}

/** All chunks are here: check them and hand the file to the worker. Asking twice is fine. */
export async function completeUpload(workspaceId, mediaId) {
  const m = mediaFor(workspaceId, mediaId);
  if (m.status !== 'uploading') return mediaShape(m);
  const have = new Set(receivedOf(m));
  const missing = Array.from({ length: chunkCount(m) }, (_, i) => i).filter((i) => !have.has(i));
  if (missing.length) throw new EditorError(409, 'MISSING_CHUNKS', `${missing.length} ${missing.length === 1 ? 'chunk is' : 'chunks are'} missing.`, { data: { missing: missing.slice(0, 1000) } });
  const file = uploadPath(m.mediaId);
  if (sizeOf(file) !== m.bytes) {
    // Another request may have finished it a moment ago.
    const now = mediaFor(workspaceId, mediaId);
    if (now.status !== 'uploading') return mediaShape(now);
    db.prepare('DELETE FROM editor_chunks WHERE mediaId = ?').run(m.mediaId);
    throw new EditorError(409, 'MISSING_CHUNKS', 'The upload is damaged. Please send it again.', { data: { missing: Array.from({ length: chunkCount(m) }, (_, i) => i).slice(0, 1000) } });
  }
  const head = await headOf(file);
  const format = sniff(head);
  if (!format) { await dropMedia(m); throw refusal(head); }
  // Should the server stop between these steps, sweep.js puts them right.
  const taken = db.prepare("UPDATE editor_media SET status = 'processing', format = ?, ipHash = NULL, updatedAt = ? WHERE mediaId = ? AND status = 'uploading'").run(format, Date.now(), m.mediaId).changes;
  if (taken) {
    fs.renameSync(file, sourcePath({ ...m, format }));
    db.prepare('DELETE FROM editor_chunks WHERE mediaId = ?').run(m.mediaId);
    enqueue('process', m.mediaId);
  }
  return mediaShape(mediaFor(workspaceId, mediaId));
}

// ── Cleaned sound ──────────────────────────────────────────────

export function requestClean(who, mediaId) {
  const m = mediaFor(who.workspaceId, mediaId);
  if (m.status !== 'ready') throw new EditorError(409, 'NOT_READY', 'This file is still being prepared.');
  if (!m.hasAudio) throw new EditorError(409, 'NO_SOUND', 'This file has no sound.');
  if (!['queued', 'ready'].includes(m.cleanStatus)) {
    takeClean(who);
    db.prepare("UPDATE editor_media SET cleanStatus = 'queued', updatedAt = ? WHERE mediaId = ?").run(Date.now(), m.mediaId);
    enqueue('clean', m.mediaId);
  }
  return mediaShape(mediaFor(who.workspaceId, mediaId));
}

// ── Deleting ───────────────────────────────────────────────────

/** Row, queue entry and files. A worker that is busy with it notices and stops. */
export async function dropMedia(m) {
  db.transaction(() => { cancelJobs(m.mediaId); db.prepare('DELETE FROM editor_media WHERE mediaId = ?').run(m.mediaId); }).immediate();
  await remove(mediaDir(m.mediaId));
}
export async function deleteMedia(workspaceId, mediaId, force) {
  const m = mediaFor(workspaceId, mediaId);
  const projects = db.prepare('SELECT p.projectId AS id, p.title FROM editor_project_media u JOIN editor_projects p ON p.projectId = u.projectId WHERE u.mediaId = ? ORDER BY p.updatedAt DESC').all(m.mediaId);
  if (projects.length && !force) throw new EditorError(409, 'IN_USE', `This file is used in ${projects.map((p) => `"${p.title}"`).slice(0, 5).join(', ')}${projects.length > 5 ? ` and ${projects.length - 5} more` : ''}.`, { data: { projects } });
  await dropMedia(m);
}
