// The lines. Each says where its jobs have their own row, how that row calls the states of a message, and how it is
// written when a message begins, goes back or is given up. What the pages read is always the job's own row.
//
//   at         the name at the broker, or several of them, and then to(body) says which
//   attempts   how often somebody may begin
//   holdMs     how long whoever works on it is believed without a word
//   again      sent again after the broker has had it once. Not videos: the PC asks for those over HTTP as well
//   ours       is it a job for the PC? Some tables have jobs of the API too, and those get no message
//   body       what is sent, made from the row, for a job that has no message yet
//   places     how many at once, for what this server does itself. The PC decides for its own
//   anew       like back, when the owner puts one that is over into the line again

import { db } from '../aiVideo/db.js';
import { updateAudioJob } from '../aiVideo/audioStore.js';
import { updateDeepfakeJob } from '../aiVideo/deepfakeStore.js';
import { updateImage } from '../aiVideo/enhancedImageStore.js';
import { updateLipsyncJob } from '../aiVideo/lipsyncStore.js';
import { updateMeshJob } from '../aiVideo/meshStore.js';
import { WAITS_FOR_PC, markFailed, updateProgress } from '../aiVideo/roomStore.js';
import { updateJobNow } from '../aiVideo/storage.js';
import { updateSession } from '../sentinel/store.js';
import { updateJob as updateDownload } from '../ytdl/store.js';

const HOUR = 3_600_000;
const STATES = { queued: 'queued', processing: 'processing', completed: 'finished', failed: 'failed', cancelled: 'stopped' };
const iso = () => new Date().toISOString();

/** A job whose row has status, startedAt, completedAt, error and workerId. */
const simple = (label, at, table, id, update, { where = '1', fields = 'NULL', body, ...more } = {}) => {
  const one = db.prepare(`SELECT status, ${fields} FROM ${table} WHERE ${id} = ?`), ours = db.prepare(`SELECT 1 FROM ${table} WHERE ${id} = ? AND ${where}`);
  return {
    label, where: 'PC', at: [at].flat(), attempts: 3, holdMs: 6 * HOUR, again: true,
    own: (key) => STATES[one.get(key)?.status] ?? null,
    ours: (key) => !!ours.get(key),
    begin: (key, worker) => update(key, { status: 'processing', startedAt: iso(), ...(worker && { workerId: worker }) }),
    back: (key) => update(key, { status: 'queued', startedAt: null, completedAt: null, error: null, workerId: null }),
    fail: (key, error) => update(key, { status: 'failed', error, completedAt: iso() }),
    body: (key) => { const row = one.get(key); return row && body ? body(key, row) : null; },
    orphans: `SELECT CAST(${id} AS TEXT) AS key FROM ${table} t WHERE status = 'queued' AND ${where}`,
    ...more,
  };
};

const videoReady = db.prepare('SELECT 1 FROM videos WHERE videoId = ?'), videoTries = db.prepare('SELECT attemptCount FROM jobs WHERE videoId = ?').pluck();
const room = db.prepare('SELECT status, progressMessage AS said FROM room_jobs WHERE jobId = ?');
const session = db.prepare("SELECT status FROM sessions WHERE id = ? AND mode = 'upload'");       // the others go to the PC without a message
const LIVE = { queued: 'queued', processing: 'processing', live: 'processing', done: 'finished', error: 'failed' };

const video = simple('Videos', ['video_fast_queue', 'video_quality_queue'], 'jobs', 'videoId', updateJobNow, {
  again: false, to: (body) => (body?.provider === 'optimized' ? 'video_fast_queue' : 'video_quality_queue'),
  fields: 'originalProvider AS provider', body: (videoId, { provider }) => (provider === 'worker' ? null : { jobId: videoId, videoId, provider, role: 'local' }),
});
export const LANES = {
  // A video that is ready moves to another table. Its row counts its attempts too.
  video: { ...video, own: (key) => video.own(key) ?? (videoReady.get(key) ? 'finished' : null), anew: (key) => updateJobNow(key, { status: 'queued', startedAt: null, completedAt: null, error: null, workerId: null, attemptCount: 0 }),
    free: (key) => updateJobNow(key, { attemptCount: Math.max(0, (videoTries.get(key) ?? 0) - 1) }) },
  image: simple('Pictures', 'image_enhance_queue', 'enhanced_images', 'imageId', updateImage, { where: "engine <> 'cloud'", fields: 'type, engine, presetId', body: (imageId, { type, engine, presetId }) => ({ imageId, type, engine, presetId }) }),
  lipsync: simple('Lip sync', 'lipsync_queue', 'lipsync_jobs', 'jobId', updateLipsyncJob, { fields: 'model', body: (jobId, { model }) => ({ jobId, model }) }),
  audio: simple('Sound', 'audio_queue', 'audio_jobs', 'jobId', updateAudioJob, { fields: 'kind, model', body: (jobId, { kind, model }) => ({ jobId, kind, model }) }),
  mesh: simple('3D models', 'mesh_queue', 'mesh_jobs', 'jobId', updateMeshJob, { fields: 'model', body: (jobId, { model }) => ({ jobId, model }) }),
  deepfake: simple('Faces', 'deepfake_queue', 'deepfake_jobs', 'jobId', updateDeepfakeJob, { fields: 'kind, model', body: (jobId, { kind, model }) => ({ jobId, kind, model }) }),
  // Its row says rendering from the order on. Whether it still waits stands in the words of its progress.
  room: {
    label: 'Furnished rooms', where: 'PC', at: ['room_queue'], attempts: 3, holdMs: 6 * HOUR, again: true,
    own: (key) => { const r = room.get(key); return r?.status === 'rendering' ? (r.said === WAITS_FOR_PC ? 'queued' : 'processing') : { completed: 'finished', failed: 'failed' }[r?.status] ?? null; },
    begin: (key, worker) => updateProgress(key, 'The PC has begun', worker),
    back: (key) => { db.prepare("UPDATE room_jobs SET status = 'rendering', error = NULL WHERE jobId = ?").run(key); updateProgress(key, WAITS_FOR_PC); },
    fail: (key, error) => markFailed(key, error),
    body: (jobId) => ({ jobId, kind: 'room-render' }),
    orphans: `SELECT jobId AS key FROM room_jobs t WHERE status = 'rendering' AND progressMessage = '${WAITS_FOR_PC}'`,
  },
  download: simple('Downloads', 'yt_queue', 'yt_jobs', 'id', updateDownload, { where: "worker = 'home'", body: (id) => ({ jobId: Number(id) }) }),
  // What is sent names the video and the faces to look for, so it can't be made from the row alone.
  live: {
    label: 'Live and watched videos', where: 'PC', at: ['live.process'], attempts: 3, holdMs: 6 * HOUR, again: true, keeps: true,
    own: (key) => LIVE[session.get(key)?.status] ?? null,
    begin: (key) => updateSession(key, { status: 'processing', started_at: iso() }),
    back: (key) => updateSession(key, { status: 'queued', started_at: null, ended_at: null, error: null }),
    fail: (key, error) => updateSession(key, { status: 'error', error, ended_at: iso() }),
    body: () => null,
  },
  // A message of its own: there is no job behind it, only what it leaves in its history.
  keepalive: { label: 'Checks of the queue', where: 'server', at: ['keep_alive'], attempts: 3, holdMs: 60_000, again: true, keeps: true, places: Math.max(1, parseInt(process.env.QUEUE_PLACES_KEEPALIVE ?? '2', 10) || 2) },
};
const BY_NAME = new Map(Object.entries(LANES).flatMap(([name, l]) => [[name, name], ...l.at.map((at) => [at, name])]));
/** The line of a name, ours or the broker's. */
export const laneOf = (name) => (typeof name === 'string' ? BY_NAME.get(name) ?? null : null);
