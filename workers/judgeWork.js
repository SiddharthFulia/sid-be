// The judge's process (PM2: sid-be-judge, started by judge.js). It runs the programs of visitors, each in a room of its own (services/judge/room.js),
// at the lowest priority. Without a room nothing runs, and the page says so.

import 'dotenv/config';
import logger from '../helpers/logger.js';
import { up } from '../helpers/start.js';
import { TEST_ROOM } from '../services/judge/config.js';
import { takePart } from '../services/judge/part.js';
import { startJudge, stepBack } from '../services/judge/work.js';

stepBack();
const { pathToFileURL } = await import('node:url');
const rooms = await import(TEST_ROOM ? pathToFileURL(TEST_ROOM).href : '../services/judge/room.js');
const { LANGUAGES } = TEST_ROOM ? rooms : await import('../services/judge/languages.js');

const judge = startJudge({ rooms, languages: LANGUAGES });
// Before the room is looked at: a deploy asks whether this process is there, not whether programs can run.
const part = takePart(judge);
await rooms.sweep();
await judge.ready;
logger.info(`[judge] at work, process ${process.pid}`);

let ending = false;
async function end(signal) {
  if (ending) return;
  ending = true;
  logger.info(`[judge] ${signal}: nothing new, and what is at work gets a moment`);
  // PM2 gives 12 seconds (ecosystem.config.cjs), stop() needs up to 10.5.
  setTimeout(() => process.exit(1), 11_500).unref();
  try { await judge.stop(); part.left(); } catch (err) { logger.error('[judge] the end was not orderly', err.code ?? err.message); }
  process.exit(0);
}
process.on('SIGTERM', () => end('SIGTERM'));
process.on('SIGINT', () => end('SIGINT'));
process.on('unhandledRejection', (err) => logger.error('[judge] nobody waited for this', err?.code ?? err?.message));
up();
