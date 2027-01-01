// The thread that writes what nobody waits for (threads.js). Every piece is short, because while one connection writes
// the others can't, and the API is one of them.

import path from 'node:path';
import Database from 'better-sqlite3';

const db = new Database(path.join(process.cwd(), 'data', 'sid.db'), { fileMustExist: true });
db.pragma('synchronous = NORMAL');
db.pragma('foreign_keys = ON');
db.pragma('wal_autocheckpoint = 0');

// ── The write-ahead log ─────────────────────────────────────────
// What is written goes to the end of the log, which takes no time. Two things wait for the disk: to put the log into the
// file, which keeps nobody from writing, and to begin the log anew afterwards. That second one does whoever writes next, and
// while he waits, for 5 to 30 ms, all others who want to write wait for him. So both happen here, when nobody is being
// answered. If that doesn't come, the log goes into the file all the same, but it isn't begun anew: a reader that still
// stands in it keeps everybody from that.
const ENOUGH = 400, MUCH = 10_000, TOO_LONG = 30_000;       // pages of 4 KB: 1.6, 40 and 120 MB
const pages = (how) => { const [now] = db.pragma(`wal_checkpoint(${how})`); return { log: now.log, open: now.log - Math.max(0, now.checkpointed) }; };
let reader = null;
const letGo = () => { if (reader?.inTransaction) reader.exec('COMMIT'); };
function stand() {
  reader ??= new Database(db.name, { readonly: true, fileMustExist: true });
  reader.exec('BEGIN');
  reader.prepare('SELECT 1 FROM sqlite_master LIMIT 1').get();
}
/** Begins the log anew, when all of it is in the file. The number written is the one that stands there already. */
const anew = () => db.pragma(`user_version = ${db.pragma('user_version', { simple: true })}`);

/** `quiet`: nobody is being answered. Gives the number of pages that are not in the file yet. */
export function log({ quiet = true } = {}) {
  const now = pages('NOOP'), calm = quiet || now.log >= TOO_LONG;
  if (calm ? now.log < ENOUGH : now.open < MUCH) return now.open;
  letGo();
  if (!calm) stand();
  const { open } = pages('PASSIVE');
  if (calm && !open) anew();
  return open;
}

/** Nothing of what was deleted is left in the log: true. False when somebody still reads in it, then later again. */
export function cutLog() {
  letGo();
  // TRUNCATE keeps the others from writing until it is done. So it comes only when all is in the file, and waits for nobody.
  if (pages('PASSIVE').open || pages('NOOP').open) return false;
  db.pragma('busy_timeout = 0');
  let busy = 1;
  try { [{ busy }] = db.pragma('wal_checkpoint(TRUNCATE)'); } finally { db.pragma('busy_timeout = 5000'); }
  if (busy) return false;
  anew();
  return true;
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

// ── The limits (services/swarm/rateLimit.js) ────────────────────
let count = null;
/** `rows`: by how much each counter has grown, or shrunk, since the last time. */
export function rates(rows) {
  count ??= db.transaction((list, one) => { for (const row of list) one.run(row); });
  count.immediate(rows, db.prepare(`INSERT INTO swarm_rate (bucket, count, expiresAt) VALUES (@bucket, @cost, @expiresAt)
    ON CONFLICT(bucket) DO UPDATE SET count = count + excluded.count`));
}

/** One statement with large values, for which the API would wait. */
export const run = (sql, values) => { const { changes } = db.prepare(sql).run(values); return changes; };

/** The same with a file that came in pieces, as `@file`. */
export function runWithFile(sql, values, pieces) {
  const file = pieces.length === 1 ? pieces[0] : Buffer.concat(pieces);
  pieces.length = 0;
  return run(sql, { ...values, file });
}

export const end = () => { reader?.close(); db.close(); };
