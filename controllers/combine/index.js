// /api/combine/* — multi-video concatenation.
//
//   POST   /api/combine               { sources: [{videoId?|url?, title?}], title? }
//   GET    /api/combine/list?limit=
//   GET    /api/combine/status/:id    polls progress + final state
//   GET    /api/combine/file/:id      streamed download with Content-Disposition
//   DELETE /api/combine/:id           removes row + on-disk file
//
// :id is the long one of services/ffmpeg/filmId.js; a bare number needs the vault.
//
// ffmpeg runs inline as a child process via combineVideos(); for a
// portfolio-scale combine (≤8 clips, ~30s total) the in-process spawn
// is plenty. Heavy multi-renders should later move behind a queue.

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { success, error } from '../../helpers/res_helper.js';
import { isHalf } from '../../helpers/half.js';
import { refuse } from '../../helpers/refuse.js';
import { withoutPaths } from '../../helpers/withoutPaths.js';
import { listFor } from '../../services/auth/vaultOnly.js';
import { endingOf, roomStorage, withRoom, wrongKind } from '../../middlewares/uploads.js';
import { assertRoom } from '../../services/diskRoom.js';
import { sizeOf } from '../../services/editor/storage.js';
import { checkUrl } from '../../services/swarm/safeFetch.js';
import logger from '../../helpers/logger.js';
import { NO_ROOM } from '../../services/ffmpeg/combine.js';
import { startCombine } from '../../services/ffmpeg/combineJob.js';
import {
  createCombine, getCombine, listCombines, updateCombine, deleteCombine,
} from '../../services/ffmpeg/combineStore.js';
import { filmId, filmNumber } from '../../services/ffmpeg/filmId.js';
import { appendLog as appendJobLog } from '../../services/aiVideo/logStore.js';
import { db } from '../../services/aiVideo/db.js';
import { place } from '../../services/queues/keys.js';
import { ipHash } from '../../services/swarm/workspace.js';

// Local uploads land here so they can be fed straight to ffmpeg without
// a network round-trip. Cleaned by removeUpload (or never — these are
// small enough not to matter for now).
const ROOT = process.cwd();
const COMBINE_UPLOADS_DIR = path.join(ROOT, 'data', 'combine-uploads');
fs.mkdirSync(COMBINE_UPLOADS_DIR, { recursive: true });

// In-memory registry of uploaded files. Keyed by uploadId → absolute
// path on disk. Survives until the process restarts; uploads picked up
// by a subsequent combine become permanent under their combineJob row
// (the file is read once at combine time, output written elsewhere).
const uploadRegistry = new Map();

// Async existence probe — request handlers must not block the event loop
// on disk I/O (fs.existsSync/statSync stall every concurrent request
// while the kernel seeks). Startup-time sync calls lower in this file
// (mkdirSync / readdirSync) are fine — they run once before traffic.
const fileExists = (p) => fs.promises.access(p).then(() => true, () => false);

// Resolve a source-spec to a concrete URL the ffmpeg helper can fetch.
// videoId hits the `videos` table for its Cloudinary videoUrl. A bare
// url passes through. Also returns the source row's vault flag so the
// controller can OR them together for the resulting combine row.
async function resolveSource(spec, vault) {
  // Local paths come only from the ids below, never from the request.
  if (spec?.url) return { url: checkUrl(String(spec.url)).href, title: spec.title || null, vault: 0 };
  if (spec?.videoId) {
    const row = db.prepare(
      'SELECT videoId, videoUrl, prompt, vault FROM videos WHERE videoId = ?'
    ).get(spec.videoId);
    if (!row) throw new Error(`videoId ${spec.videoId} not found in library`);
    return {
      url: row.videoUrl,
      title: spec.title || row.prompt?.slice(0, 60) || row.videoId,
      vault: row.vault ? 1 : 0,
    };
  }
  // combineId — feed a previous combine's output back in as a source.
  // Lets users chain combines (e.g. combine A+B → that output + C).
  if (spec?.combineId) {
    const row = getCombine(filmNumber(spec.combineId, vault));
    if (!row || (row.vault && !vault)) throw new Error(`combineId ${spec.combineId} not found`);
    if (row.status !== 'completed') throw new Error(`combine ${spec.combineId} is ${row.status}, not completed`);
    if (!row.outputPath || !(await fileExists(row.outputPath))) {
      throw new Error(`combine ${spec.combineId} file no longer on disk`);
    }
    return {
      url: row.outputPath,   // local path — ffmpeg reads directly
      title: spec.title || row.title || `combine-${row.id}`,
      vault: row.vault ? 1 : 0,
    };
  }
  // uploadId — local file the user dragged in via POST /api/combine/upload.
  if (spec?.uploadId) {
    const localPath = uploadRegistry.get(spec.uploadId);
    if (!localPath || !(await fileExists(localPath))) {
      throw new Error(`uploadId ${spec.uploadId} not found (server restart?)`);
    }
    return {
      url: localPath,        // local path — bypass HTTP fetch
      title: spec.title || null,   // its name on the disk is its key
      vault: 0,
    };
  }
  throw new Error('source must have { videoId } or { url } or { combineId } or { uploadId }');
}

export const postCreate = async (req, res) => {
  try {
    const { sources, title } = req.body || {};
    if (!Array.isArray(sources) || sources.length < 2) {
      return error(res, 'sources must be an array of at least 2 videos', 400);
    }
    if (sources.length > 12) {
      return error(res, 'cap is 12 videos per combine (would take too long inline)', 400);
    }
    // Resolve every source up-front so we 400 early if a videoId is bad.
    let resolved;
    try { resolved = await Promise.all(sources.map((s) => resolveSource(s, !!req.vault))); }
    catch (err) { return error(res, err.message, 400); }

    // The film takes about as much as its parts. Those behind an address are counted when they come.
    try { assertRoom(resolved.reduce((n, r) => n + sizeOf(r.url), 0), { message: NO_ROOM }); }
    catch (err) { return refuse(res, err.status, err.code, err.message); }

    // Vault propagation — if ANY source is from the vault library, the
    // combined output inherits the flag and stays hidden from anonymous
    // viewers. Pasted URLs default to vault=0 (we can't know their origin).
    const inheritVault = resolved.some(r => r.vault) ? 1 : 0;
    const job = place(req, 'combine', () => createCombine({ sources: resolved, title, vault: inheritVault }));

    // The answer goes out at once with the jobId, the page asks /status/:id. After a restart
    // of the server the work begins again by itself (services/care/work/long.js).
    startCombine(job.id, ipHash(req));

    return success(res, { jobId: filmId(job.id), status: job.status });
  } catch (err) {
    logger.error('combine postCreate failed', err.message);
    return error(res, err.message);
  }
};

// POST /api/combine/:id/again: one press, for a film that did not work out. Its parts are in its row
// and the uploads stay on the disk. The same film under the same id, so the page goes on following it.
export const postAgain = (req, res) => {
  const row = getCombine(filmNumber(req.params.id, req.vault));
  if (!row || (row.vault && !req.vault)) return error(res, 'combine job not found', 404);
  if (row.status !== 'failed') return refuse(res, 409, 'NOT_FAILED', row.status === 'completed' ? 'This film is ready already.' : 'This film is being joined already.');
  if (db.prepare('SELECT 1 FROM cinema_renders WHERE combineJobId = ?').get(row.id)) return refuse(res, 409, 'PART_OF_A_FILM', 'This belongs to a film with several shots. Start it again on the page of that film.');
  if (row.sources.some(({ url }) => !/^https?:/i.test(url) && !fs.existsSync(url))) return refuse(res, 410, 'GONE', 'One of its videos is not on the server any more. Please add it again.');
  try { assertRoom(row.sources.reduce((n, { url }) => n + sizeOf(url), 0), { message: NO_ROOM }); } catch (err) { return refuse(res, err.status, err.code, err.message); }
  place(req, 'combine', () => { updateCombine(row.id, { status: 'queued', progress: 0, error: null, completedAt: null }); return row; });
  startCombine(row.id, ipHash(req));
  return success(res, { jobId: filmId(row.id), status: 'queued' });
};

export const getStatus = (req, res) => {
  const row = getCombine(filmNumber(req.params.id, req.vault));
  if (!row) return error(res, 'combine job not found', 404);
  // Vault-private rows are 404 to anonymous viewers — same shape as a
  // genuinely missing id so we don't leak existence.
  if (row.vault && !req.vault) return error(res, 'combine job not found', 404);
  // Where the film and its parts lie on the disk stays here.
  const { outputPath: _op, ...safe } = row;
  safe.id = filmId(row.id);
  safe.sources = row.sources.map(({ url, ...source }) => (/^https?:/i.test(url) ? { ...source, url } : source));
  if (row.error) safe.error = withoutPaths(row.error);
  return success(res, safe);
};

// Paginated list. Query: ?visibility=public|vault&status=&page=&pageSize=
// pageSize is clamped server-side to [1, 1000]; default 20.
// The list is for the vault: without it the answer is empty, whatever was asked
// for. The page follows the films of a browser by their ids (/combine/status).
export const getList = (req, res) => {
  const visibility = (req.query.visibility || 'public').toLowerCase();
  const wantsVault = visibility === 'vault' && req.vault;
  const status = typeof req.query.status === 'string' && req.query.status
    ? req.query.status
    : undefined;
  const page     = parseInt(req.query.page, 10)     || 1;
  const pageSize = parseInt(req.query.pageSize, 10) || 20;
  const result = listCombines({ vault: wantsVault ? 1 : 0, status, page, pageSize });
  result.items = result.items.map((row) => ({ ...row, id: filmId(row.id) }));
  return success(res, listFor(req, { ...result, visibility: wantsVault ? 'vault' : 'public' }));
};

// Auto-delete-on-first-download was REMOVED (2026-05-25) — it was a
// YT-DL-style privacy mirror that didn't fit the Combine + Cinema
// model. Combine outputs (especially Cinema renders) are deliverables
// the user wants to keep + re-download; nuking the file after the
// first save broke that. The file now persists until either:
//   • the user explicitly hits DELETE /api/combine/:id (removeJob), or
//   • a future sweeper cron evicts old rows (not wired yet).

// slugify — turn a free-text title into something safe for a
// Content-Disposition filename. Strips diacritics, lowercases, replaces
// runs of non-alphanumerics with a single hyphen, trims to 60 chars so
// browsers don't choke on a 200-char name. Falls back to the id when
// the title is empty or all the characters got stripped.
const slugify = (raw, id) => {
  if (!raw || typeof raw !== 'string') return `combined-${id}`;
  const cleaned = raw
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')   // strip accents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return cleaned ? `${cleaned}-${id}` : `combined-${id}`;
};

export const streamFile = async (req, res) => {
  const id  = filmNumber(req.params.id, req.vault);
  const row = getCombine(id);
  if (!row)                        return error(res, 'combine job not found', 404);
  if (row.vault && !req.vault)     return error(res, 'combine job not found', 404);
  if (row.status !== 'completed')  return error(res, `job is ${row.status}`, 400);
  if (!row.outputPath) {
    return error(res, 'file no longer on disk', 410);
  }

  // Async stat doubles as the existence check — identical 410 semantics
  // to the old existsSync + statSync pair, without blocking the loop.
  let stat;
  try { stat = await fs.promises.stat(row.outputPath); }
  catch { return error(res, 'file no longer on disk', 410); }
  const fileSize = stat.size;
  const range = req.headers.range;
  // Derive a meaningful filename from the row's title (Cinema renders
  // pass "Cinema · <master prompt>..." as the title when they create
  // the combine; ad-hoc Build-tab combines pass the user-typed title).
  // ID is appended so two downloads of the same title stay distinct.
  const safeName = `${slugify(row.title, id)}.mp4`;

  if (range) {
    const m = /bytes=(\d+)-(\d*)/.exec(range);
    const start = m ? parseInt(m[1], 10) : 0;
    const end   = m && m[2] ? Math.min(parseInt(m[2], 10), fileSize - 1) : fileSize - 1;
    if (start >= fileSize) { res.status(416).end(); return; }
    res.writeHead(206, {
      'Content-Range':   `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges':   'bytes',
      'Content-Length':  end - start + 1,
      'Content-Type':    'video/mp4',
      'Content-Disposition': `attachment; filename="${safeName}"`,
    });
    fs.createReadStream(row.outputPath, { start, end }).pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length':  fileSize,
      'Content-Type':    'video/mp4',
      'Content-Disposition': `attachment; filename="${safeName}"`,
      'Accept-Ranges':   'bytes',
    });
    // No auto-delete after the response finishes — combine outputs
    // are deliverables the user expects to be able to re-download.
    // See the note above slugify() for the long-form reason.
    fs.createReadStream(row.outputPath).pipe(res);
  }
};

export const removeJob = async (req, res) => {
  const id  = filmNumber(req.params.id, req.vault);
  const row = getCombine(id);
  if (!row) return error(res, 'combine job not found', 404);
  // Deleting a vault-private combine requires vault auth — same gate as
  // any other destructive op on a vault asset.
  if (row.vault && !req.vault) return error(res, 'combine job not found', 404);
  if (row.outputPath) {
    try { await fs.promises.unlink(row.outputPath); } catch {}
  }
  const ok = deleteCombine(id);
  return success(res, { ok });
};

// ── Upload endpoint ────────────────────────────────────────────────
// POST /api/combine/upload  (multipart: field name 'file')
// Stashes a user-supplied mp4 on disk + returns an uploadId the caller
// passes back inside the sources array on POST /api/combine. Files live
// under data/combine-uploads/ on the Oracle box so ffmpeg can read them
// directly without going back over HTTP.
const MAX_BYTES = 500 * 1024 * 1024;
const uploadStorage = roomStorage({
  destination: (_req, _file, cb) => cb(null, COMBINE_UPLOADS_DIR),
  filename: (req, file, cb) => {
    const uploadId = crypto.randomUUID();
    cb(null, `${uploadId}${endingOf(file.originalname, '.mp4')}`);
  },
});
const upload = multer({
  storage: uploadStorage,
  // 500 MB cap — typical AI-generated clips are well under this.
  // Bumped from 200 MB after user feedback that some hand-shot mp4s
  // were over the limit.
  limits: { fileSize: MAX_BYTES },
  fileFilter: (req, file, cb) => {
    // Permissive on content-type because browsers/iOS occasionally send
    // application/octet-stream for valid mp4s.
    const ok = /^video\//i.test(file.mimetype) || file.mimetype === 'application/octet-stream';
    if (!ok) return cb(wrongKind('That file is not a video. Only videos can be joined.'));
    cb(null, true);
  },
});

export const uploadMiddleware = withRoom(upload.single('file'), { maxBytes: MAX_BYTES });

export const postUpload = (req, res) => {
  try {
    if (!req.file) return error(res, 'No file uploaded (expected field "file")', 400);
    // multer wrote the file to disk with its random-UUID filename. The
    // uploadId is just the filename without extension so we can recover
    // it from registry lookups.
    const uploadId = path.basename(req.file.filename, path.extname(req.file.filename));
    uploadRegistry.set(uploadId, req.file.path);
    return success(res, {
      uploadId,
      name:     req.file.originalname,
      size:     req.file.size,
      mimetype: req.file.mimetype,
    });
  } catch (err) {
    logger.error('combine upload failed', err.message);
    return error(res, err.message);
  }
};

// Restore upload registry on startup by scanning the on-disk directory.
// Without this, every restart loses references to uploads that haven't
// been used in a combine yet.
try {
  const files = fs.readdirSync(COMBINE_UPLOADS_DIR);
  for (const f of files) {
    if (isHalf(f)) continue;
    const uploadId = path.basename(f, path.extname(f));
    uploadRegistry.set(uploadId, path.join(COMBINE_UPLOADS_DIR, f));
  }
  if (files.length) logger.info(`combine uploads · restored ${files.length} from disk`);
} catch (err) {
  logger.warn(`combine uploads · restore failed: ${err.message}`);
}
