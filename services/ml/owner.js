// What the owner of the site sees: how much is going on, how long it took and what it needed. Counts and sizes, and
// nothing of anybody: no name, no data set, no number of a run.

import fs from 'fs/promises';
import path from 'path';
import { card } from './card.js';
import { DATA_DIR, DAY, LIMITS, SETTINGS } from './config.js';
import { KINDS, names } from './large.js';
import { lanes } from './line.js';
import { available, tables } from './schema.js';
import { roomOf, totalCap, waitingBytes, waitingCap } from './store.js';
import { openNow, watching } from './stream.js';
import { comingNow, heldNow } from './window.js';

/** private.db, its log and the large files. What can't be looked at just now is left out of the sum. */
async function sizeOnDisk() {
  let n = 0;
  for (const f of ['private.db', 'private.db-wal']) n += (await fs.stat(path.join(DATA_DIR, f)).catch(() => null))?.size ?? 0;
  for (const kind of KINDS) try { for await (const list of names(kind)) for (const { size } of list) n += size; } catch { /* see above */ }
  return n;
}

export async function overview(days = 30, now = Date.now()) {
  if (!available()) return { on: false };
  const { q } = tables(), { datasets, runs, models, bytes } = roomOf('');
  const line = (lane) => {
    const rows = lane.rows();
    const shown = (job) => ({ model: job.run.model, kind: job.run.kind, rows: job.run.rows, columns: job.run.columns, ms: Math.round(job.ms()), memory: job.memory ?? 0, temperature: job.temperature ?? null });
    return {
      waiting: rows.length, longestMs: rows.reduce((most, r) => Math.max(most, now - r.createdAt), 0), estimateMs: lane.estimateFor(''),
      slots: lane.slots(), running: lane.jobs.length ? shown(lane.jobs[0]) : null, jobs: lane.jobs.map(shown),
    };
  };
  return {
    on: true, server: line(lanes.server), gpu: { ...card(), ...line(lanes.gpu) },
    days: q.days.all({ from: new Date(now - (days - 1) * DAY).toISOString().slice(0, 10) }),
    room: { datasets, runs, models, bytes, most: LIMITS.totalBytes, mostNow: Math.round(totalCap()), waiting: waitingBytes(), waitingMost: Math.round(waitingCap()), onDisk: await sizeOnDisk() },
    pieces: { held: heldNow(), coming: comingNow() }, streams: openNow(), watching: watching(), settings: SETTINGS,
  };
}
