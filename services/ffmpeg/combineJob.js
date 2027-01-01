// A row of combined_videos becomes a film. Used by POST /api/combine, by the films of the cinema and
// after a restart: everything it needs stands in the row.

import fs from 'fs';
import { withoutPaths } from '../../helpers/withoutPaths.js';
import logger from '../../helpers/logger.js';
import { db } from '../aiVideo/db.js';
import { appendLog } from '../aiVideo/logStore.js';
import { begin, define } from '../care/work/long.js';
import { combineVideos } from './combine.js';
import { DELETED, getCombine, making, updateCombine } from './combineStore.js';

const OVER = new Set(['completed', 'failed', 'cancelled']);
const mb = (bytes) => (bytes / 1024 / 1024).toFixed(1);

/** Throws when it can't be joined, when it is deleted, or when this process ends before it is. */
export async function makeCombine(id, { renderId, title, who, progress = () => {} } = {}) {
  const row = getCombine(id), stop = new AbortController();
  updateCombine(id, { status: 'processing', progress: 0 });
  making.set(String(id), stop);
  const result = await combineVideos(id, row.sources.map((s) => s.url), {
    who, signal: stop.signal, onLog: (line) => appendLog(String(id), 'combine', line, renderId),
    onProgress: (pct) => { updateCombine(id, { progress: pct }); progress(pct / 100); },
  }).finally(() => making.delete(String(id)));
  updateCombine(id, { status: 'completed', progress: 100, strategy: result.strategy, outputPath: result.outputPath, fileSize: result.sizeBytes, completedAt: new Date().toISOString(), ...(title && { title }) });
  return result;
}
export function failCombine(id, message) {
  updateCombine(id, { status: 'failed', error: message.slice(0, 800), completedAt: new Date().toISOString() });
  appendLog(id, 'combine', `Failed: ${message}`);
}
/** Finished, and its file is there. */
export const isMade = (row) => row?.status === 'completed' && !!row.outputPath && fs.existsSync(row.outputPath);

define('combine', {
  queue: 'films',
  over: (id) => { const row = getCombine(id); return !row || row.status === 'completed' || row.status === 'failed'; },
  async run(id, args, progress) {
    let made;
    try { made = await makeCombine(id, { who: args?.who, progress }); } catch (err) { if (err === DELETED) return; throw err; }
    const { sizeBytes, strategy } = made;
    appendLog(id, 'combine', `Combine ${id} complete (${mb(sizeBytes)} MB, ${strategy})`);
    logger.info(`combine done jobId=${id} size=${sizeBytes} strategy=${strategy}`);
  },
  fail: (id, message, err) => failCombine(id, message ?? withoutPaths(err?.message || err)),
  // Those of a film that still runs belong to the film (services/aiVideo/cinemaChain.js). Of one that is over nobody waits for it.
  unfinished: () => db.prepare(`SELECT c.id AS ref, c.createdAt, r.status AS film FROM combined_videos c LEFT JOIN cinema_renders r ON r.combineJobId = c.id WHERE c.status IN ('queued', 'processing')`).all()
    .filter((row) => !row.film || OVER.has(row.film)).map((row) => ({ ref: String(row.ref), args: row.film ? undefined : null, at: Date.parse(row.createdAt) })),
});
/** who: a hash of the address it was ordered from. It goes with its line when the film is ready. */
export const startCombine = (id, who) => begin('combine', id, who ? { who } : null);
