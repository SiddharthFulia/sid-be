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

export const looking = new Side('../services/database/look.js', { idle: 10 * 60_000, heap: 128 });
export const owning = new Side('../services/database/look.js', { idle: 2 * 60_000, heap: 256, nice: 5 });
export const writing = new Side('../services/database/write.js', { idle: Infinity, heap: 64 });

/** Several questions at once: look([sql, [values]], [sql, [values], 'get']) gives their answers in that order. */
export const look = (...questions) => looking.run('many', [questions]);
export const ownerLook = (...questions) => owning.run('many', [questions]);

const LOOK = 2000;            // ms between two looks at the log
let timer = null;
/** From now on the log is the thread's. Called when the server listens (server.js). */
export function startLog() {
  if (timer) return;
  db.pragma('wal_autocheckpoint = 0');
  let busy = false, well = true;
  timer = setInterval(async () => {
    if (busy) return;
    busy = true;
    try { await writing.run('log'); if (!well) db.pragma('wal_autocheckpoint = 0'); well = true; } catch (err) {
      // Better to wait for the disk now and then than a log without an end.
      if (well) { db.pragma('wal_autocheckpoint = 1000'); logger.warn(`The thread for the log of the database fails, so the API does it: ${err.code ?? err.message}`); }
      well = false;
    }
    busy = false;
  }, LOOK).unref();
}
