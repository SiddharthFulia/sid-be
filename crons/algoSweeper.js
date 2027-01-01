// Hourly clean-up of the algorithms section. The times are in services/algo/config.js.

import logger from '../helpers/logger.js';
import { sweep } from '../services/algo/index.js';

async function run() {
  try {
    const done = await sweep();
    if (Object.values(done).some(Boolean)) logger.info(`algorithms sweep: ${Object.entries(done).filter(([, n]) => n).map(([k, n]) => `${k}=${n}`).join(', ')}`);
  } catch (err) { logger.error('algorithms sweep failed', err.code ?? err.message); }
}

export default { name: 'algo_sweeper', schedule: '50 * * * *', handler: run };
