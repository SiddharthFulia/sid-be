// private.db writes into its log only. What is in the log is written into the file by a thread (workers/mlDisk.js), since
// that has to wait for the disk, and while the API waits nobody is answered.

import path from 'path';
import { Worker } from 'worker_threads';
import logger from '../../helpers/logger.js';
import { DATA_DIR, MB } from './config.js';

export const FILE = path.join(DATA_DIR, 'private.db');
const MOST = 16 * MB;                                           // so large the log may get
let at = null, next = null, since = 0;

const once = (empty) => new Promise((done) => {
  const thread = new Worker(new URL('../../workers/mlDisk.js', import.meta.url), { workerData: { file: FILE, empty }, resourceLimits: { maxOldGenerationSizeMb: 16, maxYoungGenerationSizeMb: 2 } });
  thread.unref();
  thread.once('error', (err) => { logger.error('Machine learning: the log of private.db could not be written into it, the next time does it', err.code ?? err.message); });
  thread.once('exit', done);
});
/** empty: what was deleted goes out of the log as well, and the empty pages go back to the disk. Who asks while it works gets the next round. */
export function tidy({ empty = false } = {}) {
  since = 0;
  if (at) { next ??= { empty: false, done: at.then(() => { const { empty: all } = next; next = null; return tidy({ empty: all }); }) }; next.empty ||= empty; return next.done; }
  at = once(empty).finally(() => { at = null; });
  return at;
}
/** So much was written into the log. */
export function wrote(bytes) { since += bytes; if (since > MOST) tidy(); }
