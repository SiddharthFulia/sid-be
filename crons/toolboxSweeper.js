// Hourly clean-up of the Tools section: results after a day, work nobody changed
// for 90 days, broken uploads, and folders that belong to nothing. The times are
// in services/toolbox/config.js.

import logger from '../helpers/logger.js';
import { sweep } from '../services/toolbox/sweep.js';

async function run() {
  try {
    const done = await sweep();
    if (Object.values(done).some(Boolean)) logger.info(`toolbox sweep: ${Object.entries(done).filter(([, n]) => n).map(([k, n]) => `${k}=${n}`).join(', ')}`);
  } catch (err) {
    logger.error(`toolbox sweep failed: ${err.message}`);
  }
}

export default {
  name: 'toolbox_sweeper',
  schedule: '50 * * * *',          // hourly at :50, away from the other sweepers
  handler: run,
};
