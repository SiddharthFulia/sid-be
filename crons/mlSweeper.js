// Hourly clean-up of the machine learning section. The times are in services/ml/config.js.

import logger from '../helpers/logger.js';
import { sweep } from '../services/ml/sweep.js';

async function run() {
  try {
    const done = await sweep();
    if (Object.values(done).some(Boolean)) logger.info(`ml sweep: ${Object.entries(done).filter(([, n]) => n).map(([k, n]) => `${k}=${n}`).join(', ')}`);
  } catch (err) { logger.error('ml sweep failed', err.code ?? err.message); }
}

export default { name: 'ml_sweeper', schedule: '35 * * * *', handler: run };
