// Switches a database file to the mode in which reading and writing don't wait for each other. It stays in the
// file, so nearly always there is nothing to do. A copy of the database is not in it (services/dbCopies):
// after going back to one all programs start at the same moment, and each wants to switch. SQLite refuses
// that at once while another one writes, without the wait it has for everything else. So it is tried again.

const nap = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/** `ms`: how long it may take. The whole thread waits, so that is short where somebody is being answered. */
export function toWal(db, { ms = 10_000 } = {}) {
  for (const until = Date.now() + ms; ;) {
    try { db.pragma('journal_mode = WAL'); return db; } catch (err) {
      if (!/^SQLITE_BUSY/.test(err.code) || Date.now() >= until) throw err;
      nap(50);
    }
  }
}
