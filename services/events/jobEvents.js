// Job-lane SSE emitter — the single choke point between the SQLite job
// stores and the SSE hub. Every store calls emitJobUpdate() right after
// its DB write succeeds, so "DB updated → event fires" holds for every
// lane (image / mesh / lipsync / audio / deepfake / room / ytdl /
// cinema) without each controller having to remember to broadcast.
//
// The video lane is NOT routed through here — controllers/gpuWorker
// already broadcasts 'progress'/'complete'/'failed'/'requeued' itself
// (via storage.js updateInflightJob which is deliberately left
// uninstrumented) and double-firing would confuse the FE.
//
// Event-type mapping (SSE `event:` frame):
//   patch.status === 'completed' → 'complete'
//   patch.status === 'failed'    → 'failed'
//   anything else (queued / processing / analyzing / analyzed /
//   rendering / undefined)       → 'progress'
//
// Payload = what sseHub.js lets out of the patch: how far the job is, and none
// of its contents. The FE treats events as "something changed, refetch".
//
// emitJobUpdate NEVER throws: a broken SSE pipe must not fail a DB write.

import logger from '../../helpers/logger.js';
import { broadcastJobEvent } from './sseHub.js';

function eventTypeFor(status) {
  if (status === 'completed') return 'complete';
  if (status === 'failed') return 'failed';
  return 'progress';
}

/**
 * Broadcast a job's DB change to any SSE subscribers for that jobId.
 * Thin wrapper over broadcastJobEvent — maps patch.status to the SSE
 * event name. Safe to call unconditionally;
 * no subscribers → no-op, any internal error → warn + swallow.
 */
export function emitJobUpdate(jobId, patch) {
  try {
    if (jobId === undefined || jobId === null || jobId === '') return;
    const safePatch = patch && typeof patch === 'object' ? patch : {};
    broadcastJobEvent(String(jobId), eventTypeFor(safePatch.status), safePatch);
  } catch (err) {
    try {
      logger.warn(`jobEvents: emit failed for job=${jobId}: ${err?.message || err}`);
    } catch {
      console.warn('jobEvents: emit failed', err);
    }
  }
}
