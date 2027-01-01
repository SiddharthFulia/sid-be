// Inflight-job store, used by controllers/aiVideo and controllers/gpuWorker.
// Persisted in SQLite (services/aiVideo/db.js) for proper indexes,
// concurrent reads while a worker streams /job-progress updates, and
// O(log n) status lookups instead of O(n) full-file rewrites.

import { randomUUID } from 'crypto';
import { db, jobToRow, rowToJob } from './db.js';

export function newVideoId() {
  return `vid_${Date.now()}_${randomUUID().slice(0, 8)}`;
}

const insertStmt = db.prepare(`INSERT INTO jobs (
  videoId, provider, originalProvider, status, prompt, model, duration,
  resolution, aspectRatio, steps, style, audio, imageUrl, generateCaption,
  attemptCount, createdAt, startedAt, completedAt, videoUrl, caption, error,
  workerId, estimatedSeconds, progressMessage, progressStep, progressTotal, logs,
  withMusic, musicPrompt, seed, motionStrength, negativePrompt, continuityFrameTime
) VALUES (
  @videoId, @provider, @originalProvider, @status, @prompt, @model, @duration,
  @resolution, @aspectRatio, @steps, @style, @audio, @imageUrl, @generateCaption,
  @attemptCount, @createdAt, @startedAt, @completedAt, @videoUrl, @caption, @error,
  @workerId, @estimatedSeconds, @progressMessage, @progressStep, @progressTotal, @logs,
  @withMusic, @musicPrompt, @seed, @motionStrength, @negativePrompt, @continuityFrameTime
)`);

const selectStmt   = db.prepare('SELECT * FROM jobs WHERE videoId = ?');
const deleteStmt   = db.prepare('DELETE FROM jobs WHERE videoId = ?');
const listAllStmt  = db.prepare('SELECT * FROM jobs ORDER BY createdAt DESC LIMIT 200');
const nextRoleStmt = db.prepare(
  "SELECT * FROM jobs WHERE provider = ? AND status = 'queued' ORDER BY createdAt ASC LIMIT 1"
);

const COLUMN_SET = new Set([
  'videoId', 'provider', 'originalProvider', 'status', 'prompt', 'model',
  'duration', 'resolution', 'aspectRatio', 'steps', 'style', 'audio',
  'imageUrl', 'generateCaption', 'attemptCount', 'createdAt', 'startedAt',
  'completedAt', 'videoUrl', 'caption', 'error', 'workerId',
  'estimatedSeconds', 'progressMessage', 'progressStep', 'progressTotal',
  'logs', 'withMusic', 'musicPrompt', 'vault', 'seed', 'motionStrength',
  'negativePrompt', 'continuityFrameTime',
]);

/** At once, so that it can be one step with something else (a transaction). */
export function addInflightJob(jobData) {
  const job = {
    videoId: newVideoId(),
    status: 'queued',
    attemptCount: 0,
    createdAt: new Date().toISOString(),
    startedAt: null,
    completedAt: null,
    videoUrl: null,
    caption: null,
    error: null,
    workerId: null,
    logs: [],
    ...jobData,
  };
  insertStmt.run(jobToRow(job));
  return job;
}
export const createInflightJob = async (jobData) => addInflightJob(jobData);

export async function getInflightJob(videoId) {
  return rowToJob(selectStmt.get(videoId));
}

/** At once, for what has to be one step with something else. */
export function updateJobNow(videoId, patch) {
  const existing = rowToJob(selectStmt.get(videoId));
  if (!existing) return null;
  // Build a dynamic UPDATE so we only touch the columns the caller mutated.
  // This keeps `logs` rewrites narrow and lets concurrent /job-progress
  // writers play nicely under WAL.
  const cols = Object.keys(patch).filter(k => COLUMN_SET.has(k));
  if (cols.length === 0) return existing;
  const merged = { ...existing, ...patch };
  const row = jobToRow(merged);
  const set = cols.map(c => `${c} = @${c}`).join(', ');
  const params = { videoId, ...Object.fromEntries(cols.map(c => [c, row[c]])) };
  db.prepare(`UPDATE jobs SET ${set} WHERE videoId = @videoId`).run(params);
  return rowToJob(selectStmt.get(videoId));
}

export const removeInflightNow = (videoId) => deleteStmt.run(videoId).changes > 0;
export const removeInflightJob = async (videoId) => removeInflightNow(videoId);

export const nextQueuedNow = (role) => rowToJob(nextRoleStmt.get(role));

export async function listInflightJobs() {
  return listAllStmt.all().map(rowToJob);
}

// Bulk vault toggle on inflight jobs (queued/processing). Returns rows updated.
export async function setInflightVault(ids, vault) {
  if (!Array.isArray(ids) || ids.length === 0) return 0;
  const v = vault ? 1 : 0;
  const placeholders = ids.map(() => '?').join(',');
  const stmt = db.prepare(`UPDATE jobs SET vault = ? WHERE videoId IN (${placeholders})`);
  return stmt.run(v, ...ids).changes;
}

// Bulk delete inflight jobs. Used by the Jobs / Queue UI when the user
// cancels a batch. Returns rows removed.
export async function removeInflightJobs(ids) {
  if (!Array.isArray(ids) || ids.length === 0) return 0;
  const stmt = db.prepare('DELETE FROM jobs WHERE videoId = ?');
  const tx = db.transaction((batch) => {
    let n = 0;
    for (const id of batch) n += stmt.run(id).changes;
    return n;
  });
  return tx(ids);
}
export const getNextQueuedForRole = async (role) => nextQueuedNow(role);
