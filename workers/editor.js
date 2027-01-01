// The video editor's worker, a PM2 process of its own (sid-be-editor in
// ecosystem.config.cjs, started with videoEditor.js). ffmpeg never runs in the API or in the agent chat's
// consumer. Jobs come from a table in SQLite (services/editor/jobs.js), so this
// needs no RabbitMQ, and a job that a deploy interrupts goes on afterwards.
//
// The jobs of the Tools section (services/toolbox) run here too, when the editor
// has nothing to do.

import 'dotenv/config';
import logger from '../helpers/logger.js';
import { up } from '../helpers/start.js';
import { takePart } from '../services/care/restart.js';
import { beginClosing, beginEnd, ending } from '../services/care/work/atwork.js';
import { restWorker, startWorker, stopWorker } from '../services/editor/worker.js';
import { toolboxKind } from '../services/toolbox/run.js';

const WAIT_MS = Number(process.env.CARE_WAIT_MS ?? 5_000);
const part = takePart('sid-be-editor', { rest: () => restWorker(true), goOn: () => restWorker(false) });

// What has almost ended may end. The rest is handed back and begins again with the next worker.
let closing = false;
async function shutdown(signal) {
  if (closing) return;
  closing = true;
  const announced = ending() !== null;
  logger.info(`[editor] ${signal}, handing work back`);
  restWorker(true);
  if (!announced) { beginEnd(Date.now() + WAIT_MS); await part.finish(WAIT_MS); }
  beginClosing();
  await stopWorker();
  part.left();
  process.exit(0);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('disconnect', () => shutdown('parent gone'));     // started by the API on a developer's machine

startWorker({ toolbox: toolboxKind }, { alone: part.alone });
part.follow();
up();
