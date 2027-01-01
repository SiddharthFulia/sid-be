// The write-ahead log of a database file. What was deleted still stands in it until the log is written into the file and
// cut off. Writing waits for the disk, for half a second when that is busy, and while the API waits nobody is answered.
// So a thread does it (workers/dbLog.js), for everything that was deleted lately, one round at a time.
//
// The last step is done here: when every page of the log is in the file, cutting it off takes no time and needs no
// disk. Whoever reads an old page at that moment is not waited for: the next round is later, and then again.

import { Worker } from 'worker_threads';
import logger from './logger.js';

const FIRST = 200, GAP = 2000, AGAIN = [50, 500, 2000, 10_000, 30_000];         // ms
const pause = (ms) => new Promise((r) => { setTimeout(r, ms).unref(); });

export class DbLog {
  /** db: the connection of this process. most: so many bytes may be written before the log goes into the file anyway, when SQLite itself doesn't do that (wal_autocheckpoint = 0). */
  constructor(db, { most = Infinity } = {}) { Object.assign(this, { db, most, since: 0, owed: false, begun: 0, work: null }); }

  /** Something was deleted. Gives a promise that it is gone from the log; nobody has to wait for it. */
  empty() { this.owed = true; return this.go(); }
  wrote(bytes) { this.since += bytes; if (this.since > this.most) this.go(); }

  go() { this.work ??= this.rounds().finally(() => { this.work = null; if (this.owed) this.go(); }); return this.work; }
  async rounds() {
    for (let tries = 0; this.owed || this.since > this.most;) {
      const { owed } = this;
      if (owed) await pause(tries ? AGAIN[Math.min(tries, AGAIN.length) - 1] : Math.max(FIRST, this.begun + GAP - Date.now()));
      Object.assign(this, { owed: false, since: 0, begun: Date.now() });
      const done = await this.write(owed);
      if (!owed || (done && this.cut())) tries = 0; else { this.owed = true; tries += 1; }
    }
  }
  /** The thread. true when it got everything into the file. */
  write(shrink) {
    return new Promise((resolve) => {
      let done = false;
      const thread = new Worker(new URL('../workers/dbLog.js', import.meta.url), { workerData: { file: this.db.name, shrink }, resourceLimits: { maxOldGenerationSizeMb: 16, maxYoungGenerationSizeMb: 2 } });
      thread.unref();
      thread.once('message', (m) => { done = m; });
      thread.once('error', (err) => { logger.error('The log of a database could not be written into it, the next round does it', err.code ?? err.message); });
      thread.once('exit', () => resolve(done));
    });
  }
  /** Cuts the log off when there is nothing left in it to be written. */
  cut() {
    const { db } = this;
    if (!db.open) return true;                                             // it is over; the next start looks again
    const usual = db.pragma('busy_timeout', { simple: true });
    try {
      db.pragma('busy_timeout = 0');
      const [{ log, checkpointed }] = db.pragma('wal_checkpoint(NOOP)');
      if (log > checkpointed) return false;                              // written just now
      return log <= 0 || !db.pragma('wal_checkpoint(TRUNCATE)')[0].busy;
    } catch { return false; } finally { db.pragma(`busy_timeout = ${usual}`); }
  }
}
