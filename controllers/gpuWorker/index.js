import { success, error } from '../../helpers/res_helper.js';
import { GPU_WORKER_TOKEN, NODE_ENV } from '../../helpers/constants.js';
import {
  recordWorkerHeartbeat,
} from '../../services/aiVideo/jobStore.js';
import {
  getInflightJob, getJobNow, updateJobNow, removeInflightNow, nextQueuedNow,
} from '../../services/aiVideo/storage.js';
import { LANES, laneOf } from '../../services/queues/lanes.js';
import { alive, claim, giveBack, heldBy, noEnd, settle, settleLarge } from '../../services/queues/messages.js';
import { isLive } from '../../services/pc/signs.js';
import { sendsLists, sign, word } from '../../services/queues/programs.js';
import { givenUp, onGivenUp } from '../../services/queues/send.js';

const VALID_ROLES = new Set(['worker', 'local']);
function normalizeRole(role) {
  const r = (role || 'worker').toLowerCase();
  return VALID_ROLES.has(r) ? r : 'worker';
}
import logger from '../../helpers/logger.js';
import { recordFailure } from '../../services/aiVideo/failureStore.js';
import { recordVideo } from '../../services/aiVideo/videoStore.js';
import {
  notifyCinemaChainOfCompletion, notifyCinemaChainOfFailure,
} from '../../services/aiVideo/cinemaChain.js';
import { generateGroqCaption } from '../../services/aiVideo/caption.js';
import { updateImage, appendImageLog } from '../../services/aiVideo/enhancedImageStore.js';
import { updateLipsyncJob, appendLipsyncLog } from '../../services/aiVideo/lipsyncStore.js';
import { updateAudioJob, appendAudioLog } from '../../services/aiVideo/audioStore.js';
import { appendLog as appendJobLog } from '../../services/aiVideo/logStore.js';
import {
  updateProgress as updateRoomProgress,
  markRenderComplete as markRoomRenderComplete,
  markFailed as markRoomFailed,
} from '../../services/aiVideo/roomStore.js';
import { broadcastJobEvent } from '../../services/events/sseHub.js';
import { isWorker } from '../../services/auth/workerKey.js';

// Without a token set, only a computer for development lets everybody in.
const checkAuth = (req) => (GPU_WORKER_TOKEN ? isWorker(req) : NODE_ENV !== 'production');

// ─── Who has what (services/queues) ───────────────────────────────
// A result counts once, and only from whoever has the work. What comes too late or twice gets a 200 with
// `taken: false` and changes nothing: a 4xx would make the worker say that the job failed.

/** Which attempt speaks. An older worker doesn't say. */
const attemptOf = (req) => { const n = Number(req.body?.attempt ?? req.query?.attempt); return Number.isInteger(n) && n > 0 ? n : null; };
/** The end of a job. Its row as it is now, or null when the answer is out already. */
function end(req, res, [queue, key, state], missing, write) {
  const why = state === 'finished' ? null : String(req.body?.error || 'unknown').split('\n')[0].slice(0, 200);
  return told(res, queue, key, missing, settle(queue, key, { attempt: attemptOf(req), state, error: why }, write));
}
/** What settle() said becomes the answer, or the row. */
function told(res, queue, key, missing, r) {
  if (r.taken) return { ...r.row, taken: true };
  if (r.there) { logger.info(`${LANES[queue].label}: ${key} was over already, or somebody else has it. Nothing changed`); success(res, { ok: true, taken: false }); } else error(res, missing, 404);
  return null;
}
/** What a sign of life says, for the log of the order. */
function heard(req) {
  const { message, logLine, step, total, totalSteps, percent } = req.body ?? {}, all = Number(total ?? totalSteps);
  const part = percent !== undefined ? Number(percent) / 100 : all > 0 ? Number(step) / all : NaN;
  return { say: [message, logLine].find((s) => typeof s === 'string' && s), part: part >= 0 ? Math.min(part, 1) : null };
}
const lives = (req, queue, key, write) => alive(queue, key, attemptOf(req), write, heard(req));
const notWanted = (res) => success(res, { ok: true, over: true });

const NAME = /^[\w.:-]{1,80}$/, KEY = /^[\w.:-]{1,100}$/;
/** { queue, key, worker }, or null when that is no question. */
function asked(req) {
  const { queue: name, jobId, worker } = req.body ?? {}, queue = laneOf(name);
  const key = typeof jobId === 'string' || Number.isSafeInteger(jobId) ? String(jobId) : '';
  return queue && LANES[queue].where === 'PC' && KEY.test(key) && typeof worker === 'string' && NAME.test(worker) ? { queue, key, worker } : null;
}
const NO_QUESTION = 'queue, jobId and worker are needed: 1 to 80 letters, digits or . : _ -';
/**
 * Who has an order and asks for it again has not heard the answer, or its line was cut, or its program ended in the middle and the broker
 * sent the message once more. Its lists tell them apart (askedAgain() in programs.js), and only the last one counts: so often it gets the
 * same attempt, after that it costs one. So an order that ends its program each time comes to an end, and a bad line costs nothing.
 * The PC gives up by itself after three starts. A program that sends no lists is not counted here.
 */
const MOST_TIMES = 5;
function claimed({ queue, key, worker }) {
  const first = claim(queue, key, worker);
  if (!(first?.times > MOST_TIMES)) return first;
  if (noEnd(queue, key)) givenUp(queue, key);
  return claim(queue, key, worker);
}

export const postClaim = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const q = asked(req);
  if (!q) return error(res, NO_QUESTION, 400);
  const got = claimed(q);
  if (got === undefined) return error(res, 'Nobody can claim anything yet', 404);      // without a code: go on as with a server that doesn't know this
  if (!got) return res.status(404).json({ status: false, message: 'There is no such job any more', code: 'NO_JOB' });
  const { times, anew, ...answer } = got;
  return success(res, answer);
};
export const postGiveBack = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const q = asked(req), attempt = attemptOf(req);
  if (!q || !attempt) return error(res, `${NO_QUESTION}. And the attempt`, 400);
  return success(res, { back: giveBack(q.queue, q.key, attempt, q.worker) });
};

export const postRegister = async (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { workerId, role, worker, holds, after } = req.body || {};
  if (!workerId) return error(res, 'workerId is required', 400);
  const r = normalizeRole(role), said = typeof worker === 'string' && NAME.test(worker) ? sign(worker, holds, after) : null;
  if (said && isLive(worker)) return success(res, said);        // it makes no videos, and its open link says that it is there
  const status = await recordWorkerHeartbeat(workerId, r);
  logger.info(`GPU worker registered: ${workerId} (role=${r})`);
  return success(res, { ...status, ...said });
};

/**
 * A film that is this worker's by its name, and that it doesn't have: the answer was lost on the way, or it ended in the middle.
 * Only the worker can know that. `has` names every film it has, at work or made and not sent yet. An older one doesn't say it, and gets none again.
 * One that ends its program each time would stand before all the others, so after two times it costs an attempt, and after the last
 * one the film has failed. Films the program had fetched ahead were given again with it and are not to blame: their count begins anew,
 * and they come first now. A lost answer costs nothing, however often: the program has not begun anew since. But every tenth time in a
 * row somebody else goes first, if it should be that film whose answer never arrives. For a program without lists both count alike.
 */
const MOST_AGAIN = 2, LOST = 10, again = new Map();      // worker → (film and attempt → how often its program ended, and how often its answer was lost)
function heldFilm(name, has) {
  if (!name || typeof has !== 'string') return null;
  const made = new Set(has.split(',').map((id) => id.trim()));
  for (const id of heldBy('video', name)) {
    const job = !made.has(id) && getJobNow(id), mine = job && claim('video', id, name);
    if (!mine || mine.claim === 'drop') continue;
    const one = `${id} ${mine.attempt}`, given = again.get(name) ?? new Map(), was = given.get(one) ?? { ended: 0, lost: 0 };
    if (mine.anew || !sendsLists(name)) was.ended += 1; else was.lost += 1;
    if (was.ended > MOST_AGAIN) { again.delete(name); if (noEnd('video', id)) givenUp('video', id); continue; }
    again.set(name, given.set(one, was));
    if (was.lost % LOST || !was.lost) return { job, mine };
  }
  return null;
}

export const getNextJob = async (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);

  const workerId = req.query.workerId || req.headers['x-worker-id'] || 'unknown';
  const role = normalizeRole(req.query.role || req.headers['x-worker-role']);
  await recordWorkerHeartbeat(workerId, role);

  // An older worker doesn't say by what name it claims (`worker`), and then doesn't name its attempt either.
  const name = NAME.test(req.query.worker ?? '') ? req.query.worker : null;
  if (name) word(name);
  const held = heldFilm(name, req.query.has), job = held?.job ?? nextQueuedNow(role), mine = held?.mine ?? (job && claim('video', job.videoId, name));
  if (!job || mine === null || mine?.claim === 'drop') return success(res, null);
  if (!held) updateJobNow(job.videoId, { status: 'processing', startedAt: new Date().toISOString(), workerId, attemptCount: (job.attemptCount || 0) + 1 });

  logger.info(`Dispatched ${job.videoId} → ${workerId} (${role})${held ? ' once more, it has it already' : ''}`);
  return success(res, {
    jobId: job.videoId,
    ...(mine && { attempt: mine.attempt }),
    prompt: job.prompt,
    model: job.model || 'ltx-video',
    duration: job.duration,
    resolution: job.resolution,
    aspectRatio: job.aspectRatio,
    steps: job.steps || 30,
    style: job.style,
    audio: job.audio,
    imageUrl: job.imageUrl,
    public_id: job.videoId,
    context: {
      prompt: job.prompt,
      // originalProvider preserves the FE-facing label ('optimized' vs 'local')
      // so the Library can filter videos by which 5090 lane they came from,
      // even though both lanes share the same worker role.
      provider: job.originalProvider || role,
      duration: String(job.duration || 5),
      aspectRatio: job.aspectRatio || '9:16',
      resolution: job.resolution || '720p',
      style: job.style || '',
      audio: job.audio ? '1' : '0',
      createdAt: job.createdAt,
    },
    tags: [job.originalProvider || role, job.aspectRatio || ''].filter(Boolean),
  });
};

export const postJobComplete = async (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { jobId, videoUrl } = req.body || {};
  if (!jobId || !videoUrl) return error(res, 'jobId and videoUrl required', 400);

  // Worker has already uploaded to Cloudinary. We just clear the in-flight record.
  const job = await getInflightJob(jobId);
  if (!job && !LANES.video.own(jobId)) return error(res, 'Job not found', 404);

  // Caption generation — the worker doesn't have the Groq key, so the BE
  // does it here using the job's original prompt. ZSky already does this
  // sync; for the 5090/Lightning lanes this fills the gap.
  // Fast (~200ms via Groq llama-3.1-8b-instant) so we run it inline.
  let caption = req.body?.caption ?? null;
  if (job && !caption && job.generateCaption !== false) {
    try {
      caption = await generateGroqCaption(job.prompt);
    } catch (e) {
      logger.warn(`Groq caption failed for ${jobId}: ${e.message}`);
    }
  }

  // Mirror the completed video into our local SQLite cache so the Library
  // tab can paginate / filter without paying the Cloudinary Search-API tax.
  // Failures here are non-fatal — Cloudinary remains the source of truth.
  // While the caption was written the same result may have come once more, so here it is decided.
  const row = end(req, res, ['video', jobId, 'finished'], 'Job not found', () => {
    try {
      const provider = job.originalProvider || job.provider;
      recordVideo({
        videoId: jobId, publicId: jobId, videoUrl, prompt: job.prompt, provider, model: job.model, duration: job.duration,
        aspectRatio: job.aspectRatio, resolution: job.resolution, style: job.style, audio: !!job.audio, caption,
        bytes: req.body?.bytes ?? null, createdAt: job.createdAt, cloudinaryContext: { prompt: job.prompt, provider, caption: caption || '' },
      });
    } catch (e) {
      logger.error('recordVideo failed (non-fatal)', e.message);
    }
    removeInflightNow(jobId);
  });
  if (!row) return undefined;
  logger.info(`Job ${jobId} completed by worker → ${videoUrl}${caption ? ' (with caption)' : ''}`);

  broadcastJobEvent(jobId, 'complete', {
    status: 'completed',
    videoId: jobId,
    videoUrl,
    caption,
  });

  // Cinema chain hook: if this videoId belongs to an active cinema_render,
  // advance the chain (extract last frame → upload → queue next shot,
  // or trigger combine on the last shot). Fire-and-forget — the BE
  // orchestrator runs in the background; the worker can move to the
  // next job immediately. No-op when the videoId isn't part of any
  // render, so this is safe for every video completion.
  notifyCinemaChainOfCompletion(jobId);

  return success(res, { ok: true, videoId: jobId, videoUrl, caption, taken: true });
};

function videoFailed(job, errMsg) {
  try {
    recordFailure({ job, error: errMsg, workerId: job.workerId });
  } catch (e) {
    logger.error('Failed to record failure audit row', e.message);
  }
  // Cinema chain hook: if a job in an active render terminally
  // failed, flip the render to failed so the page can show the
  // error + the Resume button.
  notifyCinemaChainOfFailure(job.videoId, errMsg);
}
// One whose time was over too often was failed by the server itself.
onGivenUp(({ queue, key }) => { if (queue === 'video') getInflightJob(key).then((job) => job && videoFailed(job, job.error)).catch((err) => logger.warn(`Video ${key}: ${err.message}`)); });

export const postJobFailed = async (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { jobId, error: errMsg, requeue = true } = req.body || {};
  if (!jobId) return error(res, 'jobId required', 400);

  const existing = await getInflightJob(jobId);
  if (!existing) return LANES.video.own(jobId) ? success(res, { ok: true, taken: false }) : error(res, 'Job not found', 404);

  const attemptCount = existing.attemptCount || 0;
  const shouldRequeue = requeue && attemptCount < 2;

  const job = end(req, res, ['video', jobId, shouldRequeue ? 'queued' : 'failed'], 'Job not found', () => updateJobNow(jobId, {
    status: shouldRequeue ? 'queued' : 'failed',
    error: errMsg || 'unknown error',
    attemptCount: attemptCount + 1,
    completedAt: shouldRequeue ? null : new Date().toISOString(),
    workerId: shouldRequeue ? null : existing.workerId,
    startedAt: shouldRequeue ? null : existing.startedAt,
  }));
  if (!job) return undefined;

  // Permanent failures land in the audit table so the FE Failures tab can
  // show them (and we keep history even if the job row is later evicted).
  if (!shouldRequeue) videoFailed(existing, errMsg);

  logger.warn(`Job ${jobId} failed (attempt ${attemptCount + 1}/3): ${errMsg}. ${shouldRequeue ? 'Requeued.' : 'Final.'}`);

  broadcastJobEvent(jobId, shouldRequeue ? 'requeued' : 'failed', {
    status: job.status,
    error: errMsg || 'unknown error',
    attemptCount: (attemptCount || 0) + 1,
    finalized: !shouldRequeue,
  });

  return success(res, job);
};

// Worker reports progress mid-job: estimated total seconds + optional message.
// FE polls /status/:jobId and computes live ETA from startedAt + estimatedSeconds.
export const postJobProgress = async (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { jobId, estimatedSeconds, message, step, totalSteps, logLine } = req.body || {};
  if (!jobId) return error(res, 'jobId required', 400);

  const updates = {};
  if (typeof estimatedSeconds === 'number') updates.estimatedSeconds = estimatedSeconds;
  if (message) updates.progressMessage = String(message).slice(0, 200);
  if (typeof step === 'number') updates.progressStep = step;
  if (typeof totalSteps === 'number') updates.progressTotal = totalSteps;

  // The first sign of life also says that somebody has begun: alive() writes that down.
  if (!lives(req, 'video', jobId)) return LANES.video.own(jobId) ? notWanted(res) : error(res, 'Job not found', 404);

  // Log lines route through the shared job_logs table (logStore) so the
  // `jobs` row itself stays lean. Worker streams human-readable lines
  // here ("queued by 5090 worker", "ComfyUI step 12/30 @ 1.7s/step", etc).
  if (logLine) {
    appendJobLog(jobId, 'video', logLine);
  }

  if (!Object.keys(updates).length) return success(res, { ok: true });

  const job = updateJobNow(jobId, updates);
  if (!job) return error(res, 'Job not found', 404);
  broadcastJobEvent(jobId, 'progress', {
    status: job.status,
    progressMessage: job.progressMessage,
    progressStep: job.progressStep,
    progressTotal: job.progressTotal,
    estimatedSeconds: job.estimatedSeconds,
    logLine: logLine || null,
  });
  return success(res, job);
};

// Live log feed for image jobs (mirrors postJobProgress for video jobs).
// Auto-promotes the row from queued → processing the moment the first log
// arrives — so the FE spinner shows the right label without the worker
// having to send an explicit status update.
export const postImageProgress = async (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { imageId, logLine, status } = req.body || {};
  // The first word says that somebody has begun. A picture that is finished stays finished.
  if ((logLine || status === 'processing') && !lives(req, 'image', imageId)) return notWanted(res);
  if (logLine) appendImageLog(imageId, String(logLine));
  return success(res, { ok: true });
};

// Image-enhance worker callbacks (mirrors postJobComplete/postJobFailed for videos)
export const postImageComplete = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { imageId, outputUrl } = req.body || {};
  if (!imageId || !outputUrl) return error(res, 'imageId and outputUrl required', 400);
  const row = end(req, res, ['image', imageId, 'finished'], 'Image not found', () => updateImage(imageId, {
    status: 'completed',
    outputUrl,
    completedAt: new Date().toISOString(),
  }));
  if (!row) return undefined;
  logger.info(`Image ${imageId} completed by worker → ${outputUrl}`);
  return success(res, row);
};

export const postImageFailed = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { imageId, error: errMsg } = req.body || {};
  if (!imageId) return error(res, 'imageId required', 400);
  const row = end(req, res, ['image', imageId, 'failed'], 'Image not found', () => updateImage(imageId, {
    status: 'failed',
    error: String(errMsg || 'unknown').slice(0, 800),
    completedAt: new Date().toISOString(),
  }));
  if (!row) return undefined;
  logger.warn(`Image ${imageId} failed: ${errMsg}`);
  return success(res, row);
};

// ─── Lip Sync worker callbacks ────────────────────────────────────
export const postLipsyncProgress = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { jobId, logLine } = req.body || {};
  if (!jobId || !logLine) return error(res, 'jobId + logLine required', 400);
  if (!lives(req, 'lipsync', jobId, () => appendLipsyncLog(jobId, logLine))) return notWanted(res);
  return success(res, { ok: true });
};

export const postLipsyncComplete = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { jobId, outputUrl, durationMs, bytes } = req.body || {};
  if (!jobId || !outputUrl) return error(res, 'jobId + outputUrl required', 400);
  const row = end(req, res, ['lipsync', jobId, 'finished'], 'Lipsync job not found', () => updateLipsyncJob(jobId, {
    status: 'completed', outputUrl,
    durationMs: durationMs || null, bytes: bytes || null,
    completedAt: new Date().toISOString(),
  }));
  if (!row) return undefined;
  logger.info(`Lipsync ${jobId} completed → ${outputUrl}`);
  return success(res, row);
};

export const postLipsyncFailed = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { jobId, error: errMsg } = req.body || {};
  if (!jobId) return error(res, 'jobId required', 400);
  const row = end(req, res, ['lipsync', jobId, 'failed'], 'Lipsync job not found', () => updateLipsyncJob(jobId, {
    status: 'failed', error: String(errMsg || 'unknown').slice(0, 800),
    completedAt: new Date().toISOString(),
  }));
  if (!row) return undefined;
  logger.warn(`Lipsync ${jobId} failed: ${errMsg}`);
  return success(res, row);
};

// ─── Audio Studio worker callbacks ────────────────────────────────
export const postAudioProgress = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { jobId, logLine } = req.body || {};
  if (!jobId || !logLine) return error(res, 'jobId + logLine required', 400);
  if (!lives(req, 'audio', jobId, () => appendAudioLog(jobId, logLine))) return notWanted(res);
  return success(res, { ok: true });
};

export const postAudioComplete = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { jobId, outputUrl, bytes, transcript, stems, analysis } = req.body || {};
  if (!jobId) return error(res, 'jobId required', 400);
  // Job-type completion shapes:
  //   • generation (music/sfx/tts)  → outputUrl
  //   • STT                          → transcript (text)
  //   • separate                     → stems (object of urls + lyrics)
  //   • voice-clone / voice-sing     → outputUrl + analysis (JSON stats)
  if (!outputUrl && typeof transcript !== 'string' && !stems) {
    return error(res, 'outputUrl, transcript, or stems required', 400);
  }
  const patch = {
    status: 'completed',
    completedAt: new Date().toISOString(),
  };
  if (outputUrl) { patch.outputUrl = outputUrl; patch.bytes = bytes || null; }
  if (typeof transcript === 'string') patch.transcript = transcript;
  if (stems && typeof stems === 'object') patch.stems = JSON.stringify(stems);
  // Worker sends `analysis` as a JSON string already (json.dumps in Python).
  // Pass through unchanged so the FE can JSON.parse on read.
  if (typeof analysis === 'string') patch.analysis = analysis;
  else if (analysis && typeof analysis === 'object') patch.analysis = JSON.stringify(analysis);
  const row = end(req, res, ['audio', jobId, 'finished'], 'Audio job not found', () => updateAudioJob(jobId, patch));
  if (!row) return undefined;
  logger.info(`Audio ${jobId} completed → ${
    outputUrl ? outputUrl
    : stems ? `${Object.keys(stems).length} stems`
    : `transcript (${transcript.length} chars)`
  }`);
  return success(res, row);
};

export const postAudioFailed = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { jobId, error: errMsg } = req.body || {};
  if (!jobId) return error(res, 'jobId required', 400);
  const row = end(req, res, ['audio', jobId, 'failed'], 'Audio job not found', () => updateAudioJob(jobId, {
    status: 'failed', error: String(errMsg || 'unknown').slice(0, 800),
    completedAt: new Date().toISOString(),
  }));
  if (!row) return undefined;
  logger.warn(`Audio ${jobId} failed: ${errMsg}`);
  return success(res, row);
};

// ─── Mesh generation (text→3D on 5090) ─────────────────────────
// Worker GETs the full mesh_jobs row
// when it pulls from QUEUE_MESH (which only carries the jobId), then
// streams progress + final GLB URL back.
import { getMeshJob, finishMeshJob, updateMeshJob } from '../../services/aiVideo/meshStore.js';

export const postMeshJob = (req, res) => {
  // Lets the worker pull the full mesh_jobs row (prompt + model + steps) —
  // the queue trigger only carries the jobId.
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const row = getMeshJob(req.params.jobId);
  if (!row) return error(res, 'Mesh job not found', 404);
  return success(res, row);
};

export const postMeshProgress = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { jobId, message, step, total } = req.body || {};
  if (!jobId) return error(res, 'jobId required', 400);

  // Promote queued → processing on the first progress ping so the FE
  // poller sees the status transition.
  const existing = getMeshJob(jobId);
  if (!existing) return error(res, 'Mesh job not found', 404);
  if (!lives(req, 'mesh', jobId)) return notWanted(res);

  // Build a human-readable log line: prefer message, fall back to step/total.
  let logLine = '';
  if (typeof message === 'string' && message.trim()) {
    logLine = message.trim();
  } else if (typeof step === 'number' && typeof total === 'number') {
    logLine = `step ${step}/${total}`;
  }
  if (logLine) {
    appendJobLog(jobId, 'mesh', logLine);
    // Also expose the latest line on the row for cheap status reads.
    updateMeshJob(jobId, { progressMessage: logLine.slice(0, 200) });
  }
  return success(res, { ok: true });
};

export const postMeshComplete = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { jobId, glbUrl, publicId, bytes, elapsedMs } = req.body || {};
  if (!jobId || !glbUrl) return error(res, 'jobId + glbUrl required', 400);
  const row = end(req, res, ['mesh', jobId, 'finished'], 'Mesh job not found', () => updateMeshJob(jobId, {
    status: 'completed',
    glbUrl,
    publicId: publicId || null,
    bytes: typeof bytes === 'number' ? bytes : null,
    elapsedMs: typeof elapsedMs === 'number' ? elapsedMs : null,
    completedAt: new Date().toISOString(),
  }));
  if (!row) return undefined;
  logger.info(`Mesh ${jobId} completed in ${elapsedMs ?? '?'}ms → ${glbUrl}`);
  return success(res, row);
};

// POST /api/gpu-worker/mesh-complete-binary — multipart upload of the
// generated GLB. New "store binary in SQLite" lane (companion to the
// JSON variant above which still stores a Cloudinary URL). Form fields:
//   - glb       (file)   — the binary .glb output
//   - jobId     (string) — mesh_jobs.jobId
//   - elapsedMs (string) — optional wall-time in ms, parsed to int
//
// On success the row gets:
//   status     = 'completed'
//   glbBlob    = the file buffer
//   glbUrl     = `/api/mesh/file/<jobId>` (relative — FE prepends BE_URL)
//   bytes      = buffer length
//   elapsedMs  = parsed from form
// Multer is wrapped in the controller so the route layer needs no extra
// middleware (mirrors the yt-complete pattern noted in routes/index.js).
import multerMod from 'multer';
import { halfOf } from '../../helpers/half.js';
import { drain, refuse } from '../../helpers/refuse.js';
import { inPieces } from '../../helpers/pieces.js';
import { endingOf, roomStorage, withRoom } from '../../middlewares/uploads.js';
import { WORKER_FLOOR, assertRoom } from '../../services/diskRoom.js';
// For routes that take a file: the token has to be in the header, so that nothing
// of a stranger's file is kept. The rest is read and dropped, or the 401 gets lost.
const tokenFirst = async (req, res, next) => {
  if (checkAuth(req)) return next();
  await drain(req);
  return error(res, 'Invalid worker token', 401);
};
const meshUpload = multerMod({
  storage: inPieces,
  // Hunyuan3D at ultra polygon target can push 200MB; 512MB hard cap
  // leaves headroom without inviting accidental gigabyte payloads.
  limits: { fileSize: 512 * 1024 * 1024 },
});
export const postMeshCompleteBinary = [
  tokenFirst,
  meshUpload.single('glb'),
  async (req, res) => {
    const jobId = req.body?.jobId;
    if (!jobId) return error(res, 'jobId required', 400);
    if (!req.file?.pieces) return error(res, 'glb file part required', 400);

    // SQLite writes it twice: into its log, then into the database.
    try { assertRoom(req.file.size * 2, { floor: WORKER_FLOOR, message: 'The server has no room for new 3D models right now. Your model was not saved.' }); } catch (err) {
      settle('mesh', jobId, { attempt: attemptOf(req), state: 'failed', error: err.message }, () => updateMeshJob(jobId, { status: 'failed', error: err.message, completedAt: new Date().toISOString() }));
      logger.warn(`Mesh ${jobId} refused: ${err.code}`);
      return refuse(res, err.status, err.code, err.message);
    }

    const elapsedRaw = req.body?.elapsedMs;
    const elapsedMs = Number.isFinite(parseInt(elapsedRaw, 10))
      ? parseInt(elapsedRaw, 10) : null;

    const bytes = req.file.size;
    const row = told(res, 'mesh', jobId, 'Mesh job not found', await settleLarge('mesh', jobId, attemptOf(req), () => finishMeshJob(jobId, req.file, {
      status: 'completed',
      // glbUrl is a relative path — the FE prepends VITE_BE_URL so drei
      // loads the binary directly from this BE rather than Cloudinary.
      glbUrl: `/api/mesh/file/${jobId}`,
      publicId: null,
      bytes,
      elapsedMs,
      completedAt: new Date().toISOString(),
    })));
    if (!row) return undefined;
    logger.info(`Mesh ${jobId} completed (BLOB, ${(bytes / 1024 / 1024).toFixed(1)}MB) in ${elapsedMs ?? '?'}ms`);
    return success(res, row);
  },
];

export const postMeshFailed = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { jobId, error: errMsg } = req.body || {};
  if (!jobId) return error(res, 'jobId required', 400);
  const row = end(req, res, ['mesh', jobId, 'failed'], 'Mesh job not found', () => updateMeshJob(jobId, {
    status: 'failed',
    error: String(errMsg || 'unknown').slice(0, 800),
    completedAt: new Date().toISOString(),
  }));
  if (!row) return undefined;
  logger.warn(`Mesh ${jobId} failed: ${errMsg}`);
  return success(res, row);
};

// ─── Deepfake worker callbacks (Vault-gated lane) ──────────────────
// Same shape as mesh. Worker pulls deepfake_jobs row when triggered, then
// streams progress + final outputUrl back. Vault gating happens at the
// USER-facing routes (/api/deepfake/*) — these worker-facing routes are
// authed by the shared worker token, same as the other gpu-worker/*.
import { getDeepfakeJob, updateDeepfakeJob } from '../../services/aiVideo/deepfakeStore.js';

export const postDeepfakeJob = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const row = getDeepfakeJob(req.params.jobId);
  if (!row) return error(res, 'Deepfake job not found', 404);
  return success(res, row);
};

export const postDeepfakeProgress = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { jobId, message, step, total } = req.body || {};
  if (!jobId) return error(res, 'jobId required', 400);
  const existing = getDeepfakeJob(jobId);
  if (!existing) return error(res, 'Deepfake job not found', 404);
  if (!lives(req, 'deepfake', jobId)) return notWanted(res);
  let logLine = '';
  if (typeof message === 'string' && message.trim()) logLine = message.trim();
  else if (typeof step === 'number' && typeof total === 'number') logLine = `step ${step}/${total}`;
  if (logLine) {
    appendJobLog(jobId, 'deepfake', logLine);
    updateDeepfakeJob(jobId, { progressMessage: logLine.slice(0, 200) });
  }
  return success(res, { ok: true });
};

export const postDeepfakeComplete = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { jobId, outputUrl, publicId, bytes, elapsedMs, analysis } = req.body || {};
  if (!jobId || !outputUrl) return error(res, 'jobId + outputUrl required', 400);
  const patch = {
    status: 'completed',
    outputUrl,
    publicId: publicId || null,
    bytes: typeof bytes === 'number' ? bytes : null,
    elapsedMs: typeof elapsedMs === 'number' ? elapsedMs : null,
    completedAt: new Date().toISOString(),
  };
  if (typeof analysis === 'string') patch.analysis = analysis;
  else if (analysis && typeof analysis === 'object') patch.analysis = JSON.stringify(analysis);
  const row = end(req, res, ['deepfake', jobId, 'finished'], 'Deepfake job not found', () => updateDeepfakeJob(jobId, patch));
  if (!row) return undefined;
  logger.info(`Deepfake ${jobId} completed in ${elapsedMs ?? '?'}ms → ${outputUrl}`);
  return success(res, row);
};

export const postDeepfakeFailed = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { jobId, error: errMsg } = req.body || {};
  if (!jobId) return error(res, 'jobId required', 400);
  const row = end(req, res, ['deepfake', jobId, 'failed'], 'Deepfake job not found', () => updateDeepfakeJob(jobId, {
    status: 'failed',
    error: String(errMsg || 'unknown').slice(0, 800),
    completedAt: new Date().toISOString(),
  }));
  if (!row) return undefined;
  logger.warn(`Deepfake ${jobId} failed: ${errMsg}`);
  return success(res, row);
};


// ─── YouTube downloader worker callbacks (5090 'home' lane) ─────────
// Same shape as mesh: worker pulls the yt_jobs row by id, streams
// progress, then completes by POSTing the actual file as multipart so
// the BE can store it on disk where the existing /api/yt-dl/file/:id
// streaming endpoint already expects it.

import multer from 'multer';
import fsNode from 'fs';
import pathNode from 'path';
import {
  getJob as getYtJob,
  updateJob as updateYtJob,
} from '../../services/ytdl/store.js';
import { DOWNLOADS_DIR as YT_DOWNLOADS_DIR, NO_ROOM as NO_ROOM_FOR_DOWNLOADS, safeFilename } from '../../services/ytdl/runner.js';

// Worker uploads via multipart, file stored to disk under the standard
// yt-downloads dir, named with the jobId prefix to match the Cobalt-lane
// convention.
const ytUpload = multer({
  storage: roomStorage({
    destination: (_req, _file, cb) => cb(null, YT_DOWNLOADS_DIR),
    filename: (req, file, cb) => {
      const jobId = req.params.jobId || req.body?.jobId || 'noid';
      req.ytName = `${jobId}-${safeFilename(pathNode.parse(file.originalname).name) || `yt-${jobId}`}${endingOf(file.originalname, '.bin')}`;
      // A name of its own until it counts, or a second one would write over the first.
      cb(null, pathNode.basename(halfOf(req.ytName)));
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 * 1024 },     // 5 GB hard cap
});

export const postYtJob = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const row = getYtJob(parseInt(req.params.jobId, 10));
  if (!row) return error(res, 'YT job not found', 404);
  return success(res, row);
};

export const postYtProgress = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { jobId, percent, message } = req.body || {};
  if (!jobId) return error(res, 'jobId required', 400);
  const existing = getYtJob(jobId);
  if (!existing) return error(res, 'YT job not found', 404);
  if (!lives(req, 'download', jobId)) return notWanted(res);
  const patch = {};
  if (typeof percent === 'number') patch.progress = Math.max(0, Math.min(100, Math.floor(percent)));
  if (Object.keys(patch).length) updateYtJob(jobId, patch);
  if (typeof message === 'string' && message.trim()) {
    // yt-dlp progress lines are noisy; we don't need them in the unified
    // log lane, but keep the option open for future debugging.
    // appendJobLog(jobId, 'yt', message.trim());
  }
  return success(res, { ok: true });
};

// Worker uploads the finished file via multipart. The 'file' field
// carries the MP3/MP4 bytes; the form body carries jobId + title +
// duration so the row reflects the same metadata Cobalt provides.
export const postYtComplete = [
  tokenFirst,
  // Up to 5 GB come now, so what doesn't count is refused before.
  async (req, res, next) => {
    if (LANES.download.own(req.params.jobId) !== 'finished') return next();
    await drain(req);
    return success(res, { ok: true, taken: false });
  },
  withRoom(ytUpload.single('file'), {
    floor: WORKER_FLOOR, message: NO_ROOM_FOR_DOWNLOADS,
    refused: (req, err) => {
      const id = parseInt(req.params.jobId, 10);
      settle('download', id, { attempt: attemptOf(req), state: 'failed', error: err.message }, () => updateYtJob(id, { status: 'failed', error: err.message, completedAt: new Date().toISOString() }));
    },
  }),
  (req, res) => {
    const jobId = parseInt(req.params.jobId || req.body?.jobId, 10);
    if (!jobId || !req.file) {
      if (req.file) try { fsNode.unlinkSync(req.file.path); } catch {}
      return error(res, 'jobId + file required', 400);
    }
    const row = getYtJob(jobId);
    if (!row) {
      try { fsNode.unlinkSync(req.file.path); } catch {}
      return error(res, 'YT job not found', 404);
    }
    const titleFromForm = (req.body?.title || '').toString().slice(0, 200) || null;
    const durationFromForm = parseInt(req.body?.duration, 10);
    const at = pathNode.join(YT_DOWNLOADS_DIR, req.ytName);
    const drop = () => { try { fsNode.unlinkSync(req.file.path); } catch { /* it has its real name by now */ } };
    const updated = end(req, res, ['download', jobId, 'finished'], 'YT job not found', () => { fsNode.renameSync(req.file.path, at); return updateYtJob(jobId, {
      status:      'completed',
      progress:    100,
      title:       titleFromForm || row.title || req.file.originalname.replace(/\.[^.]+$/, ''),
      duration:    Number.isFinite(durationFromForm) ? durationFromForm : row.duration || null,
      filePath:    at,
      fileName:    req.ytName,
      fileSize:    req.file.size,
      completedAt: new Date().toISOString(),
    }); });
    if (!updated) return drop();
    logger.info(`yt-dl (home) complete jobId=${jobId} size=${req.file.size} file=${req.ytName}`);
    return success(res, updated);
  },
];

export const postYtFailed = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { jobId, error: errMsg } = req.body || {};
  if (!jobId) return error(res, 'jobId required', 400);
  const row = end(req, res, ['download', jobId, 'failed'], 'YT job not found', () => updateYtJob(jobId, {
    status:      'failed',
    error:       String(errMsg || 'unknown').slice(0, 800),
    completedAt: new Date().toISOString(),
  }));
  if (!row) return undefined;
  logger.warn(`yt-dl (home) failed jobId=${jobId}: ${errMsg}`);
  return success(res, row);
};

// ─── Room Designer V2.1 callbacks (added 2026-05-29) ────────────
export const postRoomProgress = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { jobId, message, workerId } = req.body || {};
  if (!jobId) return error(res, 'jobId required', 400);
  try {
    const on = lives(req, 'room', jobId, () => updateRoomProgress(jobId, message || '', workerId || null));
    if (!on) return notWanted(res);
    if (message) appendJobLog(jobId, 'room', String(message).slice(0, 240));
  } catch (e) { logger.warn(`[room/progress] ${e.message}`); }
  return success(res, { ok: true });
};

export const postRoomComplete = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { jobId, mp4Url, mp4PublicId, elapsedMs } = req.body || {};
  if (!jobId || !mp4Url) return error(res, 'jobId + mp4Url required', 400);
  const row = end(req, res, ['room', jobId, 'finished'], 'Room job not found', () => { markRoomRenderComplete(jobId, { mp4Url, mp4PublicId, elapsedMs }); });
  if (!row) return undefined;
  appendJobLog(jobId, 'room', `Render completed in ${elapsedMs ?? '?'}ms → ${mp4Url}`);
  logger.info(`Room ${jobId} render completed in ${elapsedMs ?? '?'}ms`);
  return success(res, { ok: true, taken: true });
};

export const postRoomFailed = (req, res) => {
  if (!checkAuth(req)) return error(res, 'Invalid worker token', 401);
  const { jobId, error: errMsg } = req.body || {};
  if (!jobId) return error(res, 'jobId required', 400);
  const row = end(req, res, ['room', jobId, 'failed'], 'Room job not found', () => { markRoomFailed(jobId, errMsg || 'unknown worker error'); });
  if (!row) return undefined;
  appendJobLog(jobId, 'room', `Render failed: ${String(errMsg).slice(0, 200)}`);
  logger.warn(`Room ${jobId} render failed: ${errMsg}`);
  return success(res, { ok: true, taken: true });
};
