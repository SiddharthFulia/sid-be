// /api/sentinel/* — REST surface per contract §5. Real-time traffic rides
// the WS relay (services/sentinel/relay.js); these routes own session
// lifecycle, chunked upload assembly, Range playback of the source file,
// faces CRUD (Vault) and the HMAC-verified worker callback.
//
// Response shapes are part of the locked contract (FE + GPU worker parse
// them as flat JSON), so success paths skip the { status, message, data }
// wrapper that res_helper applies elsewhere.

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { NODE_ENV, GPU_WORKER_TOKEN } from '../../helpers/constants.js';
import { error } from '../../helpers/res_helper.js';
import { drain, refuse } from '../../helpers/refuse.js';
import { roomStorage, withRoom } from '../../middlewares/uploads.js';
import { NoRoom, assertRoom } from '../../services/diskRoom.js';
import { MB, int } from '../../services/editor/config.js';
import { size } from '../../services/editor/limits.js';
import logger from '../../helpers/logger.js';
import { browserOf, needVault, notYours } from '../../services/auth/madeBy.js';
import { openRow } from '../../helpers/withoutPaths.js';
import { isWorkerOnline, sendToWorker } from '../../services/sentinel/relay.js';
import {
  createSession, getSession, updateSession, deleteSession, isNobodys, madeSession,
  createFace, getFace, listFaces, deleteFace,
  insertRecording, getRecording, listRecordings, listRecordingsBySession, deleteRecording,
} from '../../services/sentinel/store.js';
import {
  FACES_DIR, VIDEO_TYPES,
  chunksDir, findSourceFile,
} from '../../services/sentinel/uploads.js';
import { files, joining } from '../../services/files/thread.js';
import { startWatching } from '../../services/sentinel/queue.js';
import { place } from '../../services/queues/keys.js';
import { alive, settle } from '../../services/queues/messages.js';
import { tryWakeWorker } from '../../services/aiVideo/wakeWorker.js';
import { destroyRecordingAssets } from '../../services/sentinel/cloudinary.js';

const SID_RX = /^[a-zA-Z0-9-]{1,64}$/;
const PRESETS = new Set(['auto', 'fast', 'balanced', 'best']);
const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const IMAGE_TYPES = {
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png':  'image/png',
  '.webp': 'image/webp',
};

function safeSid(raw) {
  const sid = String(raw || '');
  return SID_RX.test(sid) ? sid : null;
}

// Nginx terminates TLS, so req.protocol is http in prod unless the proxy
// forwards the original scheme.
function publicBase(req) {
  const proto = req.get('x-forwarded-proto')
    || (NODE_ENV === 'production' ? 'https' : req.protocol);
  return `${proto}://${req.get('host')}`;
}

function parseJson(text, fallback) {
  try { return JSON.parse(text); } catch { return fallback; }
}

function normalizeDetect(input) {
  const d = input && typeof input === 'object' ? input : {};
  return {
    people:  d.people  !== false,
    faces:   d.faces   === true,
    fire:    d.fire    !== false,
    density: d.density === true,
  };
}

function normalizeBudget(raw) {
  const n = parseInt(raw, 10);
  if (!Number.isFinite(n)) return 2000;
  return Math.min(Math.max(n, 1000), 5000);
}

function sessionJson(row) {
  return { ...row, detect: parseJson(row.detect, null), vault: !!row.vault };
}

// The vault may change everything, a browser what it made itself. What was made with
// the vault open can be fed and stopped by that browser later on, but seen in the list
// and deleted only with the vault. Reading one session or recording needs no key: the
// GPU worker and shared links do that, and their ids can't be guessed. A session that
// nobody is written down for (made before, or by a page that sends no key) can be fed,
// started and stopped by whoever has its id, as it was, and only the vault deletes it.
const keyOf = (req) => browserOf(req, 'sentinel');
const mayRun = (req, session) => !!req.vault || madeSession(session.id, keyOf(req)) || (!session.vault && isNobodys(session.id));
const isOwn = (req, session) => !!session && !session.vault && madeSession(session.id, keyOf(req));
const mayDelete = (req, session) => !!req.vault || isOwn(req, session);
const NOT_YOURS = 'This was made in another browser, and only that browser can change it.';

function streamWithRange(req, res, filePath, contentType) {
  const stat = fs.statSync(filePath);
  res.setHeader('Content-Type', contentType);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'private, max-age=3600');

  const range = req.headers.range;
  if (range) {
    const m = /bytes=(\d+)-(\d*)/.exec(range);
    if (m) {
      const start = parseInt(m[1], 10);
      const end   = m[2] ? Math.min(parseInt(m[2], 10), stat.size - 1) : stat.size - 1;
      res.status(206);
      res.setHeader('Content-Range',  `bytes ${start}-${end}/${stat.size}`);
      res.setHeader('Content-Length', end - start + 1);
      return fs.createReadStream(filePath, { start, end }).pipe(res);
    }
  }
  res.setHeader('Content-Length', stat.size);
  fs.createReadStream(filePath).pipe(res);
}

// ─── POST /sentinel/sessions ─────────────────────────────────────
// live mode needs Vault (route runs maybeVault, the mode check decides).
// Whose it is comes from the browser's key; without one it is nobody's.

export const postSessions = (req, res) => {
  const { mode, preset, budgetMs, detect } = req.body || {};
  if (mode !== 'upload' && mode !== 'live') {
    return error(res, "mode must be 'upload' | 'live'", 400);
  }
  if (mode === 'live' && !req.vault) return needVault(res);
  if (mode === 'upload') assertRoom();
  const row = place(req, 'live', () => createSession({
    mode,
    preset: PRESETS.has(preset) ? preset : 'auto',
    budgetMs: normalizeBudget(budgetMs),
    detect: normalizeDetect(detect),
    vault: !!req.vault,
    maker: keyOf(req),
  }));
  logger.info(`[sentinel] session created ${row.id} (${mode}${row.vault ? ', vault' : ''})`);
  res.json({ sessionId: row.id });
};

// ─── POST /sentinel/sessions/:id/upload-chunk ────────────────────
// multipart field `chunk` + headers x-chunk-index / x-total-chunks /
// x-filename. Chunks land as <i>.part; the last arrival assembles.

const MAX_CHUNKS = 4096;
const CHUNK_BYTES = 64 * MB;
const SESSION_BYTES = int('SENTINEL_MAX_SESSION_MB', 2048) * MB;   // all chunks of a video together
const TOO_LARGE = `That video is too large. One video can be up to ${size(SESSION_BYTES)}.`;
const ENDED = 'This upload has ended and takes no more parts. Start again with your video.';

const joined = new Map();      // session: true while its chunks become a video, false once they are one
/** `there`: what lies on the disk, { bytes, chunks, source } */
const takesChunks = (session, there) => ['created', 'uploading'].includes(session?.status) && !there.source && !joined.has(session.id);
const dropChunks = async (sid) => { if (!joined.get(sid)) await files.run('dropChunks', [sid]); };
/** A refused chunk ends the upload: without it the others are of no use. */
async function giveUp(sid, why) {
  await dropChunks(sid).catch((err) => logger.warn(`[sentinel] chunks of ${sid} not removed: ${err.message}`));
  updateSession(sid, { status: 'error', error: why, ended_at: new Date().toISOString() });
}

const chunkStorage = roomStorage({
  destination: (req, _file, cb) => {
    const dir = chunksDir(req.sentinel.sid);
    fs.mkdir(dir, { recursive: true }, (err) => cb(err, dir));
  },
  filename: (req, _file, cb) => cb(null, `${req.sentinel.index}.part`),
});
const chunkUpload = multer({
  storage: chunkStorage,
  limits: { fileSize: CHUNK_BYTES },
});

export const postUploadChunk = [
  async (req, res, next) => {
    const no = async (message, status) => { await drain(req); return error(res, message, status); };
    const sid = safeSid(req.params.id);
    if (!sid) return no('Bad session id', 400);
    const session = getSession(sid);
    if (!session || session.status === 'deleted') return no('Session not found', 404);
    if (!mayRun(req, session)) { await drain(req); return notYours(req, res, NOT_YOURS); }
    if (session.mode !== 'upload') return no('Not an upload session', 400);
    const there = await files.run('uploaded', [sid]);
    if (!takesChunks(session, there)) return no(ENDED, 409);
    if (there.bytes >= SESSION_BYTES) { await giveUp(sid, TOO_LARGE); return no(TOO_LARGE, 413); }
    const index = parseInt(req.get('x-chunk-index'), 10);
    const total = parseInt(req.get('x-total-chunks'), 10);
    if (!Number.isInteger(index) || index < 0
      || !Number.isInteger(total) || total < 1 || total > MAX_CHUNKS || index >= total) {
      return no('x-chunk-index / x-total-chunks headers required', 400);
    }
    // FE sends x-filename URI-encoded so unicode names survive the
    // ASCII header channel (REQUESTS.md B3 → B2).
    let filename = req.get('x-filename') || 'video.mp4';
    try { filename = decodeURIComponent(filename); } catch {}
    req.sentinel = { sid, index, total, filename };
    next();
  },
  withRoom(chunkUpload.single('chunk'), { maxBytes: CHUNK_BYTES, refused: (req, err) => giveUp(req.sentinel.sid, err.message) }),
  async (req, res) => {
    if (!req.file) return error(res, 'Upload a file field named "chunk"', 400);
    const { sid, index, total, filename } = req.sentinel;
    // Another chunk may have finished or ended the upload while this one was on its way.
    const there = await files.run('uploaded', [sid]), session = getSession(sid);
    if (!takesChunks(session, there)) { await dropChunks(sid); return error(res, ENDED, 409); }
    if (there.bytes > SESSION_BYTES) { await giveUp(sid, TOO_LARGE); return refuse(res, 413, 'TOO_LARGE', TOO_LARGE); }
    if (session.status === 'created') updateSession(sid, { status: 'uploading' });

    if (there.chunks >= total) {
      let sourcePath;
      joined.set(sid, true);
      try { sourcePath = await joining.run('assembleChunks', [sid, total, filename]); } catch (err) {
        joined.delete(sid);
        await giveUp(sid, err.message);
        throw err.code === 'ENOSPC' ? new NoRoom() : err;
      }
      // Stays known: a part that looked at the disk before this moment must not count as one of a new upload.
      if (sourcePath) joined.set(sid, false); else joined.delete(sid);
      if (!sourcePath) return error(res, 'Upload incomplete — missing chunks', 409);
      const videoUrl = `${publicBase(req)}/api/sentinel/sessions/${sid}/video`;
      logger.info(`[sentinel] source assembled sid=${sid} (${total} chunks)`);
      return res.json({ assembled: true, videoUrl });
    }
    res.json({ received: index });
  },
];

// ─── GET /sentinel/sessions/:id/video ────────────────────────────

export const getSessionVideo = (req, res) => {
  const sid = safeSid(req.params.id);
  if (!sid) return error(res, 'Bad session id', 400);
  const filePath = findSourceFile(sid);
  if (!filePath) return error(res, 'Source video not found', 404);
  const ext = path.extname(filePath).toLowerCase();
  streamWithRange(req, res, filePath, VIDEO_TYPES[ext] || 'video/mp4');
};

// ─── POST /sentinel/sessions/:id/start ───────────────────────────
// Auth matches the session mode (route runs maybeVault). Access rules
// (contract §12) enforced here, not trusted from the body: a non-vault
// session never gets face recognition.

export const postStart = async (req, res) => {
  const sid = safeSid(req.params.id);
  if (!sid) return error(res, 'Bad session id', 400);
  const session = getSession(sid);
  if (!session || session.status === 'deleted') return error(res, 'Session not found', 404);
  if (session.mode === 'live' && !req.vault) return needVault(res);
  if (!mayRun(req, session)) return notYours(req, res, NOT_YOURS);

  const body = req.body || {};
  const preset = PRESETS.has(body.preset) ? body.preset : session.preset;
  const budgetMs = normalizeBudget(body.budgetMs ?? session.budget_ms);
  const detect = normalizeDetect(body.detect ?? parseJson(session.detect, null));
  const rawCustom = body.custom && typeof body.custom === 'object' ? body.custom : {};
  const custom = {
    labels: Array.isArray(rawCustom.labels)
      ? rawCustom.labels
          .filter(l => typeof l === 'string' && l.trim())
          .map(l => l.trim().slice(0, 64))
          .slice(0, 1000)
      : [],
    everything: !!rawCustom.everything,
  };
  const vaulted = !!session.vault;

  let faces = [];
  if (vaulted) {
    faces = Array.isArray(body.faces) && body.faces.length
      ? body.faces
          .filter(f => f && typeof f === 'object')
          .map(f => ({ id: String(f.id || ''), name: String(f.name || ''), urls: Array.isArray(f.urls) ? f.urls : [] }))
      : listFaces().map(f => ({ id: f.id, name: f.name, urls: parseJson(f.photo_urls, []) }));
  } else {
    detect.faces = false;
  }

  updateSession(sid, { preset, budget_ms: budgetMs, detect: JSON.stringify(detect) });

  if (session.mode === 'upload') {
    const sourcePath = findSourceFile(sid);
    if (!sourcePath) return error(res, 'Source video not uploaded yet', 400);
    const videoUrl = `${publicBase(req)}/api/sentinel/sessions/${sid}/video`;
    // Started twice, by two presses or a repeat: it is in the line already.
    if (['queued', 'processing'].includes(session.status)) return res.json({ ok: true });
    place(req, 'live', () => session);
    const published = await startWatching(session, {
      sessionId: sid, mode: 'upload', preset, budgetMs, detect, custom, videoUrl, faces, vault: vaulted,
    });
    if (!published) return error(res, 'Queue unavailable — try again shortly', 503);
    tryWakeWorker({ reason: 'sentinel-upload', sessionId: sid }).catch(() => {});
    logger.info(`[sentinel] upload job queued sid=${sid} preset=${preset}`);
    return res.json({ ok: true });
  }

  if (!isWorkerOnline()) {
    return res.status(503).json({ error: 'worker offline' });
  }
  place(req, 'live', () => session);
  sendToWorker({
    t: 'start', sid, mode: 'live', preset, budgetMs, detect, custom, faces, vault: vaulted,
  });
  updateSession(sid, { status: 'live', started_at: new Date().toISOString() });
  logger.info(`[sentinel] live session started sid=${sid} preset=${preset}`);
  res.json({ ok: true });
};

// ─── POST /sentinel/sessions/:id/stop ────────────────────────────

export const postStop = (req, res) => {
  const sid = safeSid(req.params.id);
  if (!sid) return error(res, 'Bad session id', 400);
  const session = getSession(sid);
  if (!session) return error(res, 'Session not found', 404);
  if (!mayRun(req, session)) return notYours(req, res, NOT_YOURS);
  sendToWorker({ t: 'stop', sid });
  res.json({ ok: true });
};

// ─── GET / DELETE /sentinel/sessions/:id ─────────────────────────

export const getSessionById = (req, res) => {
  const sid = safeSid(req.params.id);
  if (!sid) return error(res, 'Bad session id', 400);
  const session = getSession(sid);
  if (!session) return error(res, 'Session not found', 404);
  res.json(sessionJson(req.vault ? session : openRow(session)));
};

export const deleteSessionById = async (req, res) => {
  const sid = safeSid(req.params.id);
  if (!sid) return error(res, 'Bad session id', 400);
  const session = getSession(sid);
  if (!session) return error(res, 'Session not found', 404);
  if (!mayDelete(req, session)) return notYours(req, res, NOT_YOURS);

  for (const rec of listRecordingsBySession(sid)) {
    await destroyRecordingAssets(rec);
    deleteRecording(rec.id);
  }
  await joining.run('removeSessionFiles', [sid]); joined.delete(sid);
  deleteSession(sid);
  logger.info(`[sentinel] session deleted ${sid}`);
  res.json({ ok: true });
};

// ─── Recordings ──────────────────────────────────────────────────

// The list gives ids and addresses of videos away: those of everybody to the vault, to
// a browser its own (`scope` says which it is). Without a key the list is empty and not
// a 401: the page would ask every visitor for the vault password.
export const getRecordings = (req, res) => {
  const { limit, offset } = req.query;
  res.json(req.vault ? { ...listRecordings({ limit, offset }), scope: 'all' } : { ...listRecordings({ limit, offset, maker: keyOf(req) }), scope: 'mine' });
};

export const getRecordingById = (req, res) => {
  const id = safeSid(req.params.id);
  if (!id) return error(res, 'Bad recording id', 400);
  const rec = getRecording(id);
  if (!rec) return error(res, 'Recording not found', 404);
  // `mine`: this browser may delete it, also without the vault.
  res.json({ ...rec, mine: isOwn(req, getSession(rec.session_id)) });
};

export const deleteRecordingById = async (req, res) => {
  const id = safeSid(req.params.id);
  if (!id) return error(res, 'Bad recording id', 400);
  const rec = getRecording(id);
  if (!rec) return error(res, 'Recording not found', 404);
  if (!mayDelete(req, getSession(rec.session_id))) return notYours(req, res, NOT_YOURS);
  await destroyRecordingAssets(rec);
  deleteRecording(id);
  logger.info(`[sentinel] recording deleted ${id}`);
  res.json({ ok: true });
};

// ─── Faces (Vault) ───────────────────────────────────────────────
// Photos stored on local disk under uploads/sentinel/faces/ with uuid
// filenames and served by getFacePhoto. That GET stays public because
// the GPU worker fetches the URLs at session start without any auth —
// the uuid filename is the capability.

const faceStorage = roomStorage({
  destination: (_req, _file, cb) => cb(null, FACES_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, `${crypto.randomUUID()}${IMAGE_EXTS.has(ext) ? ext : '.jpg'}`);
  },
});
const faceUpload = multer({
  storage: faceStorage,
  limits: { fileSize: 20 * 1024 * 1024, files: 3 },
});
export const facesUploadMiddleware = withRoom(faceUpload.array('photos', 3), { message: 'The server has no room for new pictures right now. Your pictures were not saved.' });

export const postFaces = (req, res) => {
  const files = req.files || [];
  const name = String(req.body?.name || '').trim().slice(0, 80);
  if (!files.length) return error(res, 'Upload 1-3 image files in field "photos"', 400);
  if (!name) {
    for (const f of files) { try { fs.unlinkSync(f.path); } catch {} }
    return error(res, 'Field "name" is required', 400);
  }
  const base = publicBase(req);
  const urls = files.map(f => `${base}/api/sentinel/faces/photo/${f.filename}`);
  const row = createFace({ name, photoUrls: urls });
  logger.info(`[sentinel] face enrolled "${name}" (${urls.length} photos)`);
  res.json({ id: row.id, name, urls });
};

export const getFaces = (_req, res) => {
  const items = listFaces().map(f => ({
    id: f.id,
    name: f.name,
    urls: parseJson(f.photo_urls, []),
    created_at: f.created_at,
  }));
  res.json({ items });
};

export const getFacePhoto = (req, res) => {
  const raw = String(req.params.file || '');
  if (!/^[a-f0-9-]{36}\.[a-z]+$/i.test(raw)) return error(res, 'Bad photo id', 400);
  const ext = path.extname(raw).toLowerCase();
  if (!IMAGE_EXTS.has(ext)) return error(res, 'Unsupported extension', 400);
  const filePath = path.join(FACES_DIR, raw);
  if (!fs.existsSync(filePath)) return error(res, 'Photo not found', 404);
  res.setHeader('Content-Type', IMAGE_TYPES[ext]);
  res.setHeader('Cache-Control', 'private, max-age=86400');
  fs.createReadStream(filePath).pipe(res);
};

export const deleteFaceById = (req, res) => {
  const id = safeSid(req.params.id);
  if (!id) return error(res, 'Bad face id', 400);
  const row = getFace(id);
  if (!row) return error(res, 'Face not found', 404);
  for (const url of parseJson(row.photo_urls, [])) {
    const file = path.basename(String(url));
    if (/^[a-f0-9-]{36}\.[a-z]+$/i.test(file)) {
      try { fs.unlinkSync(path.join(FACES_DIR, file)); } catch {}
    }
  }
  deleteFace(id);
  logger.info(`[sentinel] face deleted ${id}`);
  res.json({ ok: true });
};

// ─── GET /sentinel/status ────────────────────────────────────────

export const getStatus = (_req, res) => {
  res.json({ workerOnline: isWorkerOnline() });
};

// ─── PATCH /sentinel/worker/sessions/:id (HMAC) ──────────────────
// No HMAC scheme existed for gpuWorker callbacks (they use a bearer
// token), so this defines one on the same shared secret:
//   x-timestamp: ms epoch, ±5 min window
//   x-signature: hex(HMAC-SHA256(`${sessionId}:${x-timestamp}`, GPU_WORKER_TOKEN))
// Documented in sentinel/REQUESTS.md for the worker agent.

const HMAC_WINDOW_MS = 5 * 60 * 1000;

export const requireWorkerHmac = (req, res, next) => {
  if (!GPU_WORKER_TOKEN) return error(res, 'Worker callbacks disabled (GPU_WORKER_TOKEN unset)', 503);
  const sid = safeSid(req.params.id);
  if (!sid) return error(res, 'Bad session id', 400);
  const ts = String(req.get('x-timestamp') || '');
  const sig = String(req.get('x-signature') || '');
  const tsNum = parseInt(ts, 10);
  if (!Number.isFinite(tsNum) || Math.abs(Date.now() - tsNum) > HMAC_WINDOW_MS) {
    return error(res, 'Stale or missing x-timestamp', 401);
  }
  const expected = crypto.createHmac('sha256', GPU_WORKER_TOKEN)
    .update(`${sid}:${ts}`).digest('hex');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return error(res, 'Invalid signature', 401);
  }
  next();
};

const WORKER_STATUSES = new Set(['queued', 'processing', 'live', 'done', 'error']);

export const patchWorkerSession = (req, res) => {
  const sid = safeSid(req.params.id);
  const session = getSession(sid);
  if (!session) return error(res, 'Session not found', 404);

  // A new field needs its name in `keeps` too: services/limits/bodies.js
  const { status, error: errMsg, recording, attempt: said } = req.body || {};
  if (!WORKER_STATUSES.has(status)) return error(res, 'Invalid status', 400);

  const patch = { status };
  if (errMsg != null) patch.error = String(errMsg).slice(0, 800);
  const now = new Date().toISOString();
  if ((status === 'processing' || status === 'live') && !session.started_at) patch.started_at = now;
  if (status === 'done' || status === 'error') patch.ended_at = now;

  let recordingRow = null;
  const write = () => {
    updateSession(sid, patch);
    if (status !== 'done' || !recording || typeof recording !== 'object') return;
    recordingRow = insertRecording({
      sessionId: sid,
      rawUrl: recording.rawUrl,
      annotatedUrl: recording.annotatedUrl,
      eventsUrl: recording.eventsUrl,
      rawPublicId: recording.rawPublicId,
      annotatedPublicId: recording.annotatedPublicId,
      eventsPublicId: recording.eventsPublicId,
      stats: recording.stats || {},
    });
  };
  // A result counts once: told twice, it would leave two recordings (services/queues).
  const ends = status === 'done' || status === 'error', attempt = Number.isInteger(said) && said > 0 ? said : null;
  const counts = session.mode !== 'upload' ? session.status !== 'done' || !ends
    : ends ? settle('live', sid, { attempt, state: status === 'done' ? 'finished' : 'failed', error: patch.error ?? null }, write).taken
      : status === 'queued' || alive('live', sid, attempt, write);
  if (!counts) return res.json({ ok: true, taken: false, over: true, recordingId: listRecordingsBySession(sid)[0]?.id || null });
  if (session.mode !== 'upload') write();
  logger.info(`[sentinel] worker patch sid=${sid} → ${status}${recordingRow ? ` (recording ${recordingRow.id})` : ''}`);
  res.json({ ok: true, recordingId: recordingRow?.id || null });
};
