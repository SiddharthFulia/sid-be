// Cinema chain orchestrator — BE-side. Drives a multi-shot Cinema
// render from start to finish without the FE needing to be alive.
//
// Lifecycle:
//   1. FE creates a cinema_render row (POST /api/cinema/:projectId/render).
//   2. FE calls startRender → that posts the FIRST shot via the regular
//      /api/ai-video/generate path (with silentWake) AND PATCHes the
//      render's shotJobIds[0] = <returned jobId>.
//   3. The worker picks up that job, runs it, and finally posts to
//      /api/gpu-worker/job-complete.
//   4. Our hook (postJobComplete in controllers/gpuWorker/index.js) calls
//      `notifyCinemaChainOfCompletion(videoId)` here. That function looks
//      up which cinema_render (if any) is waiting on that videoId and
//      drives the next step:
//        • not last shot → download mp4, ffmpeg-extract last frame,
//          upload to Cloudinary, queue next shot with imageUrl set,
//          PATCH render row.
//        • last shot     → create a combined_videos row, spawn the
//          existing combineVideos() helper, mark render as combining.
//   5. Worker fires again on the new shot → repeat. The combine step
//      runs as a fire-and-forget Promise, just like the /api/combine
//      endpoint does.
//   6. When combine finishes, this module flips the render row to
//      status='completed' + finalDownloadHref = '/api/combine/file/<id>'.
//
// All BE work — no FE required. Browser-driven chain still works as a
// fallback / for the "Resume" button when the user manually clicks it.

import fs from 'fs/promises';
import path from 'path';
import os from 'os';

import logger from '../../helpers/logger.js';
import { getCinemaRender, updateCinemaRender } from './cinemaRenderStore.js';
import { getCinemaProject, updateCinemaProject } from './cinemaStore.js';
import { addInflightJob, getInflightJob } from './storage.js';
import { getLocalVideo } from './videoStore.js';
import { uploadSourceImage } from './cloudinaryStore.js';
import { publishJob } from './messageQueue.js';
import { appendLog, tagJobsToRender } from './logStore.js';
import { db } from './db.js';
import { createCombine, getCombine } from '../ffmpeg/combineStore.js';
import { makerOf } from '../auth/madeBy.js';
import { failCombine, isMade, makeCombine } from '../ffmpeg/combineJob.js';
import { begin, define } from '../care/work/long.js';
import { program } from '../care/work/programs.js';
import {
  compileContinuityPrompt,
  calculateContinuityRisk,
  extractAndChooseContinuityFrame,
  CONTINUITY_MODEL_DEFAULTS,
} from './cinematicContinuityDirector.js';

// Per-mode model + steps + (worker-side) duration / resolution caps.
// Same map the /api/ai-video/generate controller uses — duplicated here
// so the orchestrator doesn't have to import the controller (would be a
// circular dep through routes).
const OPTIMIZED_MODES = {
  preview:  { model: 'ltx-distilled', steps: 8  },
  balanced: { model: 'wan-2.2',       steps: 14 },
  quality:  { model: 'hunyuan',       steps: 16 },
};

const VIDEO_DOWNLOAD_TIMEOUT_MS = 120_000;

// findRenderForCompletedVideo — given a videoId that just finished, look
// up the cinema_render (if any) that's waiting on it. shotJobIds is a
// JSON column; SQLite has no JSON_CONTAINS so we LIKE-match on the
// quoted token. False positives are guarded by re-parsing on the JS
// side (`shotJobIds.includes(videoId)`).
function findRenderForCompletedVideo(videoId) {
  if (!videoId) return null;
  const escapedToken = `%"${videoId.replaceAll('%', '\\%').replaceAll('_', '\\_')}"%`;
  const rows = db.prepare(
    `SELECT renderId, projectId, status, currentShotIndex, shotCount,
            shotJobIds, vault, provider, optimizedMode, beastModel
       FROM cinema_renders
       WHERE shotJobIds LIKE ? ESCAPE '\\'
         AND status NOT IN ('completed', 'failed', 'cancelled')`
  ).all(escapedToken);
  for (const row of rows) {
    let parsed = [];
    try { parsed = JSON.parse(row.shotJobIds || '[]'); } catch {}
    if (Array.isArray(parsed) && parsed.includes(videoId)) {
      return getCinemaRender(row.renderId);
    }
  }
  return null;
}

// extractLastFrameToDataUrl — download the completed mp4, run ffmpeg
// to grab the very last frame, return it as a base64 data: URL ready
// for cloudinaryStore.uploadSourceImage(). Cleans up its temp dir
// in a finally block so a failure mid-way doesn't leak files.
async function extractLastFrameToDataUrl(videoUrl) {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'cinema-frame-'));
  const mp4Path  = path.join(tempRoot, 'in.mp4');
  const framePath = path.join(tempRoot, 'last.jpg');
  try {
    // Download the mp4. AbortSignal.timeout keeps a flaky CDN from
    // hanging the orchestrator forever.
    const response = await fetch(videoUrl, { signal: AbortSignal.timeout(VIDEO_DOWNLOAD_TIMEOUT_MS) });
    if (!response.ok) throw new Error(`HTTP ${response.status} downloading mp4`);
    const buffer = Buffer.from(await response.arrayBuffer());
    await fs.writeFile(mp4Path, buffer);

    // ffmpeg: grab the very last frame.
    //   -sseof -0.1   seek to 100ms before EOF (skips potential black tail)
    //   -update 1     overwrite the single output image each frame
    //   -q:v 2        high quality JPEG
    await new Promise((resolve, reject) => {
      const proc = program('ffmpeg', [
        '-y',
        '-sseof', '-0.1',
        '-i', mp4Path,
        '-update', '1',
        '-q:v', '2',
        framePath,
      ]);
      proc.on('error', reject);
      proc.on('close', (code) => code === 0 ? resolve() : reject(new Error(`ffmpeg exit ${code}`)));
    });

    const frameBuffer = await fs.readFile(framePath);
    return `data:image/jpeg;base64,${frameBuffer.toString('base64')}`;
  } finally {
    fs.rm(tempRoot, { recursive: true, force: true }).catch(() => {});
  }
}

// queueNextShot — create the inflight job + publish to RabbitMQ. Mirrors
// what controllers/aiVideo's handleAsyncWorker does, minus the Express
// request/response plumbing. Returns the created job row.
async function queueNextShot({ render, project, shotIndex, frameUrl, frameTime }) {
  // ─── Idempotency guard (§16) ─────────────────────────────────────
  // Skip if this slot already has an active inflight job. Old behaviour
  // would happily re-publish, leading to two workers picking up the
  // same shot. The render row is the source of truth; if its
  // shotJobIds[shotIndex] is set, look up that job — if it's still
  // queued/processing, bail with a log line; if it's completed/failed
  // we proceed (so a manual "Render again" works as a real retry).
  const existingJobId = Array.isArray(render.shotJobIds) ? render.shotJobIds[shotIndex] : null;
  if (existingJobId) {
    const existing = await getInflightJob(existingJobId);
    if (existing && (existing.status === 'queued' || existing.status === 'processing')) {
      appendLog(existingJobId, 'video',
        `SHOT ${String(shotIndex + 1).padStart(2, '0')} skipped duplicate enqueue: already ${existing.status}`,
        render.renderId);
      logger.info(`Cinema duplicate enqueue skipped renderId=${render.renderId} shot=${shotIndex} existingJobId=${existingJobId} status=${existing.status}`);
      return existing;   // tell the caller this slot is already handled
    }
  }

  const provider = render.provider     || 'optimized';
  const mode     = render.optimizedMode || 'balanced';
  const overrides = OPTIMIZED_MODES[mode] || OPTIMIZED_MODES.balanced;

  // role='local' is what the worker polls for. originalProvider
  // preserves the FE-facing label.
  const role = (provider === 'optimized' || provider === 'local') ? 'local'
             : provider === 'zsky' ? 'worker'
             : 'local';

  // Render-level model. Beast lane reads render.beastModel; optimized
  // gets its model from the mode picker (mapped via OPTIMIZED_MODES);
  // ZSky always uses its provider default.
  const effectiveModel = provider === 'local'
    ? (render.beastModel && render.beastModel.trim() ? render.beastModel.trim() : 'wan-2.2')
    : overrides.model;

  const perShotMusic = Array.isArray(project.shotMusic) ? !!project.shotMusic[shotIndex] : false;
  const action       = (project.shotPrompts[shotIndex] || '').trim();

  // ─── Compile the FULL continuity prompt via the director (§69) ───
  // Builds bible + physical state + camera state + continuation
  // language + action + realism layer. Also returns a sanitized
  // action (drift words stripped), a negative prompt, and a
  // compact log summary.
  const previousShot = shotIndex > 0 ? {
    action: project.shotPrompts[shotIndex - 1] || '',
  } : null;
  const continuityMode = project.continuityMode !== false;   // default ON
  const realismMode    = project.realismMode    !== false;   // default ON

  let composedPrompt;
  let negativePrompt = null;
  let compactSummary = '';
  let removedDriftWords = [];

  if (continuityMode) {
    // §72 — per-shot Groq-emitted negative, scene-tuned at planning
    // time. The director stacks it on top of the global base negative.
    const perShotNegative = Array.isArray(project.shotNegatives)
      ? (project.shotNegatives[shotIndex] || '')
      : '';
    const compiled = compileContinuityPrompt({
      bible: project.continuityBible || {},
      directorState: project.directorState || {},
      shot: { action, negative: perShotNegative },
      previousShot,
      shotIndex,
      totalShots: project.shotCount || (Array.isArray(project.shotPrompts) ? project.shotPrompts.length : 0),
      realismMode,
    });
    composedPrompt    = compiled?.positivePrompt    || action;
    negativePrompt    = compiled?.negativePrompt    || null;
    compactSummary    = compiled?.compactLogSummary || '';
    removedDriftWords = Array.isArray(compiled?.removedDrift) ? compiled.removedDrift : [];
  } else {
    // Legacy path — just bible-prefix the action. Kept so users who
    // opt out of the director still get a working render.
    const fields = ['subject', 'wardrobe', 'environment', 'lighting', 'camera', 'palette'];
    const bibleLine = fields
      .map(k => (project.continuityBible?.[k] || '').trim())
      .filter(Boolean).map(v => `same ${v}`).join(', ');
    composedPrompt = bibleLine ? `${bibleLine}. ${action}` : action;
  }

  // Locked seed — same noise init across every shot.
  const lockedSeed = Number.isFinite(project.lockedSeed) ? project.lockedSeed : null;

  // Motion strength — clamped to [0.1, 1.0]. When continuityMode is on
  // and the model has a continuity-default lower than the user's
  // value, we soft-clamp to the safer default and emit a warning.
  let motionStrength = Number.isFinite(project.motionStrength)
    ? Math.max(0.1, Math.min(1.0, project.motionStrength))
    : 0.6;
  if (continuityMode) {
    const modelDef = CONTINUITY_MODEL_DEFAULTS[effectiveModel];
    if (modelDef && motionStrength > modelDef.motionStrength + 0.15) {
      const orig = motionStrength;
      motionStrength = modelDef.motionStrength;
      appendLog(render.renderId, 'video',
        `[director] motionStrength softened ${orig} → ${motionStrength} (${effectiveModel} default)`,
        render.renderId);
    }
  }

  // Hero image for shot 0, previous-shot continuity frame for the rest.
  const isFirstShot = shotIndex === 0;
  const startImageUrl = frameUrl
    || (isFirstShot && project.heroImageUrl ? project.heroImageUrl : '');

  // Pre-flight continuity risk score — landed in the logs so the user
  // can see why a shot might drift even before it renders.
  const risk = calculateContinuityRisk({
    bible: project.continuityBible || {},
    directorState: project.directorState || {},
    action,
    model: effectiveModel,
    motionStrength,
    durationPerShot: project.durationPerShot || 5,
    hasHeroImage: !!project.heroImageUrl,
    shotIndex,
  });

  // Step count resolution order:
  //   1. project.stepsPerShot (user override on the planner)
  //   2. CONTINUITY_MODEL_DEFAULTS[model].steps  (continuity-friendly
  //      per-model default — keeps every shot in the chain on the
  //      same step count)
  //   3. overrides.steps  (legacy OPTIMIZED_MODES fallback)
  // Bounded to [4, 200] so a careless override can't break the
  // worker or make a single shot run for hours.
  const userSteps = Number.isFinite(project.stepsPerShot) && project.stepsPerShot > 0
    ? Math.max(4, Math.min(200, Math.floor(project.stepsPerShot)))
    : null;
  const effectiveSteps = userSteps != null
    ? userSteps
    : (provider === 'local'
        ? (CONTINUITY_MODEL_DEFAULTS[effectiveModel]?.steps ?? overrides.steps)
        : overrides.steps);

  // The job and its place in the film are written in one step: a server that stops in between
  // would order the same shot once more.
  const job = db.transaction(() => {
    const made = addInflightJob({
      provider: role,
      originalProvider: provider,
      prompt: composedPrompt,
      model: effectiveModel,
      duration: project.durationPerShot || 5,
      resolution: project.resolution    || '720p',
      aspectRatio: project.aspectRatio  || '16:9',
      steps: effectiveSteps,
      style: 'cinematic',
      audio: true,
      imageUrl: startImageUrl,
      generateCaption: false,
      withMusic: perShotMusic,
      musicPrompt: perShotMusic ? action : '',
      seed: lockedSeed,
      motionStrength,
      negativePrompt,
      continuityFrameTime: Number.isFinite(frameTime) ? frameTime : null,
      vault: render.vault ? 1 : 0,
    });
    const shotJobIds = [...getCinemaRender(render.renderId).shotJobIds];
    shotJobIds[shotIndex] = made.videoId;
    updateCinemaRender(render.renderId, { shotJobIds });
    return made;
  }).immediate();

  // Director log line. Lands in the unified-by-render stream so the
  // user sees what the director did per shot.
  appendLog(job.videoId, 'video',
    `[director] ${compactSummary || `shot ${shotIndex + 1}`} · ` +
    `model=${effectiveModel} · seed=${lockedSeed} · motion=${motionStrength} · ` +
    `source=${isFirstShot ? (project.heroImageUrl ? 'hero_image' : 't2v') : `continuity_frame_-${(frameTime ?? 0.4).toFixed(2)}s`} · ` +
    `risk=${risk.score} ${risk.level}`,
    render.renderId);
  if (Array.isArray(removedDriftWords) && removedDriftWords.length) {
    appendLog(job.videoId, 'video',
      `[director] drift sanitized — removed: ${removedDriftWords.join(', ')}`,
      render.renderId);
  }
  const riskWarnings = Array.isArray(risk?.warnings) ? risk.warnings : [];
  if (riskWarnings.length) {
    for (const w of riskWarnings.slice(0, 3)) {
      appendLog(job.videoId, 'video', `[director] ⚠ ${w}`, render.renderId);
    }
  }

  publishJob({ provider, role, jobId: job.videoId, videoId: job.videoId })
    .catch((err) => logger.warn(`Cinema chain publish skipped: ${err.message}`));

  // Tag the new shot's jobId with the parent renderId so every log
  // line written by the worker (or by the postJobProgress controller)
  // lands in job_logs.cinemaRenderId. The unified
  // /api/cinema/render/:renderId/logs endpoint reads from there.
  tagJobsToRender(render.renderId, [job.videoId]);

  return job;
}

const now = () => new Date().toISOString();
const OVER = new Set(['completed', 'failed', 'cancelled']);

// The film out of all its shots. `before`: the joined video that stood in the row when this work began. Another one
// was made by an earlier attempt at the same work, and is ended or used instead of being made a second time.
async function joinShots(render, project, before) {
  const { renderId, projectId } = render;
  let id = render.combineJobId && render.combineJobId !== before ? render.combineJobId : null;
  if (!id) {
    const videoIds = render.shotJobIds.filter(Boolean);
    if (videoIds.length < 2) throw new Error(`Combine needs ≥2 source videos; got ${videoIds.length}`);
    const sources = videoIds.map((videoId, i) => {
      const url = getLocalVideo(videoId)?.videoUrl;
      if (!url) throw new Error(`Could not resolve videoUrl for ${videoId}`);
      return { url, title: `Shot ${i + 1}` };
    });
    updateCinemaRender(renderId, { phase: 'combining', status: 'combining' });
    id = createCombine({ sources, title: titleOf(project), vault: render.vault ? 1 : 0 }).id;
    updateCinemaRender(renderId, { combineJobId: id });
  }
  // Under the lane 'combine' its lines show up in the log of the whole film.
  tagJobsToRender(renderId, [String(id)]);
  if (!isMade(getCombine(id))) {
    try { await makeCombine(id, { renderId, title: titleOf(project), who: makerOf('cinema', projectId) ?? undefined }); } catch (err) { throw Object.assign(err, { combineId: id }); }
  }
  const made = { status: 'completed', completedAt: now() }, href = `/api/combine/file/${id}`;
  updateCinemaRender(renderId, { ...made, phase: 'done', finalDownloadHref: href });
  // The library of the cinema lists projects that are completed.
  updateCinemaProject(projectId, { ...made, outputUrl: href });
  appendLog(id, 'combine', `Cinema render ${renderId} complete · ${((getCombine(id).fileSize ?? 0) / 1024 / 1024).toFixed(1)} MB`);
  logger.info(`Cinema render ${renderId} complete → ${href}`);
}
const titleOf = (project) => `Cinema · ${(project.masterPrompt || project.projectId).slice(0, 60)}`;

// The picture a shot ends with: five from its last second, and the one nearest to -0.4 s is taken. The very last
// one is often the worst. If that way fails, the last one after all.
async function lastPicture(render, videoId, videoUrl) {
  try {
    const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'cinema-mp4-')), file = path.join(folder, 'in.mp4');
    try {
      const resp = await fetch(videoUrl, { signal: AbortSignal.timeout(VIDEO_DOWNLOAD_TIMEOUT_MS) });
      if (!resp.ok) throw new Error(`HTTP ${resp.status} downloading mp4 for frame extract`);
      await fs.writeFile(file, Buffer.from(await resp.arrayBuffer()));
      const chosen = await extractAndChooseContinuityFrame(file);
      if (chosen?.dataUrl) {
        appendLog(videoId, 'video', `[director] continuity frame chosen at -${(chosen.time ?? 0.4).toFixed(2)}s (of ${chosen.candidateCount} candidates)`, render.renderId);
        return { dataUrl: chosen.dataUrl, time: chosen.time };
      }
    } finally { fs.rm(folder, { recursive: true, force: true }).catch(() => {}); }
  } catch (err) {
    logger.warn(`Multi-frame extract failed renderId=${render.renderId}: ${err.message} — falling back to legacy last-frame`);
    appendLog(render.renderId, 'video', `[director] multi-frame extract failed (${err.message}); using legacy last-frame`, render.renderId);
  }
  return { dataUrl: await extractLastFrameToDataUrl(videoUrl), time: null };
}

async function orderNextShot(render, project, shotIndex, videoId) {
  const url = getLocalVideo(videoId)?.videoUrl, { renderId } = render;
  if (!url) throw new Error(`Could not resolve videoUrl for completed shot ${shotIndex}`);
  updateCinemaRender(renderId, { phase: 'extracting' });
  const { dataUrl, time } = await lastPicture(render, videoId, url);
  updateCinemaRender(renderId, { phase: 'uploading' });
  // Named after the shot it comes from, so a second time takes the place of the first.
  const frameUrl = (await uploadSourceImage(dataUrl, { id: `last-of-${videoId}` }))?.url;
  if (!frameUrl) throw new Error('Cloudinary upload returned no URL');
  // Somebody may have cancelled the film meanwhile.
  const current = getCinemaRender(renderId);
  if (!current || OVER.has(current.status)) return;
  updateCinemaRender(renderId, { phase: 'rendering', status: 'rendering', currentShotIndex: shotIndex });
  const job = await queueNextShot({ render: current, project, shotIndex, frameUrl, frameTime: time });
  logger.info(`Cinema chain advanced ${renderId}: shot ${shotIndex + 1}/${render.shotCount} queued as ${job.videoId}`);
}

// A shot has come: the next one is ordered, or the film is joined. The film and the shot are the name of this
// work, and what stood behind the shot when it began tells later whether it was done already.
//   args { renderId, videoId, next, combine }   next: the job of the shot after it, combine: the joined video
define('film', {
  queue: 'films',
  over(_ref, { renderId, videoId, next }) {
    const render = getCinemaRender(renderId), at = render?.shotJobIds.indexOf(videoId) ?? -1;
    if (at < 0 || OVER.has(render.status)) return true;
    return at < render.shotCount - 1 && (render.shotJobIds[at + 1] ?? null) !== next;
  },
  async run(_ref, { renderId, videoId, combine }) {
    const render = getCinemaRender(renderId), at = render?.shotJobIds.indexOf(videoId) ?? -1;
    if (at < 0) return;
    const project = getCinemaProject(render.projectId);
    if (!project) throw new Error(`Parent project ${render.projectId} not found`);
    if (at === render.shotCount - 1) await joinShots(render, project, combine);
    else await orderNextShot(render, project, at + 1, videoId);
  },
  fail(_ref, message, err, { renderId }) {
    const render = getCinemaRender(renderId);
    if (!render) return;
    const over = { status: 'failed', completedAt: now() };
    const film = err?.combineId ?? render.combineJobId, joined = film && getCombine(film);
    if (joined && !OVER.has(joined.status)) {
      failCombine(film, message ? RESTARTED : err.message);
      updateCinemaProject(render.projectId, { ...over, error: `Combine: ${message ? RESTARTED : err.message}`.slice(0, 800) });
    }
    const words = message ? RESTARTED : `${err.combineId ? 'Combine: ' : ''}${err.message}`;
    updateCinemaRender(renderId, { ...over, phase: 'failed', error: words.slice(0, 800) });
    appendLog(renderId, 'video', `[director] advance failed: ${words}`, renderId);
  },
  // A film whose last shot is there and behind it nothing. That also happens when the server was stopped in the
  // moment between taking a shot and going on with its film.
  unfinished: () => db.prepare(`SELECT renderId, updatedAt FROM cinema_renders WHERE status NOT IN ('completed', 'failed', 'cancelled')`).all().flatMap(({ renderId, updatedAt }) => {
    const render = getCinemaRender(renderId), at = render.shotJobIds.findLastIndex(Boolean);
    if (at < 0 || !getLocalVideo(render.shotJobIds[at])?.videoUrl) return [];       // not begun, or the PC has it
    return [{ ...work(render, render.shotJobIds[at]), at: Date.parse(updatedAt) }];
  }),
});
const RESTARTED = 'The server was restarted in the middle of this film. Its finished shots are kept: press Resume to go on.';
const work = (render, videoId) => ({
  ref: `${render.renderId}:${videoId}`,
  args: { renderId: render.renderId, videoId, next: render.shotJobIds[render.shotJobIds.indexOf(videoId) + 1] ?? null, combine: render.combineJobId ?? null },
});

// Public entry: the PC has handed in a video. If a film waits for it, it goes on. Whoever calls this doesn't wait.
export function notifyCinemaChainOfCompletion(completedJobId) {
  const render = findRenderForCompletedVideo(completedJobId);
  if (!render) return;
  const { ref, args } = work(render, completedJobId);
  begin('film', ref, args);
}

// notifyCinemaChainOfFailure — called when a shot fails terminally
// (worker exhausted retries). Flips the render to failed so the page
// shows the error + offers Resume.
export function notifyCinemaChainOfFailure(failedJobId, errorMessage) {
  if (!failedJobId) return;
  const render = findRenderForCompletedVideo(failedJobId);
  if (!render) return;
  updateCinemaRender(render.renderId, {
    status: 'failed',
    error:  `Shot ${(render.shotJobIds.indexOf(failedJobId) + 1)} failed: ${errorMessage || 'unknown'}`,
    completedAt: new Date().toISOString(),
  });
  logger.warn(`Cinema chain ${render.renderId} failed at shot job ${failedJobId}: ${errorMessage}`);
}
