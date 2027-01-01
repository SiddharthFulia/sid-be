// Threads for the database. SQLite answers at once or not at all: while the API itself reads a large table, or waits for
// the disk, nobody else is answered. So what takes long is done here:
//
//   looking   reads, for everybody                 look([sql, [values], 'get'], …)
//   owning    reads, for the pages of the owner, whose questions may take a minute
//   writing   gathered counts, large values, and the write-ahead log, which the API no longer touches
//
// Most statements take less than a tenth of a millisecond. They stay where they are.

import { Side } from '../../helpers/side.js';
import logger from '../../helpers/logger.js';
import { db } from '../aiVideo/db.js';

// `most`: a 3D model can have 200 MB. To read it takes about twice as much memory, to write it four times.
export const looking = new Side('../services/database/look.js', { idle: 5 * 60_000, heap: 128, most: 600 });
export const owning = new Side('../services/database/look.js', { idle: 60_000, heap: 256, nice: 5 });
export const writing = new Side('../services/database/write.js', { idle: Infinity, heap: 64, most: 1000 });

/** Several questions at once: look([sql, [values]], [sql, [values], 'get']) gives their answers in that order. */
export const look = (...questions) => looking.run('many', [questions]);
export const ownerLook = (...questions) => owning.run('many', [questions]);

/** Somebody is being answered now (services/metrics/apiMetrics.js says so), or nobody has been for a moment. */
let last = -Infinity;
export const answering = () => { last = performance.now(); };
export const quiet = () => performance.now() - last > 200;

const LOOK = 1000;            // ms between two looks at the log
const HANGS = 30_000;         // a look takes milliseconds. After this the thread is given up
const LONG = 50_000;          // pages, 200 MB: somebody reads without an end, or the disk is in trouble

/**
 * Looks at the log in the thread, over and over. If that fails, or the thread doesn't answer, `alone(true)` lets the API
 * do it again as SQLite always does: better to wait for the disk now and then than a log without an end.
 */
export function keepLog({ look: ask, alone, every = LOOK, hangs = HANGS }) {
  let since = 0, well = true, told = 0;
  const fails = (why) => { if (well) { well = false; alone(true); logger.warn(`The thread for the log of the database fails, so the API does it: ${why}`); } };
  return setInterval(async () => {
    if (since) { if (Date.now() - since > hangs) fails('it does not answer'); return; }
    since = Date.now();
    try {
      const pages = await ask();
      if (!well) { well = true; alone(false); logger.info('The thread for the log of the database works again'); }
      if (pages > LONG && Date.now() - told > 3_600_000) { told = Date.now(); logger.error(`The log of the database has ${pages} pages that can't be put into the file`); }
    } catch (err) { fails(err.code ?? err.message); }
    since = 0;
  }, every).unref();
}

let timer = null;
/** From now on the log is the thread's. Called when the server listens (api.js). */
export function startLog() {
  if (timer) return;
  const alone = (yes) => db.pragma(`wal_autocheckpoint = ${yes ? 1000 : 0}`);
  alone(false);
  // A thread that hangs is ended by `longest`, and the next look starts a new one.
  timer = keepLog({ look: () => writing.run('log', [{ quiet: quiet() }], { longest: HANGS }), alone });
}
