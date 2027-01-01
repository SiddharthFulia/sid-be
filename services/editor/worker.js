// The loop that does the slow work: one lane prepares uploads, the other renders,
// one job at a time each. It runs in a process of its own (workers/videoEditor.js),
// which can add lanes of other parts of the site.

import crypto from 'crypto';
import logger from '../../helpers/logger.js';
import { db } from './schema.js';
import { signIn } from '../care/work/atwork.js';
import { RUN } from './config.js';
import { FileError, Interrupted } from './errors.js';
import { claim, freeAll, renew, release, retry, finish, workerBeat, workerGone } from './jobs.js';
import { stopAll } from './ffmpeg.js';
import { prepareMedia, cleanSound } from './prepare.js';
import { renderProject } from './render.js';
import { mediaDir, renderDir, remove } from './storage.js';
import { repair } from './sweep.js';

const owner = crypto.randomBytes(8).toString('hex');
const SORRY = 'The server could not finish this. Please try again.';
let closing = false, resting = false;
const active = new Set();

const mediaRow = (id) => db.prepare('SELECT * FROM editor_media WHERE mediaId = ?').get(id);
const renderRow = (id) => db.prepare('SELECT * FROM editor_renders WHERE renderId = ?').get(id);

const KINDS = {
  process: {
    load: (id) => { const m = mediaRow(id); return m?.status === 'processing' ? m : null; },
    alive: (id) => !!mediaRow(id),
    run: prepareMedia,
    progress: db.prepare('UPDATE editor_media SET progress = @p WHERE mediaId = @id'),
    fail: (id, message) => db.prepare("UPDATE editor_media SET status = 'failed', error = ?, updatedAt = ? WHERE mediaId = ?").run(message, Date.now(), id),
    cleanUp: (id) => (mediaRow(id) ? null : remove(mediaDir(id))),
  },
  clean: {
    load: (id) => { const m = mediaRow(id); return m?.status === 'ready' ? m : null; },
    alive: (id) => !!mediaRow(id),
    run: cleanSound,
    fail: (id) => db.prepare("UPDATE editor_media SET cleanStatus = 'failed' WHERE mediaId = ?").run(id),
    cleanUp: (id) => (mediaRow(id) ? null : remove(mediaDir(id))),
  },
  render: {
    load(id) {
      const r = renderRow(id);
      if (!r || !['queued', 'running'].includes(r.status)) return null;
      db.prepare("UPDATE editor_renders SET status = 'running', startedAt = COALESCE(startedAt, ?) WHERE renderId = ?").run(Date.now(), id);
      return renderRow(id);
    },
    alive: (id) => !!renderRow(id),
    stopped: (id) => !!renderRow(id)?.stopRequested,
    run: renderProject,
    timeoutMs: RUN.renderMs,
    progress: db.prepare('UPDATE editor_renders SET progress = @p WHERE renderId = @id'),
    release: (id) => db.prepare("UPDATE editor_renders SET status = 'queued' WHERE renderId = ? AND status = 'running'").run(id),
    fail: (id, message) => db.prepare("UPDATE editor_renders SET status = 'failed', error = ?, doc = NULL, drawings = NULL, ipHash = NULL, finishedAt = ? WHERE renderId = ?").run(message, Date.now(), id),
    stop: (id) => db.prepare("UPDATE editor_renders SET status = 'stopped', doc = NULL, drawings = NULL, ipHash = NULL, finishedAt = ? WHERE renderId = ?").run(Date.now(), id),
    cleanUp: (id) => (renderRow(id)?.status === 'done' ? null : remove(renderDir(id))),
  },
};

const SHOWN = { process: 'clip', clean: 'sound', render: 'export', toolbox: 'tool' };      // in services/care/work/kinds.js

async function work(job, me) {
  const kind = KINDS[job.kind]; const id = job.refId;
  if (job.attempt > RUN.attempts) { kind.fail(id, SORRY); finish(job); await kind.cleanUp(id); return; }
  const row = kind.load(id);
  if (!row) { finish(job); await kind.cleanUp(id); return; }

  let lost = null; let shown = 0;
  const beat = setInterval(() => { try { if (!renew(job)) lost ||= 'gone'; else if (kind.stopped?.(id)) lost ||= 'stopped'; } catch (err) { logger.warn(`[editor] lease: ${err.message}`); } }, RUN.beatMs);
  const watch = setInterval(() => { try { if (!kind.alive(id)) lost ||= 'gone'; else if (kind.stopped?.(id)) lost ||= 'stopped'; } catch { /* next time */ } }, 500);
  const options = {
    // Called often by everything that takes time.
    check() { if (closing) throw new Interrupted('shutdown'); if (lost) throw new Interrupted(lost); },
    progress(p) { me.progress(p); const now = Date.now(); if (now - shown > 700) { shown = now; kind.progress?.run({ p: Math.min(0.99, p), id }); } },
    timeoutMs: kind.timeoutMs ?? RUN.processMs,
  };
  const started = Date.now();
  try {
    await kind.run(row, options);
    finish(job);
    logger.info(`[editor] ${job.kind} ${id} done in ${((Date.now() - started) / 1000).toFixed(1)} s`);
  } catch (err) {
    const why = err instanceof Interrupted ? err.reason : null;
    if (job.kind === 'render') db.prepare('UPDATE editor_renders SET workMs = workMs + ? WHERE renderId = ?').run(Date.now() - started, id);
    if (why === 'shutdown' || closing) { kind.release?.(id); release(job); logger.info(`[editor] ${job.kind} ${id} handed back`); }
    else if (why === 'stopped') { kind.stop(id); finish(job); await kind.cleanUp(id); }
    else if (why === 'gone') { finish(job); await kind.cleanUp(id); }
    else if (err instanceof FileError) { logger.warn(`[editor] ${job.kind} ${id} refused: ${err.message}`); kind.fail(id, err.message); finish(job); await kind.cleanUp(id); }
    else {
      logger.error(`[editor] ${job.kind} ${id} attempt ${job.attempt}: ${err.stack || err.message}`);
      if (job.attempt >= RUN.attempts) { kind.fail(id, SORRY); finish(job); await kind.cleanUp(id); } else { kind.release?.(id); retry(job); }
    }
  } finally { clearInterval(beat); clearInterval(watch); }
}

async function lane(name) {
  while (!closing) {
    let job = null;
    try { job = resting ? null : claim(name, owner); } catch (err) { logger.warn(`[editor] queue: ${err.message}`); }
    if (job) {
      const me = signIn(SHOWN[job.kind], `${job.kind}:${job.refId}`);
      const doing = work(job, me).catch((err) => logger.error(`[editor] ${job.kind} ${job.refId}: ${err.stack || err.message}`)).finally(() => { me.signOut(); active.delete(doing); });
      active.add(doing);
      await doing;
    } else await new Promise((r) => { setTimeout(r, RUN.pollMs); });
  }
}

/**
 * `more`: { [name]: kind like the ones in KINDS }, each with a lane of the same name.
 * alone: the worker before this one is gone, nobody has to wait until its leases run out.
 */
export function startWorker(more = {}, { alone = false } = {}) {
  Object.assign(KINDS, more);
  workerBeat();
  const timer = setInterval(() => { try { if (!closing) workerBeat(); } catch { /* next time */ } }, 10_000);
  timer.unref();
  if (alone) freeAll();
  try { repair(); } catch (err) { logger.warn(`[editor] repair: ${err.message}`); }
  for (const name of ['media', 'render', ...Object.keys(more)]) lane(name);
  logger.info(`[editor] worker ready (${RUN.threads} threads)`);
}

/** The server is about to restart: no new job begins, what is at work goes on. */
export const restWorker = (on) => { resting = on; };

/** Stops ffmpeg, hands the jobs back and waits until that is saved. */
export async function stopWorker() {
  closing = true;
  stopAll();
  await Promise.race([Promise.allSettled([...active]), new Promise((r) => { setTimeout(r, 6_000); })]);
  try { workerGone(); } catch { /* it shows as gone after 45 s anyway */ }
}
