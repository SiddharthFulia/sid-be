// Every kind of work on this server, in words for the owner, and what a restart does to it.
//
//   normal, force   finishes       is given time to end; if that is not enough, it goes back or begins again
//                   goes-back      back into its queue, somebody takes it again
//                   begins-again   from what was written down about it
//                   goes-on        from where it was
//                   ends           is over, its visitor has to send it again
//
// Two thirds of this is not in the memory of the API but in the tables: messages and the editor have
// processes of their own, the PC stands somewhere else. So LISTS asks the tables, by their indexes on the
// status. Never a name, a prompt or a file of a visitor: only the kind, when it began and how far it is.

import { db } from '../../aiVideo/db.js';
import { WAITS_FOR_PC } from '../../aiVideo/roomStore.js';
import { KIND as PROGRAM } from '../../judge/atWork.js';
import { idOf } from './atwork.js';

export const KINDS = {
  // In the API
  combine: { where: 'api', label: 'Joining videos', normal: 'finishes', force: 'begins-again' },
  film: { where: 'api', label: 'A film on the way to its next shot', normal: 'finishes', force: 'begins-again' },
  room: { where: 'api', label: 'Looking at the video of a room', normal: 'finishes', force: 'begins-again' },
  picture: { where: 'api', label: 'Restyling a picture', normal: 'finishes', force: 'begins-again' },
  download: { where: 'api', label: 'Downloading a video', normal: 'finishes', force: 'begins-again' },
  order: { where: 'api', label: 'An order for the PC that could not be sent yet', normal: 'goes-on', force: 'goes-on' },
  cut: { where: 'api', label: 'Cutting a video', normal: 'finishes', force: 'ends' },
  keep: { where: 'api', label: 'Adding a video to the library', normal: 'finishes', force: 'ends' },
  upload: { where: 'api', label: 'A file that comes in', normal: 'finishes', force: 'ends' },
  piece: { where: 'api', label: 'A piece of a large file that comes in', normal: 'goes-on', force: 'goes-on' },
  result: { where: 'api', label: 'A result that the PC hands in', normal: 'finishes', force: 'goes-on' },
  answer: { where: 'api', label: 'An answer that takes longer', normal: 'finishes', force: 'ends' },
  // Messages
  chat: { where: 'messages', label: 'An answer of the agents', normal: 'finishes', force: 'goes-back' },
  check: { where: 'messages', label: 'A check of the queue', normal: 'finishes', force: 'goes-back' },
  // Editor and tools
  clip: { where: 'editor', label: 'Preparing a file for the editor', normal: 'finishes', force: 'goes-back' },
  sound: { where: 'editor', label: 'Cleaning the sound of a video', normal: 'finishes', force: 'goes-back' },
  export: { where: 'editor', label: 'Making a film in the editor', normal: 'finishes', force: 'goes-back' },
  tool: { where: 'editor', label: 'A file in the tools', normal: 'finishes', force: 'goes-back' },
  // The room for programs of visitors
  program: { ...PROGRAM },
  // Children of the API
  learning: { where: 'learning', label: 'A model that learns', normal: 'finishes', force: 'begins-again' },
  file: { where: 'learning', label: 'A model that learns from a large file', normal: 'goes-on', force: 'goes-on' },
  match: { where: 'rooms', label: 'Matches of /play', normal: 'goes-on', force: 'goes-on' },
  // The PC with the graphics card. It keeps its work until this server has the result
  ...Object.fromEntries(Object.entries({
    video: 'A video', image: 'A picture', lipsync: 'A lip sync', sounds: 'Sound', model: 'A 3D model', face: 'A face in a video', fetch: 'A download',
    furnish: 'A room with its new furniture', watch: 'A video that is watched for people', train: 'A model that learns',
  }).map(([kind, what]) => [kind, { where: 'pc', label: `${what} on the PC`, normal: 'goes-on', force: 'goes-on' }])),
};
/** Which of our three processes a kind runs in, for the restart of one of them. The PC belongs to none. */
export const HOME = { api: 'sid-be', rooms: 'sid-be', learning: 'sid-be', messages: 'sid-be-consumer', editor: 'sid-be-editor' };

const ms = (v) => (v === null || v === undefined ? null : typeof v === 'number' ? v : Date.parse(v) || null);
/** An item as the page gets it. */
export function shape({ id, kind, at, progress, label }) {
  const k = KINDS[kind], from = ms(at);
  return { id, kind, label: label ?? k.label, where: k.where, startedAt: from === null ? null : new Date(from).toISOString(), progress: progress === null || progress === undefined ? null : Math.round(Math.min(1, Math.max(0, progress)) * 100) / 100, normal: k.normal, force: k.force };
}

// ── What the tables know ────────────────────────────────────────

// A part of the server makes its tables when it is there, so one may be missing. Asked again after a minute.
const kept = new Map();
export function ask(sql, values = {}) {
  const was = kept.get(sql);
  if (was?.missing > Date.now()) return [];
  try {
    const question = was?.question ?? db.prepare(sql);
    if (!was?.question) kept.set(sql, { question });
    return question.all(values);
  } catch (err) {
    if (!/no such (table|column)/.test(err.message)) throw err;
    kept.set(sql, { missing: Date.now() + 60_000 });
    return [];
  }
}

// A PC that was switched off in the middle leaves its row behind. After that long it is no work any more.
const LOST = 6 * 3600_000;
const onPc = (kind, table, ref, began = 'startedAt', part = 'NULL', more = '') => ({
  kind, sql: `SELECT ${ref} AS ref, COALESCE(${began}, createdAt) AS at, ${part} AS progress FROM ${table} WHERE status = 'processing' AND createdAt > @day ${more} AND COALESCE(${began}, createdAt) > @lost ORDER BY createdAt LIMIT 20`,
});
const PC = [
  onPc('video', 'jobs', 'videoId', 'startedAt', 'CAST(progressStep AS REAL) / NULLIF(progressTotal, 0)'),
  onPc('image', 'enhanced_images', 'imageId', 'startedAt', 'NULL', "AND engine <> 'cloud'"),
  onPc('lipsync', 'lipsync_jobs', 'jobId'),
  onPc('sounds', 'audio_jobs', 'jobId'),
  onPc('model', 'mesh_jobs', 'jobId'),
  onPc('face', 'deepfake_jobs', 'jobId'),
  onPc('fetch', 'yt_jobs', 'id', 'NULL', 'progress / 100.0', "AND worker = 'home'"),
  { kind: 'furnish', sql: `SELECT jobId AS ref, renderStartedAt AS at, NULL AS progress FROM room_jobs WHERE status = 'rendering' AND createdAt > @day AND renderStartedAt > @lost AND progressMessage <> '${WAITS_FOR_PC}' LIMIT 20` },
  { kind: 'watch', sql: "SELECT id AS ref, started_at AS at, NULL AS progress FROM sessions WHERE status IN ('processing', 'live') AND created_at > @day AND started_at > @lost LIMIT 20" },
  { kind: 'train', sql: "SELECT id AS ref, startedAt AS at, CAST(step AS REAL) / NULLIF(steps, 0) AS progress FROM ml_runs WHERE lane = 'gpu' AND status = 'running' LIMIT 20" },
];
const HERE = [
  { kind: 'chat', sql: "SELECT runId AS ref, startedAt AS at, NULL AS progress FROM swarm_runs WHERE status = 'running' LIMIT 50" },
  {
    kind: (row) => ({ process: 'clip', clean: 'sound', render: 'export', toolbox: 'tool' })[row.what], sql: `SELECT j.kind AS what, j.kind || ':' || j.refId AS ref, COALESCE(r.startedAt, j.createdAt) AS at, COALESCE(m.progress, r.progress, t.progress) AS progress FROM editor_jobs j
      LEFT JOIN editor_media m ON j.kind = 'process' AND m.mediaId = j.refId LEFT JOIN editor_renders r ON j.kind = 'render' AND r.renderId = j.refId LEFT JOIN toolbox_jobs t ON j.kind = 'toolbox' AND t.jobId = j.refId
      WHERE j.status = 'running' AND j.leaseUntil > @now`,
  },
  {
    kind: (row) => (row.what === 'file' ? 'file' : 'learning'), sql: `SELECT kind AS what, id AS ref, startedAt AS at, CASE WHEN kind = 'file' THEN CAST(pass * parts + part AS REAL) / NULLIF(passes * parts, 0)
      ELSE CAST(step AS REAL) / NULLIF(steps, 0) END AS progress FROM ml_runs WHERE lane = 'server' AND status = 'running' LIMIT 20`,
  },
];
const list = (lists, now) => lists.flatMap(({ kind, sql }) => ask(sql, { now, day: new Date(now - 7 * 86_400_000).toISOString(), lost: new Date(now - LOST).toISOString() })
  .map(({ what, ref, at, progress }) => { const name = typeof kind === 'string' ? kind : kind({ what }); return { id: idOf(name, ref), kind: name, ref: String(ref), at, progress }; }));
/** What the consumer, the editor's worker and the trainings of this server work on. */
export const inTables = (now = Date.now()) => list(HERE, now);
/** What the PC works on, as far as the tables know. */
export const onThePc = (now = Date.now()) => list(PC, now);

const queued = (queue, table, more = '') => ({ queue, sql: `SELECT count(*) AS n FROM ${table} WHERE status = 'queued' ${more}` });
const QUEUES = [
  queued('Agent chat', 'swarm_runs'), queued('Editor', 'editor_jobs', "AND lane <> 'toolbox'"), queued('Tools', 'editor_jobs', "AND lane = 'toolbox'"),
  queued('Learning on the server', 'ml_runs', "AND lane = 'server'"), queued('Learning on the PC', 'ml_runs', "AND lane = 'gpu'"),
  queued('Videos', 'jobs'), queued('Pictures', 'enhanced_images'), queued('Lip sync', 'lipsync_jobs'), queued('Sound', 'audio_jobs'), queued('3D models', 'mesh_jobs'), queued('Faces', 'deepfake_jobs'), queued('Downloads', 'yt_jobs'),
  { queue: 'Furnished rooms', sql: `SELECT count(*) AS n FROM room_jobs WHERE status = 'rendering' AND progressMessage = '${WAITS_FOR_PC}'` },
];
/** How many wait in each line. Only those with somebody in them. */
export const waiting = () => QUEUES.map(({ queue, sql }) => ({ queue, count: ask(sql)[0]?.n ?? 0 })).filter((q) => q.count > 0);
