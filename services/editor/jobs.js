// The queue between the API and the worker: rows in SQLite with a lease. It needs
// no broker, survives a restart of either side, and a job whose worker died is
// picked up again when its lease runs out.

import { db } from './schema.js';
import { RUN } from './config.js';

const addStmt = db.prepare('INSERT INTO editor_jobs (lane, kind, refId, createdAt) VALUES (@lane, @kind, @refId, @now) ON CONFLICT (kind, refId) DO NOTHING');
const LANES = { render: 'render', toolbox: 'toolbox' };
export function enqueue(kind, refId, now = Date.now()) {
  addStmt.run({ lane: LANES[kind] || 'media', kind, refId, now });
  onWork();
}
export const cancelJobs = (refId) => db.prepare('DELETE FROM editor_jobs WHERE refId = ?').run(refId);

// Only one job per lane at a time, on the whole server. Uploads over 100 MB wait
// until the smaller ones are ready. A job of the toolbox (services/toolbox) starts
// only when the editor has nothing to do.
const claimStmt = db.prepare(`
  UPDATE editor_jobs SET status = 'running', owner = @owner, attempt = attempt + 1, leaseUntil = @now + @lease
  WHERE jobId = (SELECT jobId FROM editor_jobs WHERE lane = @lane AND leaseUntil <= @now
      ORDER BY kind = 'process' AND COALESCE((SELECT bytes FROM editor_media WHERE mediaId = refId), 0) > 100000000, jobId LIMIT 1)
    AND NOT EXISTS (SELECT 1 FROM editor_jobs WHERE lane = @lane AND status = 'running' AND leaseUntil > @now)
    AND (@lane != 'toolbox' OR NOT EXISTS (SELECT 1 FROM editor_jobs WHERE lane != 'toolbox'))
  RETURNING *`);
export const claim = (lane, owner, now = Date.now()) => claimStmt.get({ lane, owner, now, lease: RUN.leaseMs }) || null;

/** False when the job is gone or somebody else has it. */
export const renew = (job, now = Date.now()) => db.prepare('UPDATE editor_jobs SET leaseUntil = ? WHERE jobId = ? AND owner = ?').run(now + RUN.leaseMs, job.jobId, job.owner).changes === 1;
/** Hands a job back unfinished, without counting the attempt (a deploy is not the job's fault). */
export const release = (job) => db.prepare("UPDATE editor_jobs SET status = 'queued', owner = NULL, leaseUntil = 0, attempt = attempt - 1 WHERE jobId = ? AND owner = ?").run(job.jobId, job.owner);
/** Puts a job back for another try after a mishap. */
export const retry = (job, afterMs = 5_000, now = Date.now()) => db.prepare("UPDATE editor_jobs SET status = 'queued', owner = NULL, leaseUntil = ? WHERE jobId = ? AND owner = ?").run(now + afterMs, job.jobId, job.owner);
/** Everything a worker had that was ended in the middle. Only for one that knows the other is gone. The attempt counts. */
export const freeAll = () => db.prepare("UPDATE editor_jobs SET status = 'queued', owner = NULL, leaseUntil = 0 WHERE status = 'running'").run();
export const finish = (job) => db.prepare('DELETE FROM editor_jobs WHERE jobId = ? AND owner = ?').run(job.jobId, job.owner);

export const waiting = () => db.prepare('SELECT COUNT(*) AS n FROM editor_jobs').get().n;
/** 1 = next. A job of the toolbox also waits for everything the editor has to do. */
export const positionOf = (refId, kind = 'render') => {
  const row = db.prepare('SELECT jobId, lane, status FROM editor_jobs WHERE refId = ? AND kind = ?').get(refId, kind);
  return row && row.status === 'queued' ? db.prepare("SELECT COUNT(*) AS n FROM editor_jobs WHERE (lane = @lane AND jobId < @jobId) OR (@lane = 'toolbox' AND lane != 'toolbox')").get(row).n + 1 : 0;
};

// ── Is a worker running? ───────────────────────────────────────

const beatStmt = db.prepare("INSERT INTO editor_state (name, at) VALUES ('worker', ?) ON CONFLICT (name) DO UPDATE SET at = excluded.at");
export const workerBeat = (now = Date.now()) => beatStmt.run(now);
export const workerGone = () => db.prepare("DELETE FROM editor_state WHERE name = 'worker'").run();
export const workerOnline = (now = Date.now()) => (db.prepare("SELECT at FROM editor_state WHERE name = 'worker'").get()?.at || 0) > now - 45_000;

// The API can start a worker of its own on a developer's machine (devWorker.js).
let onWork = () => {};
export const whenWorkArrives = (fn) => { onWork = fn; };
