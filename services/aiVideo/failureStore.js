// Permanent-failure audit log. Every time a worker NACKs a job without
// requeue (Cloudinary upload broken, ComfyUI workflow rejected, etc.), the
// gpuWorker controller writes one row here. /api/ai-video/jobs lists them
// (status=failed), so the user can see "what jobs died and why".
//
// Decoupled from the `jobs` table so we keep the history even after the
// underlying job is cleaned up (e.g. by a future TTL job-eviction cron).

import { db } from './db.js';

const insertStmt = db.prepare(`INSERT INTO failures (
  videoId, originalProvider, workerRole, prompt, model, aspectRatio,
  resolution, duration, steps, imageUrl, error, attemptCount, workerId,
  failedAt, createdAt, durationMs, vault
) VALUES (
  @videoId, @originalProvider, @workerRole, @prompt, @model, @aspectRatio,
  @resolution, @duration, @steps, @imageUrl, @error, @attemptCount, @workerId,
  @failedAt, @createdAt, @durationMs, @vault
)`);

export function recordFailure({ job, error, workerId }) {
  if (!job?.videoId) return;
  const failedAt = new Date().toISOString();
  const created = job.createdAt ? new Date(job.createdAt).getTime() : null;
  insertStmt.run({
    videoId: job.videoId,
    originalProvider: job.originalProvider || job.provider || null,
    workerRole: job.provider || null,
    prompt: job.prompt ?? null,
    model: job.model ?? null,
    aspectRatio: job.aspectRatio ?? null,
    resolution: job.resolution ?? null,
    duration: job.duration ?? null,
    steps: job.steps ?? null,
    imageUrl: job.imageUrl ?? null,
    error: String(error || 'unknown error').slice(0, 4000),
    attemptCount: (job.attemptCount || 0) + 1,
    workerId: workerId || job.workerId || null,
    failedAt,
    createdAt: job.createdAt || null,
    durationMs: created ? Date.now() - created : null,
    vault: job.vault ? 1 : 0,
  });
}
