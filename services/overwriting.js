// For whatever belongs to a person. SQLite only marks the place of a deleted row as free and
// leaves the old text standing there. What changes inside `work` is overwritten in the file
// as well. Older copies of a row elsewhere it doesn't reach: db/schema/player.md.

import { DbLog } from '../helpers/dbLog.js';
import logger from '../helpers/logger.js';
import { db } from './aiVideo/db.js';
import { quiet, writing } from './database/threads.js';

export function overwriting(work) {
  const was = db.pragma('secure_delete', { simple: true });      // one inside another must not end it for the outer one
  db.pragma('secure_delete = ON');
  try { return work(); } finally { db.pragma(`secure_delete = ${was}`); }
}

const PATIENCE = 30_000;      // ms. So long it waits for a moment in which nobody is being answered
class Log extends DbLog {
  /** In the thread that has the log of this database: services/database/write.js. */
  async write() {
    this.asked ??= Date.now();
    if (!quiet() && Date.now() - this.asked < PATIENCE) return false;
    const done = await writing.run('cutLog').catch((err) => { logger.error(`The log of the database could not be cut off, the next round does it: ${err.code ?? err.message}`); return false; });
    if (done) this.asked = null;
    return done;
  }
}
const log = new Log(db);
/** What was overwritten still stands in the write-ahead log. It is out of there a moment later, without anybody waiting for the disk. */
export const emptyLog = () => log.empty();
