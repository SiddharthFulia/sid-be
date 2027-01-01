// yt-dl runner — backed by Cobalt (api.cobalt.tools).
//
// Why Cobalt instead of yt-dlp directly: YouTube blocks datacenter IPs
// (Oracle ARM, AWS, GCP) with "Sign in to confirm you're not a bot"
// regardless of cookies, because the cookie + IP shape doesn't match
// a residential browser session. Cobalt's infrastructure routes
// extraction through residential pools + rotating accounts that they
// maintain, so a single POST to their API returns a tunnel URL we can
// stream. No cookies, no proxies, no headless-Chrome on our side.
// MIT-licensed; we can self-host later (github.com/imputnet/cobalt)
// if the public instance flakes.
//
// Env overrides:
//   COBALT_API_URL  — defaults to https://api.cobalt.tools
//   COBALT_API_KEY  — set if your instance requires `Authorization`

import fs from 'fs';
import path from 'path';
import { Readable, Transform } from 'stream';
import { pipeline } from 'stream/promises';
import { halfOf } from '../../helpers/half.js';
import logger from '../../helpers/logger.js';
import { db } from '../aiVideo/db.js';
import { getJob, updateJob } from './store.js';
import { ending } from '../care/work/atwork.js';
import { begin, define } from '../care/work/long.js';
import { NoRoom, holdRoom } from '../diskRoom.js';

export const NO_ROOM = 'The server has no room for new downloads right now. Your file was not saved.';

const COBALT_API_URL = (process.env.COBALT_API_URL || 'https://api.cobalt.tools').replace(/\/+$/, '');
const COBALT_API_KEY = process.env.COBALT_API_KEY || null;
const MAX_CONCURRENT = 3;

const ROOT = process.cwd();
export const DOWNLOADS_DIR = path.join(ROOT, 'data', 'yt-downloads');
fs.mkdirSync(DOWNLOADS_DIR, { recursive: true });

// Same URL validator the old runner used so the controller doesn't have
// to change.
const YT_URL_RE = /^(https?:\/\/)?(www\.|m\.)?(youtube\.com|youtu\.be)\/.+/i;
export const isValidYtUrl = (u) => typeof u === 'string' && YT_URL_RE.test(u.trim());

// Map our 6 quality knobs to Cobalt's enum strings.
const VIDEO_QUALITY_MAP = {
  '360':  '360',
  '720':  '720',
  '1080': '1080',
  'best': 'max',
};
const AUDIO_BITRATE_SET = new Set(['128', '192', '320']);

function buildCobaltBody({ url, format, quality }) {
  if (format === 'mp3') {
    return {
      url,
      downloadMode:  'audio',
      audioFormat:   'mp3',
      audioBitrate:  AUDIO_BITRATE_SET.has(quality) ? quality : '320',
      filenameStyle: 'pretty',
    };
  }
  return {
    url,
    downloadMode:        'auto',
    videoQuality:        VIDEO_QUALITY_MAP[quality] || '720',
    filenameStyle:       'pretty',
    youtubeVideoCodec:   'h264',         // h264 muxes into mp4 cleanly; av1/vp9 prefer mkv
  };
}

async function callCobalt(body, stop) {
  const headers = {
    'Content-Type': 'application/json',
    'Accept':       'application/json',
  };
  if (COBALT_API_KEY) headers['Authorization'] = `Api-Key ${COBALT_API_KEY}`;

  const res = await fetch(COBALT_API_URL + '/', {
    method:  'POST',
    headers,
    body:    JSON.stringify(body),
    signal:  AbortSignal.any([stop, AbortSignal.timeout(30_000)]),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    // The public instance dropped YouTube and wants a browser token.
    if (/auth\.jwt|service\.(unsupported|disabled)/i.test(text)) throw new Error('Cobalt no longer accepts YouTube links');
    throw new Error(`Cobalt API ${res.status}: ${text.slice(0, 240) || res.statusText}`);
  }
  const data = await res.json();
  if (data.status === 'error') {
    const code = data.error?.code || 'unknown';
    throw new Error(`Cobalt refused: ${code}`);
  }
  if (data.status === 'picker') {
    throw new Error('That URL returned a multi-track picker (likely a playlist) — submit a single video');
  }
  // Both 'tunnel' and 'redirect' give us a downloadable URL.
  if (!data.url) throw new Error('Cobalt returned no download URL');
  return { downloadUrl: data.url, filename: data.filename || null };
}

// Stream the Cobalt tunnel response straight into the final job file
// path, updating the progress column at most once per percentage point.
async function streamToDisk(downloadUrl, finalPath, jobId, progress, stop) {
  const res = await fetch(downloadUrl, { signal: AbortSignal.any([stop, AbortSignal.timeout(15 * 60_000)]) });
  if (!res.ok) throw new Error(`Tunnel HTTP ${res.status} ${res.statusText}`);
  const totalBytes = parseInt(res.headers.get('content-length') || '0', 10);

  const tmpPath = halfOf(finalPath);
  let received = 0;
  let lastPct = 0;
  const room = holdRoom(totalBytes, { message: NO_ROOM });
  const count = new Transform({ transform(part, _enc, done) {
    try { room.wrote(part.length); } catch (err) { return done(err); }
    received += part.length;
    const pct = totalBytes ? Math.floor((received / totalBytes) * 100) : 0;
    if (pct > lastPct) {
      lastPct = pct;
      updateJob(jobId, { progress: pct });
      progress(pct / 100);
    }
    done(null, part);
  } });
  try {
    await pipeline(Readable.fromWeb(res.body), count, fs.createWriteStream(tmpPath), { signal: stop });
  } catch (err) {
    fs.rmSync(tmpPath, { force: true });
    throw err.code === 'ENOSPC' ? new NoRoom(NO_ROOM) : err;
  } finally { room.release(); }
  fs.renameSync(tmpPath, finalPath);
  return received;
}

// Sanitise the filename Cobalt returns so it's safe on every FS we care
// about. We DON'T restrict to ASCII — Cobalt's 'pretty' style produces
// readable Unicode titles which we want to keep for the FE display.
// A name may have 255 bytes, and a letter of many languages has three, so it is cut by bytes.
export function safeFilename(name) {
  const plain = String(name || '').replace(/[/\\:*?"<>|\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim();
  const ending = plain.match(/(?<=.)\.[a-z0-9]{1,8}$/i)?.[0] ?? '';
  return Buffer.from(plain.slice(0, plain.length - ending.length)).subarray(0, 200).toString('utf8').replace(/\uFFFD+$/, '').trim() + ending;
}

const isOver = (row) => !row || row.status === 'completed' || row.status === 'failed';

async function download(job, progress, stop) {
  const { id } = job;
  updateJob(id, { status: 'processing', progress: 0 });
  logger.info(`cobalt start jobId=${id} fmt=${job.format} q=${job.quality}`);
  const { downloadUrl, filename } = await callCobalt(buildCobaltBody(job), stop);
  const cleanFilename = safeFilename(filename) || `yt-${id}.${job.format}`;
  // Prefix with jobId so concurrent jobs can't collide on the same name.
  const fileName = `${id}-${cleanFilename}`, filePath = path.join(DOWNLOADS_DIR, fileName);
  const fileSize = await streamToDisk(downloadUrl, filePath, id, progress, stop);
  updateJob(id, { status: 'completed', progress: 100, title: cleanFilename.replace(/\.[^.]+$/, ''), filePath, fileName, fileSize, completedAt: new Date().toISOString() });
  logger.info(`cobalt done jobId=${id} size=${fileSize} file=${fileName}`);
}

// Those at work in this process. No other program works for them, so there is none to end.
const running = new Map();
/** Its row is being deleted. */
export const stopDownload = (id) => running.get(String(id))?.abort();

// One download, from asking Cobalt to the finished file. After a restart it begins again by itself
// (services/care/work/long.js).
define('download', {
  over: (id) => isOver(getJob(id)),
  async run(id, _args, progress) {
    const stop = new AbortController();
    running.set(id, stop);
    try { await download(getJob(id), progress, stop.signal); } catch (err) { if (!stop.signal.aborted) throw err; } finally { running.delete(id); setImmediate(scheduleNext); }
  },
  fail: (id, message, err) => updateJob(id, { status: 'failed', error: message ?? (err.message || String(err)), completedAt: new Date().toISOString() }),
  // Only its own: what the PC downloads ('home') goes on there while this server restarts.
  unfinished: () => db.prepare(`SELECT id AS ref, createdAt FROM yt_jobs WHERE status = 'processing' AND COALESCE(worker, 'cobalt') = 'cobalt'`).all()
    .map(({ ref, createdAt }) => ({ ref: String(ref), args: null, at: Date.parse(createdAt) })),
});

// ─── Scheduler ─────────────────────────────────────────────────
// Picks the oldest queued job and starts it, as long as the count of 'processing' rows is below
// MAX_CONCURRENT. Called after creating a row, whenever one is over, and after a start of the server.
export function scheduleNext() {
  if (ending()) return;                    // the next process goes on with the line
  // Only count + pick rows the BE actually owns. 'home' rows are the
  // 5090 worker's responsibility — they live in RabbitMQ + the worker's
  // own process pool, not ours.
  const active = db
    .prepare(`SELECT COUNT(*) AS n FROM yt_jobs WHERE status = 'processing' AND COALESCE(worker, 'cobalt') = 'cobalt'`)
    .get().n;
  if (active >= MAX_CONCURRENT) return;
  const next = db
    .prepare(`SELECT id FROM yt_jobs
              WHERE status = 'queued'
                AND COALESCE(worker, 'cobalt') = 'cobalt'
              ORDER BY createdAt ASC LIMIT 1`)
    .get();
  if (next) begin('download', String(next.id));
}
