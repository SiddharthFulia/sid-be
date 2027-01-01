// What the owner of the site sees: how much is going on, how long it took and what it needed. Counts and sizes, and
// nothing of anybody: no name, no data set, no number of a run.

import fs from 'fs';
import path from 'path';
import { card } from './card.js';
import { DATA_DIR, DAY, LIMITS } from './config.js';
import { lanes } from './line.js';
import { totalCap } from './limits.js';
import { available, tables } from './schema.js';
import { roomOf } from './store.js';
import { openNow } from './stream.js';
import { comingNow, heldNow } from './window.js';

const sizeOnDisk = () => ['private.db', 'private.db-wal'].reduce((n, f) => { try { return n + fs.statSync(path.join(DATA_DIR, f)).size; } catch { return n; } }, 0);

export function overview(days = 30, now = Date.now()) {
  if (!available()) return { on: false };
  const { q } = tables(), { datasets, runs, models, bytes } = roomOf('');
  const line = (lane) => {
    const rows = lane.rows(), { working } = lane;
    return {
      waiting: rows.length, longestMs: rows.reduce((most, r) => Math.max(most, now - r.createdAt), 0), estimateMs: lane.estimateFor(''),
      running: working && { model: working.run.model, kind: working.run.kind, rows: working.run.rows, columns: working.run.columns, ms: Math.round(working.ms()), memory: working.memory ?? 0, temperature: working.temperature ?? null },
    };
  };
  return {
    on: true, server: line(lanes.server), gpu: { ...card(), ...line(lanes.gpu) },
    days: q.days.all({ from: new Date(now - (days - 1) * DAY).toISOString().slice(0, 10) }),
    room: { datasets, runs, models, bytes, most: LIMITS.totalBytes, mostNow: Math.round(totalCap()), onDisk: sizeOnDisk() },
    pieces: { held: heldNow(), coming: comingNow() }, streams: openNow(),
  };
}
