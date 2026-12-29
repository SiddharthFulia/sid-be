// Jobs nobody will finish any more. The public libraries leave them out, so an
// old failure never stands where a finished result belongs. Jobs that still
// claim to wait or to run are also removed, once an hour (crons/oldJobsSweeper.js).
// Failed ones stay: the vault, a filter by status and their own page show why.
//
// The clock runs from the last sign of life, not from the request: a job that
// waited three days for the home GPU and starts now is not a leftover.

const HOUR = 3_600_000;
const KEEP = {
  failed: 24 * HOUR,          // long enough for its owner to read the reason
  processing: 24 * HOUR,      // no render takes that long, its worker is gone
  queued: 7 * 24 * HOUR,      // the home GPU can be off for some days
};
const LAST_SIGN = 'COALESCE(completedAt, startedAt, createdAt)';

const before = (status, now) => new Date(now - KEEP[status]).toISOString();

// Times are ISO strings, so text order is time order. Anything that doesn't look
// like one is left alone: a number of milliseconds would look ancient. Its type
// says nothing, a TEXT column turns the number into text.
const ISO = /^20\d\d-\d\d-\d\dT/;
const IS_ISO = `${LAST_SIGN} GLOB '20[0-9][0-9]-[0-9][0-9]-[0-9][0-9]T*'`;

/** True for a failed, stuck or forgotten job. */
export const isLeftover = (job, now = Date.now()) => {
  const last = job.completedAt ?? job.startedAt ?? job.createdAt;
  return Object.hasOwn(KEEP, job.status) && ISO.test(last) && last < before(job.status, now);
};

const rule = (states, now) => ({
  sql: `(${IS_ISO} AND (${states.map((s) => `(status = '${s}' AND ${LAST_SIGN} < @${s}Before)`).join(' OR ')}))`,
  params: Object.fromEntries(states.map((s) => [`${s}Before`, before(s, now)])),
});

/** The same rule as a WHERE part. */
export function noLeftovers(now = Date.now()) {
  const { sql, params } = rule(Object.keys(KEEP), now);
  return { sql: `NOT ${sql}`, params };
}

// Table, its key, and the column that holds the result.
const QUEUES = [
  ['jobs', 'videoId', 'videoUrl'],
  ['enhanced_images', 'imageId', 'outputUrl'],
  ['mesh_jobs', 'jobId', 'glbUrl'],
  ['lipsync_jobs', 'jobId', 'outputUrl'],
  ['audio_jobs', 'jobId', 'outputUrl'],
  ['deepfake_jobs', 'jobId', 'outputUrl'],
];

/** Removes old jobs that still claim to wait or run. Returns the removed ids per table. */
export function removeOldQueued(db, now = Date.now()) {
  const { sql, params } = rule(['queued', 'processing'], now);
  const gone = {};
  for (const [table, key, result] of QUEUES) {
    const ids = db.prepare(`DELETE FROM ${table} WHERE ${result} IS NULL AND ${sql} RETURNING ${key} AS id`).all(params).map((r) => r.id);
    if (ids.length) gone[table] = ids;
  }
  return gone;
}
