// A row of combined_videos becomes a film. Used by POST /api/combine, by the films of the cinema and
// after a restart: everything it needs stands in the row.

import fs from 'fs';
import { withoutPaths } from '../../helpers/withoutPaths.js';
import logger from '../../helpers/logger.js';
import { appendLog } from '../aiVideo/logStore.js';
import { begin, define } from '../care/work/long.js';
import { combineVideos } from './combine.js';
import { getCombine, updateCombine } from './combineStore.js';

const mb = (bytes) => (bytes / 1024 / 1024).toFixed(1);

/** Throws when it can't be joined, or when this process ends before it is. */
export async function makeCombine(id, { renderId, title, progress = () => {} } = {}) {
  const row = getCombine(id);
  updateCombine(id, { status: 'processing', progress: 0 });
  const result = await combineVideos(id, row.sources.map((s) => s.url), {
    onLog: (line) => appendLog(String(id), 'combine', line, renderId),
    onProgress: (pct) => { updateCombine(id, { progress: pct }); progress(pct / 100); },
  });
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
  async run(id, _args, progress) {
    const { sizeBytes, strategy } = await makeCombine(id, { progress });
    appendLog(id, 'combine', `Combine ${id} complete (${mb(sizeBytes)} MB, ${strategy})`);
    logger.info(`combine done jobId=${id} size=${sizeBytes} strategy=${strategy}`);
  },
  fail: (id, message, err) => failCombine(id, message ?? withoutPaths(err?.message || err)),
});
export const startCombine = (id) => begin('combine', id);
