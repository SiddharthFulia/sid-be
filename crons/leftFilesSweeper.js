// Once an hour: working files that a failed or interrupted job left behind, and
// PM2 logs that have grown too large. The rules are in services/cron/leftFiles.js
// and services/cron/pm2Logs.js.

import { sweepLeftFiles } from '../services/cron/leftFiles.js';
import { trimLogs } from '../services/cron/pm2Logs.js';
import logger from '../helpers/logger.js';

const MB = 1024 * 1024;

function run() {
  try {
    const removed = sweepLeftFiles();
    if (removed) logger.info(`left files removed: ${removed}`);
    // PM2 only runs on the server. A computer at home may have logs of its own.
    if (process.platform !== 'linux') return;
    for (const { name, bytes } of trimLogs()) logger.info(`log ${name} cut by ${Math.round(bytes / MB)} MB`);
  } catch (err) {
    logger.error(`left files sweep failed: ${err.message}`);
  }
}

export default {
  name: 'left_files_sweeper',
  schedule: '5 * * * *',           // hourly at :05, away from the other sweepers
  handler: run,
};
