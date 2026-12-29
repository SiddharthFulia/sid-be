// Hourly clean-up of the video editor: unfinished uploads after a day, exports
// after a week, projects and files nobody touched for a month, and folders that
// belong to nothing. The times are in services/editor/config.js.

import logger from '../helpers/logger.js';
import { sweep } from '../services/editor/sweep.js';

async function run() {
  try {
    const done = await sweep();
    if (Object.values(done).some(Boolean)) logger.info(`editor sweep: ${Object.entries(done).filter(([, n]) => n).map(([k, n]) => `${k}=${n}`).join(', ')}`);
  } catch (err) {
    logger.error(`editor sweep failed: ${err.message}`);
  }
}

export default {
  name: 'editor_sweeper',
  schedule: '40 * * * *',          // hourly at :40, away from the other sweepers
  handler: run,
};
