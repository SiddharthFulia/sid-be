// On a developer's machine there is no PM2, so the API starts the worker itself,
// the first time there is something to do. In production PM2 runs it.

import { fork } from 'child_process';
import { fileURLToPath } from 'url';
import logger from '../../helpers/logger.js';
import { NODE_ENV } from '../../helpers/constants.js';
import { waiting, whenWorkArrives, workerOnline } from './jobs.js';

let child = null; let again = null;
function start() {
  if (child) return;
  // Somebody runs one by hand, or the last one has only just gone.
  if (workerOnline()) { again ??= setTimeout(() => { again = null; if (waiting()) start(); }, 5_000).unref(); return; }
  child = fork(fileURLToPath(new URL('../../workers/videoEditor.js', import.meta.url)), { stdio: 'inherit' });
  child.on('exit', () => { child = null; });
  child.on('error', (err) => logger.warn(`[editor] worker: ${err.message}`));
}

export function startEditor() {
  if (NODE_ENV === 'production' || process.env.EDITOR_WORKER === 'off') return;
  whenWorkArrives(start);
  if (waiting()) start();
}
export const stopEditor = () => { child?.disconnect(); };
