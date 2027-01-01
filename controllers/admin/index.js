// Vault-gated admin dashboard endpoints. Every handler here sits behind
// requireVault at the route level — only the password-holder can read
// server stats, db stats, queue depths, or worker heartbeats.
//
//   GET  /api/admin/server-stats   — CPU / RAM / load / uptime
//   GET  /api/admin/db-stats       — sqlite file size + per-table row counts + the copies of it
//   GET  /api/admin/disk-stats     — room on the disk, our own data, last measurement of the rest
//   POST /api/admin/disk-stats/measure — measures the rest of the disk
//   GET  /api/admin/queues         — RabbitMQ queue depths via channel.checkQueue
//   GET  /api/admin/workers        — worker_heartbeats table (if it exists)
//   POST /api/admin/queues/purge   — channel.purgeQueue(name) for one whitelisted queue
//
// All RabbitMQ calls open a short-lived connection + channel on demand and
// close them cleanly in a finally — we don't reuse the long-lived publisher
// channel from messageQueue.js so a checkQueue/purge bug can't corrupt the
// production publish lane.

import os from 'os';
import fsp from 'fs/promises';
import path from 'path';
import amqplib from 'amqplib';
import { success, error } from '../../helpers/res_helper.js';
import logger from '../../helpers/logger.js';
import { db } from '../../services/aiVideo/db.js';
import { getAllWorkerStatuses, isWorkerOnline } from '../../services/aiVideo/jobStore.js';
import { listTables } from '../../services/admin/dbExplorer.js';
import { listAllQueues } from '../../services/rabbitmq/managementApi.js';
import { diskUsage, room } from '../../services/admin/diskUsage.js';
import { ownerFigures } from '../../services/dbCopies/index.js';

// Whitelist of purgeable queues. Discovery for /admin/queues is dynamic
// via the management API — this list only bounds the /queues/purge action
// so a vault-holder can't nuke arbitrary broker queues by typing a name.
const KNOWN_QUEUES = [
  'video_fast_queue',
  'video_quality_queue',
  'video_failed_queue',
  'image_enhance_queue',
  'image_failed_queue',
  'lipsync_queue',
  'audio_queue',
  'mesh_queue',
  'deepfake_queue',
  'yt_queue',
  'room_queue',
  'ml_queue', 'ml_failed_queue',
  'keep_alive',
  'keep_alive_failed_queue',
  'agent_runs',
  'agent_runs_retry',
  'agent_runs_failed_queue',
];

// ─── Server stats ───────────────────────────────────────────────
// All values come from the `os` stdlib — no shelling out. uptime is the
// process uptime (seconds since BE started), not OS uptime, so a PM2
// restart shows up here immediately.
export const getServerStats = async (_req, res) => {
  try {
    const memTotal = os.totalmem();
    const memFree = os.freemem();
    const memUsed = memTotal - memFree;
    const memTotalMB = Math.round(memTotal / (1024 * 1024));
    const memFreeMB = Math.round(memFree / (1024 * 1024));
    const memUsedPercent = memTotal > 0 ? Math.round((memUsed / memTotal) * 1000) / 10 : 0;
    return success(res, {
      uptime: process.uptime(),
      loadAvg: os.loadavg(),
      cpuCount: os.cpus().length,
      memTotalMB,
      memFreeMB,
      memUsedPercent,
      platform: os.platform(),
      arch: os.arch(),
      hostname: os.hostname(),
    });
  } catch (err) {
    logger.error('admin getServerStats failed', err.message);
    return error(res, err.message, 500);
  }
};

// ─── DB stats ───────────────────────────────────────────────────
// PRAGMA page_count * page_size = total sqlite file size on disk. Row counts
// come from the live schema (cached 30s), so new tables show up by themselves.
// `copies` says how the server's own copies are doing (services/dbCopies).
export const getDbStats = async (_req, res) => {
  try {
    let sizeBytes = 0;
    try {
      const pageCount = db.pragma('page_count', { simple: true });
      const pageSize = db.pragma('page_size', { simple: true });
      sizeBytes = Number(pageCount) * Number(pageSize);
    } catch (e) {
      logger.warn('admin db page_count/page_size failed', e.message);
    }

    const tables = listTables().map(({ name, rowCount }) => ({ name, rows: rowCount }));
    return success(res, { sizeBytes, tables, copies: ownerFigures() });
  } catch (err) {
    logger.error('admin getDbStats failed', err.message);
    return error(res, err.message, 500);
  }
};

// ─── Queue stats (RabbitMQ) ─────────────────────────────────────
// Discovers every queue via the CloudAMQP management HTTP API instead of
// walking a hardcoded whitelist. Faster (one HTTPS call vs N checkQueue
// round-trips), and new queues (keep_alive, room_queue, yt_queue, …) show
// up automatically the moment they're asserted on the broker.
//
// Query params:
//   ?page=1              1-based page number (default 1)
//   ?pageSize=20         items per page (default 20, max 100)
//   ?q=video             substring filter on queue name (case-insensitive)
//   ?sort=messages|name  sort key (default: messages desc, then name asc)
//
// Response: { configured, total, page, pageSize, queues: [ … ] }
//
// The management API result is cached 5s so the FE poll loop doesn't
// hammer CloudAMQP.
export const getQueueStats = async (req, res) => {
  const result = await listAllQueues();
  if (result.configured === false) {
    return success(res, { configured: false, total: 0, page: 1, pageSize: 20, queues: [] });
  }

  const q = String(req.query?.q || '').trim().toLowerCase();
  const sort = String(req.query?.sort || 'messages');
  const pageSize = clamp(Number(req.query?.pageSize) || 20, 1, 100);
  const page     = Math.max(1, Number(req.query?.page) || 1);

  let queues = result.queues || [];
  if (q) queues = queues.filter(row => row.name.toLowerCase().includes(q));

  // Sort. "messages" (default) puts busy queues first — you're usually
  // looking at the dashboard because something's backed up. "name" is the
  // stable-alphabetical fallback.
  queues = [...queues].sort((a, b) => {
    if (sort === 'name') return a.name.localeCompare(b.name);
    if (b.messageCount !== a.messageCount) return b.messageCount - a.messageCount;
    return a.name.localeCompare(b.name);
  });

  const total = queues.length;
  const start = (page - 1) * pageSize;
  const paged = queues.slice(start, start + pageSize);

  return success(res, {
    configured: true,
    total,
    page,
    pageSize,
    queues: paged,
    error: result.error || null,
  });
};

function clamp(n, min, max) {
  if (!Number.isFinite(n)) return min;
  return Math.min(Math.max(n, min), max);
}

// ─── Worker heartbeats ──────────────────────────────────────────
// Worker heartbeats live in data/gpu-worker-status.json (written by
// /api/gpu-worker/register + every /next-job poll). We flatten the
// per-role map into a list for the FE and tack on a derived `status`
// (online | stale) from the lastSeenAt age.
export const getWorkers = async (_req, res) => {
  try {
    const map = await getAllWorkerStatuses();
    const rows = Object.entries(map).map(([role, entry]) => ({
      id:         entry?.workerId || role,
      role:       entry?.role || role,
      lastSeenAt: entry?.lastSeenAt || null,
      status:     isWorkerOnline(entry) ? 'online' : 'stale',
    }));
    return success(res, { workers: rows });
  } catch (err) {
    logger.error('admin getWorkers failed', err.message);
    return error(res, err.message, 500);
  }
};

// ─── Activity timeseries (per-table daily counts) ───────────────
// Powers the "Visualize" tab on the /settings dashboard. For each
// known table that has a `createdAt` column, runs a GROUP BY date()
// query for the last N days (default 14). Each per-table query is
// wrapped in its own try/catch so a missing table or missing column
// doesn't kill the whole response — we just skip it.
//
//   GET /api/admin/activity?days=14
//
// Returns: { days, series: [{ table, points: [{ day, n }, ...] }, ...] }
export const getActivityTimeseries = async (req, res) => {
  try {
    const rawDays = parseInt(req.query?.days, 10);
    const days = Number.isFinite(rawDays) && rawDays > 0 && rawDays <= 365 ? rawDays : 14;

    // Tables that have a createdAt column (per the brief). cinema_projects,
    // games_players and chat_conversations are excluded — only the
    // user-activity-bearing tables ship.
    const ACTIVITY_TABLES = [
      'jobs',
      'videos',
      'enhanced_images',
      'lipsync_jobs',
      'audio_jobs',
      'mesh_jobs',
      'deepfake_jobs',
      'chess_games',
      'chess_matches',
      'games_scores',
      'play_matches',
      'scoreboard_lines',
      'chat_messages',
    ];

    const series = [];
    for (const table of ACTIVITY_TABLES) {
      try {
        const rows = db.prepare(
          `SELECT date(createdAt) AS day, COUNT(*) AS n
           FROM ${table}
           WHERE createdAt >= date('now', '-' || ? || ' days')
           GROUP BY day
           ORDER BY day ASC`,
        ).all(days);
        const points = (rows || []).map(r => ({
          day: String(r.day || ''),
          n:   Number(r.n || 0),
        })).filter(p => p.day);
        series.push({ table, points });
      } catch {
        // Table missing, or createdAt not present — skip silently.
      }
    }
    return success(res, { days, series });
  } catch (err) {
    logger.error('admin getActivityTimeseries failed', err.message);
    return error(res, err.message, 500);
  }
};

// ─── Disk stats ─────────────────────────────────────────────────
// What lives on this filesystem and how much room is left? We expose:
//   1) Filesystem totals via fs.statfs (Node 18.15+). On Windows this can
//      throw — fallback returns null totals so the FE skips the header.
//   2) Per-bucket sizes — walk the well-known data folders and sum file
//      bytes. Buckets are the lanes that actually persist binaries:
//        • sqlite     : data/sid.db (+ -wal / -shm)
//        • combined   : data/combined-videos/  (ffmpeg-concat outputs)
//        • ytdl       : data/yt-downloads/     (yt-dlp / Cobalt downloads)
//        • copies     : data/copies/           (the server's own copies of the database)
//        • workersJSON: small status JSONs (tokens, gpu-worker-status)
//   3) Aggregate row counts that map to "what's in the DB" — chess games,
//      meshes, videos, audio, lipsync, deepfake, cinema projects.
//   4) `usage`: the last measurement of the whole disk, or null in it. That
//      takes minutes, so it only starts with POST /admin/disk-stats/measure.
//
// Symlinks are not followed (avoid loops). Hidden/dot files are counted.
// Errors on individual entries are ignored so one bad symlink doesn't
// nuke the whole report.
const BUCKET_DEFS = [
  { id: 'combined',    label: 'Combined videos',  rel: 'data/combined-videos',  emoji: '🎬' },
  { id: 'ytdl',        label: 'YouTube downloads', rel: 'data/yt-downloads',    emoji: '📼' },
  { id: 'copies',      label: 'Copies of the database', rel: 'data/copies' },
];

async function walkSize(dirPath) {
  let total = 0, files = 0;
  try {
    const entries = await fsp.readdir(dirPath, { withFileTypes: true });
    for (const ent of entries) {
      if (ent.isSymbolicLink()) continue;
      const full = path.join(dirPath, ent.name);
      if (ent.isDirectory()) {
        const sub = await walkSize(full);
        total += sub.total; files += sub.files;
      } else if (ent.isFile()) {
        try {
          const st = await fsp.stat(full);
          total += st.size; files += 1;
        } catch {}
      }
    }
  } catch {}
  return { total, files };
}

export const getDiskStats = async (_req, res) => {
  try {
    const ROOT = process.cwd();
    const DATA_DIR = path.join(ROOT, 'data');

    // Filesystem totals.
    let disk = null;
    try {
      disk = await room(DATA_DIR);
    } catch (e) {
      logger.warn('admin disk statfs failed', e.message);
    }

    // SQLite — main db plus WAL & SHM if present.
    const sqliteFiles = ['sid.db', 'sid.db-wal', 'sid.db-shm'];
    let sqliteSize = 0, sqliteCount = 0;
    for (const fname of sqliteFiles) {
      try {
        const st = await fsp.stat(path.join(DATA_DIR, fname));
        if (st.isFile()) { sqliteSize += st.size; sqliteCount += 1 }
      } catch {}
    }

    const buckets = [{
      id: 'sqlite', label: 'SQLite database', emoji: '💾',
      path: 'data/sid.db', sizeBytes: sqliteSize, fileCount: sqliteCount,
    }];

    // Walk the binary lanes.
    for (const def of BUCKET_DEFS) {
      const abs = path.join(ROOT, def.rel);
      const w = await walkSize(abs);
      buckets.push({
        id: def.id, label: def.label, emoji: def.emoji,
        path: def.rel, sizeBytes: w.total, fileCount: w.files,
      });
    }

    // Loose JSON state files under data/ (everything not already counted).
    let other = 0, otherCount = 0;
    try {
      const entries = await fsp.readdir(DATA_DIR, { withFileTypes: true });
      const known = new Set(['sid.db', 'sid.db-wal', 'sid.db-shm', 'combined-videos', 'yt-downloads', 'copies']);
      for (const ent of entries) {
        if (known.has(ent.name)) continue
        const full = path.join(DATA_DIR, ent.name);
        if (ent.isFile()) {
          try { const st = await fsp.stat(full); other += st.size; otherCount += 1 } catch {}
        } else if (ent.isDirectory()) {
          const w = await walkSize(full); other += w.total; otherCount += w.files;
        }
      }
    } catch {}
    buckets.push({
      id: 'other', label: 'Everything else in the data folder',  emoji: '📦',
      path: 'data/', sizeBytes: other, fileCount: otherCount,
    });

    // Mesh GLBs live as a BLOB column on `mesh_jobs` (not on Cloudinary,
    // not on disk). Surface their total + count separately so the user
    // sees the cost of the in-DB-storage choice without having to
    // mental-math from the raw sqlite file size.
    try {
      const meshAgg = db.prepare(
        `SELECT COUNT(*) AS n, COALESCE(SUM(LENGTH(glbBlob)), 0) AS total
           FROM mesh_jobs WHERE glbBlob IS NOT NULL`
      ).get();
      buckets.push({
        id: 'mesh_blobs',
        label: 'Mesh GLB BLOBs',
        emoji: '🧊',
        path: 'mesh_jobs.glbBlob',
        sizeBytes: Number(meshAgg?.total || 0),
        fileCount: Number(meshAgg?.n || 0),
      });
    } catch {
      // Column doesn't exist yet on older DB files — skip silently.
    }

    // Per-domain row counts that the user mentally maps to "size".
    const domainTables = [
      { id: 'chess_games',     label: 'Chess games (PGN)',  table: 'chess_games' },
      { id: 'chess_matches',   label: 'Live chess matches', table: 'chess_matches' },
      { id: 'videos',          label: 'Generated videos',   table: 'videos' },
      { id: 'enhanced_images', label: 'Enhanced images',    table: 'enhanced_images' },
      { id: 'mesh_jobs',       label: 'Mesh jobs',          table: 'mesh_jobs' },
      { id: 'lipsync_jobs',    label: 'Lipsync jobs',       table: 'lipsync_jobs' },
      { id: 'audio_jobs',      label: 'Audio jobs',         table: 'audio_jobs' },
      { id: 'cinema_projects', label: 'Cinema projects',    table: 'cinema_projects' },
      { id: 'deepfake_jobs',   label: 'Deepfake jobs',      table: 'deepfake_jobs' },
      { id: 'chat_messages',   label: 'Chat messages',      table: 'chat_messages' },
    ];
    const domains = [];
    for (const d of domainTables) {
      try {
        const row = db.prepare(`SELECT COUNT(*) AS n FROM ${d.table}`).get();
        domains.push({ ...d, rows: Number(row?.n || 0) });
      } catch {
        // Table missing on older DBs — skip.
      }
    }

    // The mesh files are part of the database file, which is counted already.
    const tracked = buckets.reduce((s, b) => s + (b.id === 'mesh_blobs' ? 0 : b.sizeBytes), 0);
    return success(res, { disk, buckets, trackedBytes: tracked, domains, usage: diskUsage.usage() });
  } catch (err) {
    logger.error('admin getDiskStats failed', err.message);
    return error(res, err.message, 500);
  }
};

// Starts a measurement and answers at once; disk-stats has the result when it is
// done. Body: { again: true } to measure although the last one is still fresh.
export const postMeasureDisk = (req, res) => success(res, diskUsage.measure({ again: req.body?.again === true }));

// ─── Mesh-job stats (Visualize tab "Mesh details" card) ────────
// Vault-gated, same as everything else here. Returns:
//   - byStatus : { queued, processing, completed, failed }
//   - byModel  : { shap-e, tripo, trellis, trellis-v2, hunyuan3d }
//   - blob     : { count, totalBytes, avgBytes, maxBytes } — only rows
//                with a non-null glbBlob count toward these aggregates
//   - recent   : last 10 rows (jobId / model / status / prompt / bytes
//                / createdAt) — chunky cols stripped so the payload
//                stays small even with 100 entries
export const getMeshStats = (_req, res) => {
  try {
    const statusRows = db.prepare(
      `SELECT status, COUNT(*) AS n FROM mesh_jobs GROUP BY status`
    ).all();
    const byStatus = {};
    for (const row of statusRows) byStatus[row.status || 'unknown'] = Number(row.n || 0);

    const modelRows = db.prepare(
      `SELECT model, COUNT(*) AS n FROM mesh_jobs GROUP BY model`
    ).all();
    const byModel = {};
    for (const row of modelRows) byModel[row.model || 'unknown'] = Number(row.n || 0);

    let blob = { count: 0, totalBytes: 0, avgBytes: 0, maxBytes: 0 };
    try {
      const blobAgg = db.prepare(
        `SELECT COUNT(*) AS count,
                COALESCE(SUM(LENGTH(glbBlob)), 0) AS total,
                COALESCE(MAX(LENGTH(glbBlob)), 0) AS max
           FROM mesh_jobs WHERE glbBlob IS NOT NULL`
      ).get();
      const count = Number(blobAgg?.count || 0);
      const total = Number(blobAgg?.total || 0);
      blob = {
        count,
        totalBytes: total,
        avgBytes:   count ? Math.round(total / count) : 0,
        maxBytes:   Number(blobAgg?.max || 0),
      };
    } catch {
      // glbBlob column not present yet on older DBs — leave zeros.
    }

    const recent = db.prepare(
      `SELECT jobId, model, status, prompt,
              bytes, meshQuality, textureQuality, polygonTarget,
              createdAt, completedAt
         FROM mesh_jobs ORDER BY createdAt DESC LIMIT 10`
    ).all();

    return success(res, { byStatus, byModel, blob, recent });
  } catch (err) {
    logger.error('admin getMeshStats failed', err.message);
    return error(res, err.message, 500);
  }
};

// ─── Purge a single queue ───────────────────────────────────────
// Whitelisted queue names only — body { queue }. Returns the count of
// messages discarded so the FE can confirm.
export const postPurgeQueue = async (req, res) => {
  const url = process.env.RABBITMQ_URL || '';
  if (!url) return error(res, 'RabbitMQ not configured', 503);

  const { queue } = req.body || {};
  if (!queue || typeof queue !== 'string') {
    return error(res, 'queue (string) is required', 400);
  }
  if (!KNOWN_QUEUES.includes(queue)) {
    return error(res, `queue must be one of: ${KNOWN_QUEUES.join(', ')}`, 400);
  }

  let connection = null;
  let channel = null;
  try {
    connection = await amqplib.connect(url, { heartbeat: 15 });
    channel = await connection.createChannel();
    channel.on('error', () => {});
    const result = await channel.purgeQueue(queue);
    return success(res, { purged: result.messageCount, queue });
  } catch (err) {
    logger.error('admin postPurgeQueue failed', err.message);
    return error(res, err.message, 503);
  } finally {
    try { if (channel) await channel.close(); } catch {}
    try { if (connection) await connection.close(); } catch {}
  }
};


// ─── Cloudinary management (§74) ────────────────────────────────
// Vault-gated endpoints for the Settings → Cloudinary tab. Lets the
// user see free-tier usage + browse + bulk-delete assets so the 25GB
// storage / 25GB monthly bandwidth cap doesn't bite mid-render. The
// Cloudinary admin API is RATE-LIMITED on the free tier (~500 calls/h)
// so the FE pages aggressively (default 30/page) and we cache the
// /usage response for 60s.

import { v2 as cloudinary } from 'cloudinary';
let _cloudinaryConfigured = false;
function _ensureCloudinary() {
  if (_cloudinaryConfigured) return;
  if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    throw new Error('Cloudinary is not configured on this server.');
  }
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key:    process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure:     true,
  });
  _cloudinaryConfigured = true;
}

// The SDK's Admin API rejects with `{ error: { message } }`, not an Error.
const _cloudinaryError = (err) => err?.error?.message || err?.message || 'Cloudinary request failed.';

let _usageCache = { ts: 0, value: null };
const USAGE_CACHE_MS = 60 * 1000;

// GET /api/admin/cloudinary/usage
// Returns plan info, storage used, bandwidth used, credits remaining.
// Cached 60s to avoid burning admin-API quota on poll cycles.
export const getCloudinaryUsage = async (req, res) => {
  try {
    _ensureCloudinary();
    const now = Date.now();
    if (_usageCache.value && (now - _usageCache.ts) < USAGE_CACHE_MS) {
      return success(res, { ..._usageCache.value, cached: true, cacheAgeSec: Math.round((now - _usageCache.ts) / 1000) });
    }
    const u = await cloudinary.api.usage();
    // Cloudinary returns a verbose shape. Strip to the bits we want.
    const compact = {
      plan: u?.plan || null,
      lastUpdated: u?.last_updated || null,
      objects:     u?.objects?.usage      ?? 0,
      bandwidth:   { used: u?.bandwidth?.usage ?? 0, limit: u?.bandwidth?.limit ?? null },
      storage:     { used: u?.storage?.usage   ?? 0, limit: u?.storage?.limit   ?? null },
      requests:    u?.requests || 0,
      resources:   u?.resources || 0,
      derived:     u?.derived_resources || 0,
      transformations: u?.transformations?.usage || 0,
      credits:     { used: u?.credits?.usage  ?? null, limit: u?.credits?.limit ?? null },
    };
    _usageCache = { ts: now, value: compact };
    return success(res, { ...compact, cached: false });
  } catch (err) {
    logger.error('cloudinary usage failed', _cloudinaryError(err));
    return error(res, _cloudinaryError(err), 502);
  }
};

// GET /api/admin/cloudinary/resources?type=video|image|raw&prefix=&max=&next=
// Lists assets in the configured folder (or a prefix). Returns the
// items + next_cursor for pagination. Free tier rate-limit-aware:
// default max=30 per request.
export const getCloudinaryResources = async (req, res) => {
  try {
    _ensureCloudinary();
    const resource_type = (req.query.type || 'video').toLowerCase();
    if (!['video', 'image', 'raw'].includes(resource_type)) {
      return error(res, "type must be 'video' | 'image' | 'raw'", 400);
    }
    const prefix = req.query.prefix || 'ai-videos';
    const max_results = Math.min(Math.max(parseInt(req.query.max, 10) || 30, 1), 100);
    const next_cursor = req.query.next || undefined;
    const r = await cloudinary.api.resources({
      type: 'upload',
      resource_type,
      prefix,
      max_results,
      next_cursor,
    });
    // Compact each row — strip the verbose Cloudinary fields.
    const items = (r?.resources || []).map(it => ({
      publicId:  it.public_id,
      format:    it.format,
      type:      it.resource_type,
      bytes:     it.bytes,
      width:     it.width,
      height:    it.height,
      duration:  it.duration || null,
      createdAt: it.created_at,
      url:       it.secure_url,
    }));
    return success(res, { items, nextCursor: r?.next_cursor || null, prefix, resourceType: resource_type });
  } catch (err) {
    logger.error('cloudinary list failed', _cloudinaryError(err));
    return error(res, _cloudinaryError(err), 502);
  }
};

// POST /api/admin/cloudinary/delete  { publicIds: [...], resourceType: 'video' | 'image' }
// Bulk delete. Cloudinary's delete_resources accepts up to 100 per
// call; we cap our endpoint at 50 to keep latency reasonable.
export const postCloudinaryDelete = async (req, res) => {
  try {
    _ensureCloudinary();
    const { publicIds, resourceType = 'video' } = req.body || {};
    if (!Array.isArray(publicIds) || publicIds.length === 0) {
      return error(res, 'publicIds array is required', 400);
    }
    if (publicIds.length > 50) return error(res, 'max 50 per call', 400);
    if (!['video', 'image', 'raw'].includes(resourceType)) {
      return error(res, "resourceType must be 'video' | 'image' | 'raw'", 400);
    }
    const r = await cloudinary.api.delete_resources(publicIds, { resource_type: resourceType, type: 'upload' });
    // Invalidate the usage cache so the next poll reflects the freed space.
    _usageCache = { ts: 0, value: null };
    return success(res, {
      deleted:    r?.deleted || {},
      notFound:   Object.entries(r?.deleted || {}).filter(([_, v]) => v === 'not_found').map(([k]) => k),
      partial:    r?.partial || false,
      rateLimit:  r?.rate_limit_remaining || null,
    });
  } catch (err) {
    logger.error('cloudinary delete failed', _cloudinaryError(err));
    return error(res, _cloudinaryError(err), 502);
  }
};
