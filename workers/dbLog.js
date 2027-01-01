// Writes the log of a database into its file and waits for the disk, in a thread of its own (helpers/dbLog.js).
import { parentPort, workerData } from 'node:worker_threads';
import Database from 'better-sqlite3';

const db = new Database(workerData.file, { fileMustExist: true, timeout: 1000 });
// PASSIVE stands in nobody's way: the API writes on into the log. What came meanwhile is done in the next round.
const write = () => { for (let i = 0; i < 5; i++) { const [{ log, checkpointed }] = db.pragma('wal_checkpoint(PASSIVE)'); if (checkpointed >= log) return true; } return false; };
const rest = new Int32Array(new SharedArrayBuffer(4));
let done = write();
if (workerData.shrink) {
  // The empty pages go to the end of the file and away, a few at a time and with a rest: who writes meanwhile waits for no more than one step.
  db.pragma('secure_delete = ON');
  const empty = () => db.pragma('freelist_count', { simple: true });
  for (let left = db.pragma('auto_vacuum', { simple: true }) === 2 ? empty() : 0; left > 0;) { db.pragma('incremental_vacuum(32)'); const now = empty(); if (now >= left) break; left = now; Atomics.wait(rest, 0, 0, 5); }
  done = write();
}
db.close();
parentPort.postMessage(done);
