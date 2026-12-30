// The worker's side of a job. The loop, the lease and the retries are the video
// editor's (services/editor/worker.js), which runs this at the lowest priority
// and only starts a job when the editor has nothing to do.

import fs from 'fs';
import path from 'path';
import { db } from './schema.js';
import { LIMITS } from './config.js';
import { jobDir, jobRow, resultOf, sourceOf } from './jobs.js';
import { assertWork, chargeWork, roomForResult } from './limits.js';
import { DEMUXERS, lengthOf, make } from './recipes.js';
import { FileError } from '../editor/errors.js';
import { ffmpeg, probe, readOwn } from '../editor/ffmpeg.js';
import { inspect } from '../editor/prepare.js';
import { remove, sizeOf } from '../editor/storage.js';

/** One job. The time it took counts for the address, also when it failed or was stopped. */
export async function runJob(j, options) {
  assertWork(j);
  const started = Date.now();
  try { await doJob(j, options); } finally { chargeWork(j, Date.now() - started); }
}

async function doJob(j, options) {
  const dir = jobDir(j.jobId); const source = sourceOf(j);
  if (!fs.existsSync(source)) throw new FileError('The uploaded file is missing. Please send it again.');
  if (!roomForResult()) throw new FileError('The server is short of space right now. Please try again later.', 'DISK_FULL');

  const end = Date.now() + options.timeoutMs;
  const quiet = { check: options.check, nice: 19 };
  // Looking for a late start in a file without an index shows no progress for a while
  const limits = () => ({ ...quiet, timeoutMs: Math.max(1, end - Date.now()), stallMs: 300_000, maxBytes: LIMITS.maxResultBytes });
  const facts = await inspect(source, j.format, quiet, LIMITS.maxSeconds);
  const seconds = facts.durationSec || await lengthOf(source, j.format, limits());
  if (!(seconds > 0)) throw new FileError('This file is empty or damaged.');
  if (seconds > LIMITS.maxSeconds + 1) throw new FileError(`This file is ${Math.round(seconds / 60)} minutes long. The limit is ${LIMITS.maxSeconds / 60} minutes.`, 'TOO_LONG');

  const target = path.join(dir, 'part');
  let last = { errors: '', seconds: 0 };          // of the newest ffmpeg run
  const made = await make(j.kind, JSON.parse(j.options), {
    facts, format: j.format, source, seconds, bytes: j.bytes, dir, target,
    async run(args, from, to, length = seconds) {
      let reached = 0;
      const { errors } = await ffmpeg(args, { ...limits(), onProgress(p) { reached = p.seconds; options.progress(from + (to - from) * Math.min(1, reached / length)); } });
      last = { errors, seconds: reached };
      return last;
    },
  });

  // Nothing counts as done before ffprobe has read it. Not every version can tell how long a GIF is.
  const { streams = [], format: box = {} } = await probe(readOwn(target, DEMUXERS[made.ext]), quiet);
  const long = made.ext === 'gif' ? last.seconds : Number(box.duration) || 0;
  if (!(long > 0) || !streams.some((s) => s.codec_type === j.kind.split('-')[0])) throw new FileError('There is nothing in the part you chose.');
  // ffmpeg makes what it can of half a file and calls that a success
  if (last.errors.trim() && long < made.seconds * 0.9 - 0.2) throw new FileError('This file is damaged or incomplete. Only a part of it can be read.');
  options.check();

  const out = resultOf({ ...j, outExt: made.ext });
  fs.renameSync(target, out);
  const saved = db.prepare("UPDATE toolbox_jobs SET status = 'done', progress = 1, bytes = ?, outExt = ?, seconds = ?, finishedAt = ? WHERE jobId = ?").run(sizeOf(out), made.ext, made.ext === 'gif' ? made.seconds : long, Date.now(), j.jobId).changes;
  if (saved) await removeLeftovers(jobRow(j.jobId)); else await remove(dir);
}

/** Everything in the folder of a finished job but its result. */
export async function removeLeftovers(j) {
  for (const name of fs.readdirSync(jobDir(j.jobId))) if (name !== path.basename(resultOf(j))) await remove(path.join(jobDir(j.jobId), name));
}

/** What services/editor/worker.js needs to know about these jobs. */
export const toolboxKind = {
  timeoutMs: LIMITS.jobMs,
  load(id) {
    db.prepare("UPDATE toolbox_jobs SET status = 'running' WHERE jobId = ? AND status = 'queued'").run(id);
    const j = jobRow(id);
    return j?.status === 'running' ? j : null;
  },
  alive: (id) => !!jobRow(id),
  run: runJob,
  progress: db.prepare('UPDATE toolbox_jobs SET progress = @p WHERE jobId = @id'),
  release: (id) => db.prepare("UPDATE toolbox_jobs SET status = 'queued', progress = 0 WHERE jobId = ? AND status = 'running'").run(id),
  fail: (id, message) => db.prepare("UPDATE toolbox_jobs SET status = 'failed', error = ?, bytes = 0, finishedAt = ? WHERE jobId = ?").run(message, Date.now(), id),
  cleanUp: (id) => (jobRow(id)?.status === 'done' ? null : remove(jobDir(id))),
};
