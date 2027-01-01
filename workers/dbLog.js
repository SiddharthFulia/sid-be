// Writes the log of a database into its file and waits for the disk, in a thread of its own (helpers/dbLog.js).
import fs from 'node:fs';
import { parentPort, workerData } from 'node:worker_threads';
import Database from 'better-sqlite3';

const db = new Database(workerData.file, { fileMustExist: true, timeout: 0 });
const look = (how) => db.pragma(`wal_checkpoint(${how})`)[0];
// Nothing at all in the file of the log. "0 pages" doesn't say that: whoever begins the log anew sets the number to 0 first,
// then waits for the disk, and until his commit the old pages stand there. After a ROLLBACK, or a kill just then, they stay.
const isEmpty = () => !fs.statSync(`${workerData.file}-wal`, { throwIfNoEntry: false })?.size;
// PASSIVE stands in nobody's way: the API writes on into the log. What came meanwhile is done in the next turn.
let done = false;
for (let i = 0; i < 10 && !done; i++) {
  const { log, checkpointed } = look('PASSIVE');
  if (checkpointed < log) continue;
  // TRUNCATE keeps others from writing until it is done. So it comes only when every page is in the file already: then
  // it has nothing to write, doesn't wait for the disk, and only cuts the log off. NOOP says that, and does nothing.
  if (workerData.cut) { const now = look('NOOP'); if (now.checkpointed < now.log || (!isEmpty() && look('TRUNCATE').busy)) continue; }
  done = true;
}
// Whoever writes first after that begins the log anew, and waits for the disk once more. That is to be this thread. What it
// writes is the number that stands there already. When somebody else is writing just now, they were first.
if (done) try { db.pragma(`user_version = ${db.pragma('user_version', { simple: true })}`); } catch { /* see above */ }
db.close();
parentPort.postMessage(done);
