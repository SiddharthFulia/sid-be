import 'dotenv/config';
import http from 'http';
import app from './app.js';
import { PORT } from './helpers/constants.js';
import logger from './helpers/logger.js';
import { startCrons } from './master_cron_server.js';
import { disconnect as disconnectRabbit } from './services/aiVideo/messageQueue.js';
import { closeRelay, initSentinelRelay } from './services/sentinel/relay.js';
import { startSwarm, stopSwarm } from './services/swarm/queue.js';
import { closeStreams } from './controllers/swarm/index.js';
import { closeStreams as closeMlStreams } from './controllers/ml/index.js';
import { startMl, stopMl } from './services/ml/index.js';
import { startAlgo, stopAlgo } from './services/algo/index.js';
import { closeStreams as closeJudgeStreams } from './controllers/judge/index.js';
import { startJudgeLine, stopJudgeLine } from './services/judge/index.js';
import { startEditor, stopEditor } from './services/editor/devWorker.js';
import { initRooms, startRooms, stopRooms } from './services/rooms/handover.js';
import { startCopies, stopCopies } from './services/dbCopies/index.js';
import { countLine } from './services/metrics/lines.js';
import { startLog } from './services/database/threads.js';
import { flushMetrics } from './services/metrics/apiMetrics.js';

const server = http.createServer(app);
initSentinelRelay(server);
initRooms(server);
server.on('upgrade', countLine);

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
  // Keep-alive consumer lives in its own PM2 process now — see
  // consumers/index.js + ecosystem.config.cjs. Nothing to start here.
});

// ── Graceful shutdown ──────────────────────────────────────────
// Order matters:
//   1. server.close(): stop accepting new HTTP requests (in-flight ones
//      keep running to completion).
//   2. disconnectRabbit(): close the AMQP channel + connection cleanly
//      so CloudAMQP doesn't count us against its 40-connection cap for
//      the next 30s heartbeat window.
//   3. process.exit(0).
//
// PM2 sends SIGINT by default; systemd sends SIGTERM. Force-exit after
// 8 seconds if HTTP requests hang — CloudAMQP's TCP timeout is the only
// backstop after that.
let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} received — closing HTTP + RabbitMQ`);
  const forceExitTimer = setTimeout(() => {
    logger.warn('graceful shutdown timed out after 8s — forcing exit');
    process.exit(1);
  }, 8000);
  forceExitTimer.unref();
  stopSwarm();       // hand any run this process was doing back to the queue
  stopEditor();
  stopCopies();
  closeStreams();    // open event streams would keep server.close() waiting
  closeRelay();      // and so would the live video sockets
  const roomsEnded = stopRooms();
  const mlEnded = stopMl().finally(closeMlStreams);   // a run with a file keeps what it has learned
  closeJudgeStreams(); // the page comes back to the next API and hears everything again
  const judgeLineEnded = stopJudgeLine();

  try {
    await new Promise((resolve) => server.close((err) => {
      if (err) logger.warn(`HTTP server close error (ignoring): ${err.message}`);
      resolve();
    }));
    logger.info('HTTP server closed');
    await mlEnded;
    await judgeLineEnded;
    await stopAlgo();  // every answer was on the disk before it went out, so this only closes the file
    await roomsEnded;  // the next API starts its own rooms, and those read what these write down
    await Promise.race([flushMetrics(), new Promise((r) => { setTimeout(r, 2000); })]);
    await disconnectRabbit();
    process.exit(0);
  } catch (err) {
    logger.error(`shutdown error: ${err.message}`);
    process.exit(1);
  }
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));
