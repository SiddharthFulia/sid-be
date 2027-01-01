// Cleaning up, once an hour from crons/toolboxSweeper.js, also after a crash.

import fs from 'fs';
import path from 'path';
import { db } from './schema.js';
import { DATA_DIR, LIMITS } from './config.js';
import { dropJob, jobRow } from './jobs.js';
import { removeLeftovers } from './run.js';
import { sweepWork } from './work.js';
import { remove } from '../editor/storage.js';

const HOUR = 3_600_000;

/** Folders without a job, and what a crash left next to a finished result. */
async function orphans(now) {
  let n = 0; let names = [];
  try { names = fs.readdirSync(DATA_DIR); } catch { /* none yet */ }
  for (const name of names) {
    const dir = path.join(DATA_DIR, name); const j = jobRow(name);
    if (j?.status === 'done') { await removeLeftovers(j); continue; }
    if (j && j.status !== 'failed') continue;
    try { if (!j && now - fs.statSync(dir).mtimeMs < HOUR) continue; } catch { continue; }
    await remove(dir); n += 1;
  }
  return n;
}

/** Everything that has outlived its time. Returns what was removed. */
export async function sweep(now = Date.now()) {
  const done = { work: await sweepWork(now), uploads: 0, jobs: 0, folders: 0 };
  const drop = async (rows) => { for (const id of rows) await dropJob(id); return rows.length; };
  done.uploads = await drop(db.prepare("SELECT jobId FROM toolbox_jobs WHERE status = 'uploading' AND aliveUntil < ?").pluck().all(now));
  done.jobs = await drop(db.prepare('SELECT jobId FROM toolbox_jobs WHERE finishedAt < ?').pluck().all(now - LIMITS.resultHours * HOUR));
  done.folders = await orphans(now);
  return done;
}
