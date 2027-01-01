// Local disk layout for Sentinel uploads:
//   uploads/sentinel/<sid>/chunks/<i>.part   — in-flight chunked upload
//   uploads/sentinel/<sid>/source.<ext>      — assembled source video
//   uploads/sentinel/faces/<uuid>.<ext>      — enrolled face photos
// Everything under a session dir is temp — the worker records + uploads
// the durable artifacts to Cloudinary; the hourly sweeper reclaims disk.
//
// A video can have 4096 chunks and 2 GB, so what goes through all of them is
// done in a thread (services/files/thread.js); the names of files are for everybody.

import fs from 'fs';
import path from 'path';
import { dirBytes } from '../editor/storage.js';

const ROOT = process.cwd();
const SENTINEL_UPLOADS_DIR = path.join(ROOT, 'uploads', 'sentinel');
export const FACES_DIR = path.join(SENTINEL_UPLOADS_DIR, 'faces');
fs.mkdirSync(FACES_DIR, { recursive: true });

const VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov', '.mkv', '.avi']);

export const VIDEO_TYPES = {
  '.mp4':  'video/mp4',
  '.webm': 'video/webm',
  '.mov':  'video/quicktime',
  '.mkv':  'video/x-matroska',
  '.avi':  'video/x-msvideo',
};

function sessionDir(sid) {
  return path.join(SENTINEL_UPLOADS_DIR, sid);
}

export function chunksDir(sid) {
  return path.join(sessionDir(sid), 'chunks');
}

function safeVideoExt(filename) {
  const ext = path.extname(String(filename || '')).toLowerCase();
  return VIDEO_EXTS.has(ext) ? ext : '.mp4';
}

function countChunks(sid) {
  try {
    return fs.readdirSync(chunksDir(sid)).filter(n => n.endsWith('.part')).length;
  } catch {
    return 0;
  }
}

/** `bytes`: what a session really takes on the disk, chunks that are still arriving included. */
export const uploaded = (sid) => ({ bytes: dirBytes(sessionDir(sid)), chunks: countChunks(sid), source: findSourceFile(sid) });

export function findSourceFile(sid) {
  const dir = sessionDir(sid);
  try {
    const name = fs.readdirSync(dir).find(n => n.startsWith('source.'));
    return name ? path.join(dir, name) : null;
  } catch {
    return null;
  }
}

// Concatenate every chunk in index order into source.<ext>. Returns the
// assembled path, or null when any part is missing (client retries). Each chunk
// goes as soon as it is joined, so the video needs its room only once.
export function assembleChunks(sid, totalChunks, originalName) {
  const dir = chunksDir(sid);
  const parts = [];
  for (let i = 0; i < totalChunks; i++) {
    const p = path.join(dir, `${i}.part`);
    if (!fs.existsSync(p)) return null;
    parts.push(p);
  }
  const outPath = path.join(sessionDir(sid), `source${safeVideoExt(originalName)}`);
  const whole = path.join(dir, 'whole');
  const [first, ...rest] = parts;
  fs.renameSync(first, whole);
  for (const p of rest) { fs.appendFileSync(whole, fs.readFileSync(p)); fs.rmSync(p); }
  fs.renameSync(whole, outPath);
  dropChunks(sid);
  return outPath;
}

export function dropChunks(sid) {
  fs.rmSync(chunksDir(sid), { recursive: true, force: true, maxRetries: 3 });
}

export function removeSessionFiles(sid) {
  try { fs.rmSync(sessionDir(sid), { recursive: true, force: true }); } catch {}
}

// Hourly sweeper: session dirs (chunks + assembled sources) whose last
// write is older than maxAgeMs get removed. The faces dir is permanent
// storage for enrolled photos, never swept.
export function sweepExpiredUploads(maxAgeMs = 24 * 3600 * 1000) {
  let removed = 0;
  const cutoff = Date.now() - maxAgeMs;
  let entries = [];
  try { entries = fs.readdirSync(SENTINEL_UPLOADS_DIR, { withFileTypes: true }); } catch { return 0; }
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name === 'faces') continue;
    const dir = path.join(SENTINEL_UPLOADS_DIR, entry.name);
    try {
      if (fs.statSync(dir).mtimeMs < cutoff) {
        fs.rmSync(dir, { recursive: true, force: true });
        removed++;
      }
    } catch {}
  }
  return removed;
}
