// Per-endpoint API usage metrics — hourly aggregates in SQLite.
//
// Wraps every `/api/*` route via one Express middleware. Records:
//   - calls        : total requests observed
//   - errors       : responses with statusCode >= 400
//   - cache_hits   : responses that set `X-Cache-Hit: 1`
//   - latency_sum  : ms sum (divide by calls for avg)
//   - latency_max  : ms max (rough proxy for p95 without percentile tables)
//   - status_501   : count of "auth-not-configured" / "not implemented" replies
//
// Storage strategy — hourly buckets, not per-request. If we logged every
// request the row count would grow at ~1M/day; with hourly buckets the
// same volume shrinks to ~5k rows/day (endpoints × 24) and stays
// aggregatable indefinitely. Rows keyed on (endpoint, hour_bucket) with a
// UNIQUE constraint so that what is new can be added in a single statement.
//
// Counting happens in memory. Every few seconds what has come together goes to
// the table in one piece, in a thread (services/database/threads.js), because a
// write waits for the disk now and then and nobody is to wait with it. An
// orderly end writes the rest down (flushMetrics); a crash loses these seconds.
//
// Failure isolation — the whole recording path is wrapped in try/catch, and
// what couldn't be written stays in memory for the next time. Nothing here is
// on the request's critical path. The questions to the table are in usage.js.

import { db } from '../aiVideo/db.js';
import logger from '../../helpers/logger.js';
import { UNKNOWN, endpointOf } from '../apiCatalog/names.js';
import { answering, writing } from '../database/threads.js';
import { counted } from './live.js';

// ── Schema (created lazily on first import) ────────────────────────
// idempotent — safe to re-run every boot. Matches the DDL in the task brief.
db.exec(`
  CREATE TABLE IF NOT EXISTS api_metrics (
    id INTEGER PRIMARY KEY,
    endpoint TEXT NOT NULL,
    category TEXT NOT NULL,
    hour_bucket INTEGER NOT NULL,
    calls INTEGER NOT NULL DEFAULT 0,
    errors INTEGER NOT NULL DEFAULT 0,
    cache_hits INTEGER NOT NULL DEFAULT 0,
    latency_sum_ms INTEGER NOT NULL DEFAULT 0,
    latency_max_ms INTEGER NOT NULL DEFAULT 0,
    status_501 INTEGER NOT NULL DEFAULT 0,
    UNIQUE(endpoint, hour_bucket)
  );
  CREATE INDEX IF NOT EXISTS idx_api_metrics_hour ON api_metrics(hour_bucket DESC);
  CREATE INDEX IF NOT EXISTS idx_api_metrics_endpoint ON api_metrics(endpoint, hour_bucket DESC);
`);

const HOUR_MS = 60 * 60 * 1000;

// Given a URL like '/api/osint/tool/ipwho/8.8.8.8', return 'osint'.
// Falls back to 'unknown' when we can't parse. First segment after /api/.
function categoryFromUrl(url) {
  try {
    const clean = String(url || '').split('?')[0];
    const parts = clean.split('/').filter(Boolean);
    // Express strips /api before it reaches routes, but Express-5 mounts
    // report the full path via req.originalUrl. Handle both.
    if (parts[0] === 'api') parts.shift();
    return (parts[0] || 'unknown').toLowerCase();
  } catch {
    return 'unknown';
  }
}

// ── What isn't in the table yet ─────────────────────────────────────
const EVERY = 5000;                 // ms
let waiting = new Map(), timer = null, going = null;

function gather(row) {
  const key = `${row.hour_bucket} ${row.endpoint}`, one = waiting.get(key);
  if (!one) waiting.set(key, row);
  else {
    for (const what of ['calls', 'errors', 'cache_hits', 'latency_sum_ms', 'status_501']) one[what] += row[what];
    one.latency_max_ms = Math.max(one.latency_max_ms, row.latency_max_ms);
  }
  timer ??= setTimeout(flushMetrics, EVERY).unref();
}

/** Writes down what has come together. Never fails: what can't be written now is there for the next time. */
export async function flushMetrics() {
  while (going) await going;
  clearTimeout(timer); timer = null;
  if (!waiting.size) return;
  const rows = [...waiting.values()];
  waiting = new Map();
  going = writing.run('metrics', [rows], { longest: 30_000 }).catch((err) => { logger.warn(`The counts of the API are written down later: ${err.code ?? err.message}`); rows.forEach(gather); });
  await going;
  going = null;
}

/**
 * Express middleware — attaches a `finish` listener to res that records
 * one metrics row per response. Safe to mount before any body parser (it
 * doesn't touch the body); the brief mounts it AFTER body parsers so
 * request timing includes parse latency, which is what we want.
 */
export function apiMetricsMiddleware(req, res, next) {
  // Only track /api/* — static-file responses and health probes we care
  // about live under /api anyway.
  if (!req.originalUrl?.startsWith('/api/')) return next();

  const start = Date.now();
  answering();
  // For the last 60 minutes (live.js), also when the visitor left before the end. A stream
  // stays open as long as somebody listens, so its time says nothing about the server.
  res.on('close', () => {
    answering();
    try {
      const isStream = String(res.getHeader('Content-Type') || '').startsWith('text/event-stream');
      counted(req.method, endpointOf(req), res.statusCode, isStream ? null : Date.now() - start);
    } catch (err) { logger.warn(`live count failed: ${err.message}`); }
  });
  res.on('finish', () => {
    try {
      const endpoint = endpointOf(req);
      const category = endpoint === UNKNOWN ? 'unknown' : categoryFromUrl(req.originalUrl);
      const latency  = Date.now() - start;
      const status   = res.statusCode || 0;
      const cacheHit = res.getHeader?.('X-Cache-Hit');
      const hourBucket = Math.floor(Date.now() / HOUR_MS) * HOUR_MS;

      gather({
        endpoint, category, hour_bucket: hourBucket, calls: 1, errors: status >= 400 ? 1 : 0, cache_hits: String(cacheHit || '') === '1' ? 1 : 0,
        latency_sum_ms: latency, latency_max_ms: latency, status_501: status === 501 ? 1 : 0,
      });
    } catch (err) {
      // Never surface — this is best-effort telemetry.
      try { logger.warn?.(`apiMetrics record failed: ${err.message}`); } catch {}
    }
  });
  next();
}
