// Hourly sweep for Sentinel temp state (contract §5 cleanup).
//
// Two reclaim passes:
//   1. uploads/sentinel/<sid>/ dirs (chunks + assembled sources) older
//      than 24h — the worker has long since pulled or abandoned them.
//   2. sessions stuck in `created`/`uploading` for 24h+ → status
//      `deleted` so the FE stops offering resume on dead sessions.
//
// Schedule: minute 15 every hour — staggered away from the midnight
// sweepers and the keep-alive ticks.

import logger from '../helpers/logger.js';
import { files } from '../services/files/thread.js';
import { sweepStuckSessions } from '../services/sentinel/store.js';

async function run() {
  try {
    const dirs = await files.run('sweepExpiredUploads', [24 * 3600 * 1000]);
    const sessions = sweepStuckSessions(24);
    if (dirs || sessions) {
      logger.info(`sentinel sweep: dirs=${dirs}, stuckSessions=${sessions}`);
    }
  } catch (err) {
    logger.error(`sentinel sweep failed: ${err.message}`);
  }
}

export default {
  name: 'sentinel_sweeper',
  schedule: '15 * * * *',          // hourly at :15
  handler: run,
};
