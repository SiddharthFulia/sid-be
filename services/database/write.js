// The thread that writes what nobody waits for (threads.js). Every piece is short, because while one connection writes
// the others can't, and the API is one of them.

import path from 'node:path';
import Database from 'better-sqlite3';

const db = new Database(path.join(process.cwd(), 'data', 'sid.db'), { fileMustExist: true });
db.pragma('synchronous = NORMAL');
db.pragma('foreign_keys = ON');
db.pragma('wal_autocheckpoint = 0');

// ── The write-ahead log ─────────────────────────────────────────
const ENOUGH = 400;           // pages in the log, 1.6 MB; SQLite itself takes 1000

/** Puts what stands in the log into the file, as SQLite would, but here: it waits for the disk, twice. */
export function log({ most = ENOUGH } = {}) {
  const [now] = db.pragma('wal_checkpoint(NOOP)');
  if (now.log - Math.max(0, now.checkpointed) < most) return now.log;
  const [done] = db.pragma('wal_checkpoint(PASSIVE)');
  // All of it is in the file, so the next one who writes begins the log anew and waits for the disk once more. That is to
  // be this thread. The number written is the one that stands there already.
  if (done.checkpointed >= done.log) db.pragma(`user_version = ${db.pragma('user_version', { simple: true })}`);
  return done.log - done.checkpointed;
}

// ── Counting the calls ──────────────────────────────────────────
let add = null;
/** `rows`: what has come together since the last time, one row for an endpoint and an hour. */
export function metrics(rows) {
  add ??= db.transaction((list, one) => { for (const row of list) one.run(row); });
  add.immediate(rows, db.prepare(`
    INSERT INTO api_metrics (endpoint, category, hour_bucket, calls, errors, cache_hits, latency_sum_ms, latency_max_ms, status_501)
    VALUES (@endpoint, @category, @hour_bucket, @calls, @errors, @cache_hits, @latency_sum_ms, @latency_max_ms, @status_501)
    ON CONFLICT(endpoint, hour_bucket) DO UPDATE SET
      calls          = calls          + excluded.calls,
      errors         = errors         + excluded.errors,
      cache_hits     = cache_hits     + excluded.cache_hits,
      latency_sum_ms = latency_sum_ms + excluded.latency_sum_ms,
      latency_max_ms = MAX(latency_max_ms, excluded.latency_max_ms),
      status_501     = status_501     + excluded.status_501`));
}

/** One statement with large values, for which the API would wait. */
export const run = (sql, values) => { const { changes } = db.prepare(sql).run(values); return changes; };

/** The same with a file that came in pieces, as `@file`. */
export function runWithFile(sql, values, pieces) {
  const file = pieces.length === 1 ? pieces[0] : Buffer.concat(pieces);
  pieces.length = 0;
  return run(sql, { ...values, file });
}

export const end = () => db.close();
