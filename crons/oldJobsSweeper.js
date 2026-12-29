// Once an hour: jobs that still claim to wait or run, but that nobody will
// finish any more, leave the queue. The rule is in services/aiVideo/leftovers.js.
// A worker that still gets the message for one skips it: its record is gone.

import { db } from '../services/aiVideo/db.js';
import { removeOldQueued } from '../services/aiVideo/leftovers.js';
import logger from '../helpers/logger.js';

function run() {
  try {
    for (const [table, ids] of Object.entries(removeOldQueued(db))) logger.info(`old jobs removed from ${table}: ${ids.length} (${ids.join(', ')})`);
  } catch (err) {
    logger.error(`old jobs sweep failed: ${err.message}`);
  }
}

export default { name: 'old_jobs_sweeper', schedule: '20 * * * *', handler: run };
