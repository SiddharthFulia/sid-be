// Jobs as the API sees them: taking the file in, following a job, deleting it.
// The work is done by workers/videoEditor.js (run.js); the queue is the editor's.
//
//   data/toolbox/<jobId>/source, later out.<ext>

import fs from 'fs';
import path from 'path';
import { db } from './schema.js';
import { DATA_DIR, LIMITS } from './config.js';
import { readOptions } from './kinds.js';
import { assertRoom, returnJob, takeJob } from './limits.js';
import { deleteAllWork } from './work.js';
import { EditorError, notFound } from '../editor/errors.js';
import { cancelJobs, enqueue, positionOf } from '../editor/jobs.js';
import { size } from '../editor/limits.js';
import { cleanName } from '../editor/media.js';
import { downloadName } from '../editor/serve.js';
import { FORMATS, sniff } from '../editor/sniff.js';
import { isId, makeDir, newId, remove } from '../editor/storage.js';
import { signSteadyLink } from '../auth/vault.js';
import { place } from '../queues/keys.js';

const HOUR = 3_600_000;
const HEAD = 4096;                 // bytes that tell what a file is
const BEAT = 5_000;
const LOST = 120_000;              // an upload that brought nothing for this long is dead

export function jobDir(id) {
  if (!isId(id)) throw new Error('not a job id');
  return path.join(DATA_DIR, id);
}
export const sourceOf = (j) => path.join(jobDir(j.jobId), 'source');
export const resultOf = (j) => path.join(jobDir(j.jobId), `out.${j.outExt}`);
export const outName = (j) => downloadName(j.name.replace(/\.[^.]*$/, ''), j.outExt);

// What a link is signed for
export const linkKey = (id) => `toolbox:${id}`;
const expiry = (j) => (j.finishedAt ? j.finishedAt + LIMITS.resultHours * HOUR : null);
const shown = (j) => !!j && j.status !== 'uploading' && !(j.finishedAt && expiry(j) < Date.now());

export function jobShape(j) {
  const done = j.status === 'done';
  return {
    id: j.jobId, kind: j.kind, name: j.name, status: j.status, position: j.status === 'queued' ? positionOf(j.jobId, 'toolbox') : 0, progress: j.progress, error: j.error,
    outName: done ? outName(j) : null, outBytes: done ? j.bytes : null, seconds: j.seconds,
    url: done ? `/api/toolbox/files/${j.jobId}?t=${signSteadyLink(linkKey(j.jobId))}` : null, createdAt: j.createdAt, expiresAt: expiry(j),
  };
}

const getStmt = db.prepare('SELECT * FROM toolbox_jobs WHERE jobId = ?');
export const jobRow = (id) => getStmt.get(id);
/** The row, or the same 404 for a missing job and for somebody else's. */
export function jobFor({ ownerId }, id) {
  const j = getStmt.get(id);
  if (!shown(j) || j.ownerId !== ownerId) throw notFound('That job');
  return j;
}
export const listJobs = ({ ownerId }) => db.prepare('SELECT * FROM toolbox_jobs WHERE ownerId = ? ORDER BY createdAt DESC, rowid DESC').all(ownerId).filter(shown).map(jobShape);

/** For a signed link, which doesn't say whose it is. */
export function finishedJob(id) {
  const j = getStmt.get(id);
  if (!shown(j) || j.status !== 'done') throw notFound('That file');
  return j;
}

// ── A new job ──────────────────────────────────────────────────

const activeStmt = (where) => db.prepare(`SELECT COUNT(*) FROM toolbox_jobs WHERE (status IN ('queued', 'running') OR (status = 'uploading' AND aliveUntil >= @now)) ${where}`).pluck();
const [byOwner, byIp, byAll] = ['AND ownerId = @ownerId', 'AND ipHash = @ipHash', ''].map(activeStmt);

const beginTx = db.transaction((who, j) => {
  const at = { ...who, now: j.now };
  if (byOwner.get(at) >= LIMITS.jobsAtOnce || byIp.get(at) >= LIMITS.ipJobsAtOnce) throw new EditorError(429, 'TOO_MANY_JOBS', 'Your other jobs are still waiting. Let one finish or delete it first.');
  if (byAll.get(at) >= LIMITS.jobQueue) throw new EditorError(503, 'BUSY', 'A lot of jobs are waiting right now. Please try again later.');
  assertRoom(who, j.bytes, j.now);
  takeJob(who, j.bytes);
  db.prepare(`INSERT INTO toolbox_jobs (jobId, ownerId, ipHash, name, kind, options, status, bytes, aliveUntil, createdAt)
    VALUES (@jobId, @ownerId, @ipHash, @name, @kind, @options, 'uploading', @bytes, @now + ${LOST}, @now)`).run({ ...who, ...j });
});

const queueTx = db.transaction((jobId, bytes, format) => {
  if (!db.prepare("UPDATE toolbox_jobs SET status = 'queued', bytes = ?, format = ? WHERE jobId = ? AND status = 'uploading'").run(bytes, format, jobId).changes) throw notFound('That job');
  enqueue('toolbox', jobId);
});
const aliveStmt = db.prepare("UPDATE toolbox_jobs SET aliveUntil = ? WHERE jobId = ? AND status = 'uploading'");

const tooLarge = () => new EditorError(413, 'TOO_LARGE', `That file is too large. The limit is ${size(LIMITS.maxFileBytes)}.`);
function formatOf(head) {
  const format = sniff(head);
  if (!format || (FORMATS[format].image && format !== 'gif')) throw new EditorError(415, 'UNSUPPORTED', 'That is not a video or sound this tool can open. Use MP4, MOV, WebM, MKV, AVI, MPEG, TS, GIF, MP3, WAV, M4A, AAC, OGG or FLAC.');
  return format;
}

/** Writes the body of a request to disk as it comes. */
async function receive(req, jobId) {
  const file = await fs.promises.open(sourceOf({ jobId }), 'wx', 0o600);
  let bytes = 0; let head = Buffer.alloc(0); let format = null; let next = Date.now() + BEAT;
  try {
    // Not closed when this stops early: the answer has to get back on the same connection.
    for await (const part of req.iterator({ destroyOnReturn: false })) {
      bytes += part.length;
      if (bytes > LIMITS.maxFileBytes) throw tooLarge();
      if (!format) { head = Buffer.concat([head, part]); if (head.length >= HEAD) format = formatOf(head); }
      await file.appendFile(part);
      if (Date.now() > next) {
        next = Date.now() + BEAT;
        if (!aliveStmt.run(next + LOST, jobId).changes) throw notFound('That job');
      }
    }
  } finally { await file.close(); }
  return { bytes, format: format || formatOf(head) };
}

export async function createJob(who, { kind, name, options }, req) {
  const checked = JSON.stringify(readOptions(kind, options));
  // Without a length, room for the largest file is kept until it is here.
  const announced = Number(req.headers['content-length']) || LIMITS.maxFileBytes;
  if (announced > LIMITS.maxFileBytes) throw tooLarge();
  const jobId = newId(), now = Date.now();
  beginTx.immediate(who, { jobId, kind, name: cleanName(name), options: checked, bytes: announced, now });
  try {
    makeDir(jobDir(jobId));
    const { bytes, format } = await receive(req, jobId);
    place(req, 'tool', () => { queueTx(jobId, bytes, format); return { jobId }; });
  } catch (err) {
    req.resume();                  // a browser reads the answer only when it could send everything
    await dropJob(jobId);
    returnJob(who, now);
    if (err.code === 'ENOSPC') throw new EditorError(507, 'DISK_FULL', 'The server is out of space. Please try again later.');
    if (req.errored) throw new EditorError(400, 'CUT_OFF', 'The upload was cut off. Please send the file again.');
    throw err;
  }
  return jobShape(jobRow(jobId));
}

// ── Deleting ───────────────────────────────────────────────────

/** Row, queue entry and files. A worker that is busy with it notices and stops. */
export async function dropJob(jobId) {
  db.transaction(() => { cancelJobs(jobId); db.prepare('DELETE FROM toolbox_jobs WHERE jobId = ?').run(jobId); }).immediate();
  await remove(jobDir(jobId));
}
export const deleteJob = (who, id) => dropJob(jobFor(who, id).jobId);

/** Everything the server has of a key. */
export async function deleteAll(who) {
  deleteAllWork(who);
  for (const id of db.prepare('SELECT jobId FROM toolbox_jobs WHERE ownerId = ?').pluck().all(who.ownerId)) await dropJob(id);
}
