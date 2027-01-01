// How the API ends. PM2 sends SIGINT (ecosystem.config.cjs) and ends it by force after 20 seconds.
//
//   1. The door stays open and everybody gets an answer, while what is at work ends. At most 10 seconds, and only as
//      long as something is left that can end in that time. In a restart from the settings that time is over already.
//   2. What is left is given back or cut off (closing() in work/atwork.js): its line stays, its queue has it again.
//   3. The door closes. Who still waits is told that it did not work out, streams end, and the process is gone.

import logger from '../../helpers/logger.js';
import { closeLive } from '../../controllers/admin/ml.js';
import { closeStreams as closeMlStreams } from '../../controllers/ml/index.js';
import { closeStreams as closeChatStreams } from '../../controllers/swarm/index.js';
import { closeStreams as closeJudgeStreams } from '../../controllers/judge/index.js';
import { stopAlgo } from '../algo/index.js';
import { disconnect as disconnectBroker } from '../aiVideo/messageQueue.js';
import { stopCopies } from '../dbCopies/index.js';
import { stopEditor } from '../editor/devWorker.js';
import { stopJudgeLine } from '../judge/index.js';
import * as metrics from '../metrics/apiMetrics.js';
import * as ml from '../ml/index.js';
import { startQueues } from '../queues/send.js';
import { askRooms, roomsFigures, stopRooms } from '../rooms/handover.js';
import { closeRelay } from '../sentinel/relay.js';
import { stopSwarm } from '../swarm/queue.js';
import { flushRates } from '../swarm/rateLimit.js';
import { scheduleNext } from '../ytdl/runner.js';
import { takePart } from './restart.js';
import { beginClosing, beginEnd, ending } from './work/atwork.js';
import { startCleaning } from './work/leftovers.js';
import { resume } from './work/long.js';
import { endPrograms } from './work/programs.js';
import { endAll, endStreams, openWork } from './work/requests.js';
import { closePc, inApi } from './work/view.js';

const int = (key, or) => { const n = parseInt(process.env[key] ?? '', 10); return n >= 0 ? n : or; };
const WAIT_MS = int('CARE_WAIT_MS', 10_000), DRAINED_MS = Math.min(WAIT_MS, 2000), LAST_MS = 18_000, ANSWER_MS = 1000, RESUME_MS = int('CARE_RESUME_MS', 3000);

const within = (ms, doing) => Promise.race([Promise.resolve(doing).catch((err) => logger.warn(`At the end: ${err.message}`)), new Promise((r) => { setTimeout(r, ms); })]);
const until = async (ms, fn) => { const end = Date.now() + ms; while (!fn() && Date.now() < end) await new Promise((r) => { setTimeout(r, 20); }); };
const takeUp = () => { resume().catch((err) => logger.error(`Open work: ${err.message}`)); scheduleNext(); };

/** Once, when the server listens. */
export function beginAndEnd(server) {
  const part = takePart('sid-be', {
    here: inApi,
    rest: () => ml.restMl?.(true),
    goOn: () => { ml.restMl?.(false); takeUp(); },
    save: () => askRooms('save'),
    back: { match: () => roomsFigures() !== null },
  });
  part.follow();
  setTimeout(takeUp, RESUME_MS).unref();
  startQueues();
  startCleaning();

  let stopping = false;
  async function stop(signal) {
    if (stopping) return;
    stopping = true;
    const at = Date.now(), announced = ending() !== null;
    logger.info(`${signal}: the server ends ${announced ? 'as announced' : 'without notice'}`);
    setTimeout(() => { logger.warn('The server did not end by itself'); part.left(); process.exit(1); }, LAST_MS).unref();
    if (!announced) { beginEnd(at + WAIT_MS); ml.restMl?.(true); }
    await part.finish(announced ? DRAINED_MS : WAIT_MS);

    beginClosing();
    endPrograms();
    stopSwarm();                         // gives back what runs in here because the consumer is away
    stopEditor();
    stopCopies();
    await within(9000, ml.stopMl());     // a run with a file keeps what it has learned

    const closed = new Promise((r) => { server.close(r); });
    closeChatStreams();
    closeMlStreams();
    closeLive();
    closeJudgeStreams();                 // the page comes back to the next API and hears everything again
    const judgeLine = stopJudgeLine();
    endStreams();
    closeRelay();
    closePc();
    const rooms = stopRooms();           // the next API starts its own, and those read what these write down
    // close() waits for connections on which somebody always asks again. So each one ends with its next answer (requests.js).
    await until(ANSWER_MS, () => { server.closeIdleConnections(); return openWork() === 0; });
    endAll();
    setTimeout(() => server.closeAllConnections(), 300);
    await within(2000, closed);
    await within(4500, rooms);
    await within(1000, judgeLine);
    await within(2000, stopAlgo());      // every answer was on the disk before it went out, so this only closes the file
    part.left();
    await within(3000, Promise.all([metrics.flushMetrics?.(), flushRates()]));      // the calls and the limits are counted in memory
    await within(2000, disconnectBroker());
    logger.info(`The server has ended after ${Date.now() - at} ms`);
    process.exit(0);
  }
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { stop(signal).catch((err) => { logger.error(`At the end: ${err.message}`); process.exit(1); }); });
}
