// Jobs nobody will finish any more. The public libraries leave them out, so an
// old failure never stands where a finished result belongs. Nothing is deleted:
// the vault, a filter by status and the job's own page still show them.

const HOUR = 3_600_000;
const KEEP = {
  failed: 24 * HOUR,          // long enough for its owner to read the reason
  processing: 24 * HOUR,      // no render takes that long, its worker is gone
  queued: 7 * 24 * HOUR,      // the home GPU can be off for some days
};

const before = (status, now) => new Date(now - KEEP[status]).toISOString();

/** True for a failed, stuck or forgotten job. */
export const isLeftover = (job, now = Date.now()) => Object.hasOwn(KEEP, job.status) && String(job.createdAt) < before(job.status, now);

/** The same rule as a WHERE part. createdAt is an ISO string, so text order is time order. */
export function noLeftovers(now = Date.now()) {
  const states = Object.keys(KEEP);
  return {
    sql: `NOT (${states.map((s) => `(status = '${s}' AND createdAt < @${s}Before)`).join(' OR ')})`,
    params: Object.fromEntries(states.map((s) => [`${s}Before`, before(s, now)])),
  };
}
