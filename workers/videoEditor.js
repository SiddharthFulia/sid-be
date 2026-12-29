// The video editor's worker, a PM2 process of its own (sid-be-editor in
// ecosystem.config.cjs). ffmpeg never runs in the API or in the agent chat's
// consumer. Jobs come from a table in SQLite (services/editor/jobs.js), so this
// needs no RabbitMQ, and a job that a deploy interrupts goes on afterwards.
//
// The jobs of the Tools section (services/toolbox) run here too, when the editor
// has nothing to do.

import 'dotenv/config';
import logger from '../helpers/logger.js';
import { startWorker, stopWorker } from '../services/editor/worker.js';
import { toolboxKind } from '../services/toolbox/run.js';

let closing = false;
async function shutdown(signal) {
  if (closing) return;
  closing = true;
  logger.info(`[editor] ${signal}, handing work back`);
  await stopWorker();
  process.exit(0);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('disconnect', () => shutdown('parent gone'));     // started by the API on a developer's machine

startWorker({ toolbox: toolboxKind });
