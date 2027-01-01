// The API: PM2 starts it with server.js.

import 'dotenv/config';
import http from 'http';
import app from './app.js';
import { PORT } from './helpers/constants.js';
import logger from './helpers/logger.js';
import { up } from './helpers/start.js';
import { startCrons } from './master_cron_server.js';
import { initSentinelRelay } from './services/sentinel/relay.js';
import { startSwarm } from './services/swarm/queue.js';
import { prepareMl, startMl } from './services/ml/index.js';
import { startAlgo } from './services/algo/index.js';
import { startJudgeLine } from './services/judge/index.js';
import { startEditor } from './services/editor/devWorker.js';
import { initRooms, startRooms } from './services/rooms/handover.js';
import { startCopies } from './services/dbCopies/index.js';
import { countLine } from './services/metrics/lines.js';
import { startLog } from './services/database/threads.js';
import { inMemory } from './services/swarm/rateLimit.js';
import { beginAndEnd } from './services/care/stop.js';

inMemory();     // the limits: this process is the one that counts
const server = http.createServer(app);
initSentinelRelay(server);
initRooms(server);
server.on('upgrade', countLine);

prepareMl();   // new columns and indexes, while nobody is waiting for an answer
server.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
  logger.info(`Health: http://localhost:${PORT}/api/health`);

  // Fire-and-forget cron registration — runs after listen() so any
  // startup logs from individual jobs land after the "Server running"
  // line, keeping the boot log readable. The tests run without them: one that
  // happened to run on the quarter of an hour saw the launch list refresh itself.
  if (process.env.CRONS !== 'off') startCrons().catch(err => logger.error(`cron boot failed: ${err.message}`));
  // The database waits for the disk in a thread from now on.
  startLog();
  // Agent chat: listens for replies from the consumer and sweeps lost runs.
  startSwarm();
  // Video editor: PM2 runs its worker; without PM2 the API starts one when needed.
  startEditor();
  // The rooms of /play run in a process of their own.
  startRooms();
  // Training: takes up the line where the last process left it.
  startMl();
  // Stars and history of the algorithms section: opens its tables.
  startAlgo();
  // The line of the programs that visitors run. A process of its own works it off.
  startJudgeLine();
  // Copies of the database, made by a process of their own.
  startCopies();
  // Takes up what the last process could not end, and knows how this one ends.
  beginAndEnd(server);
  up();
  // Keep-alive consumer lives in its own PM2 process now — see
  // consumers/index.js + ecosystem.config.cjs. Nothing to start here.
});
