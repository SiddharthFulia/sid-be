// Job-lane SSE emitter — the single choke point between the SQLite job
// stores and the SSE hub. Every store calls emitJobUpdate() right after
// its DB write succeeds, so "DB updated → event fires" holds for every
// lane (image / chat / mesh / lipsync / audio / deepfake / room / ytdl /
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
// Payload = the patch, sanitized: Buffers / typed arrays, base64 data
// URLs, and any field whose serialized size exceeds ~2KB are stripped so
// a 100MB glbBlob (or a 50k-char chat transcript) never hits the wire.
// The FE treats events as "something changed, refetch" — a slim payload
// is all it needs.
//
// emitJobUpdate NEVER throws: a broken SSE pipe must not fail a DB write.

import logger from '../../helpers/logger.js';
import { broadcastJobEvent } from './sseHub.js';

const MAX_FIELD_CHARS = 2048;

function eventTypeFor(status) {
  if (status === 'completed') return 'complete';
  if (status === 'failed') return 'failed';
  return 'progress';
}

// Strip non-JSON-safe / huge fields from a patch. Top-level only — any
// nested structure is round-tripped through JSON.stringify and dropped
// wholesale when it's unserializable or oversized.
function sanitizePatch(patch) {
  const out = {};
  for (const [key, value] of Object.entries(patch)) {
    if (key === 'glbBlob') continue;                       // mesh binary — never
    if (value === null || value === undefined) { out[key] = value ?? null; continue; }
    const t = typeof value;
    if (t === 'function' || t === 'symbol' || t === 'bigint') continue;
    if (Buffer.isBuffer(value) || ArrayBuffer.isView(value) || value instanceof ArrayBuffer) continue;
    if (t === 'string') {
      if (value.length > MAX_FIELD_CHARS) continue;        // huge text blobs
      if (/^data:/i.test(value)) continue;                 // base64 data URLs
      out[key] = value;
      continue;
    }
    if (t === 'object') {
      try {
        const json = JSON.stringify(value);
        if (typeof json !== 'string' || json.length > MAX_FIELD_CHARS) continue;
        out[key] = JSON.parse(json);                       // drops non-JSON bits
      } catch { /* unserializable — drop the field */ }
      continue;
    }
    out[key] = value;                                      // number | boolean
  }
  return out;
}

/**
 * Broadcast a job's DB change to any SSE subscribers for that jobId.
 * Thin wrapper over broadcastJobEvent — maps patch.status to the SSE
 * event name and sanitizes the payload. Safe to call unconditionally;
 * no subscribers → no-op, any internal error → warn + swallow.
 */
export function emitJobUpdate(jobId, patch) {
  try {
    if (jobId === undefined || jobId === null || jobId === '') return;
    const safePatch = patch && typeof patch === 'object' ? patch : {};
    broadcastJobEvent(String(jobId), eventTypeFor(safePatch.status), sanitizePatch(safePatch));
  } catch (err) {
    try {
      logger.warn(`jobEvents: emit failed for job=${jobId}: ${err?.message || err}`);
    } catch {
      console.warn('jobEvents: emit failed', err);
    }
  }
}
