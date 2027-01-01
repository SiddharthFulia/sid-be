// Writes the log of data/ml/private.db into the file and waits for the disk, in a thread of its own (services/ml/disk.js).
import { workerData } from 'node:worker_threads';
import Database from 'better-sqlite3';

const own = new Database(workerData.file, { fileMustExist: true, timeout: 3000 });
// PASSIVE stands in nobody's way: the API can write on into the log. What came meanwhile is done in the next round.
const write = () => { for (let i = 0; i < 5; i++) { const [{ log, checkpointed }] = own.pragma('wal_checkpoint(PASSIVE)'); if (checkpointed >= log) return; } };
write();
if (workerData.empty) {
  // The empty pages go to the end of the file and away, 1 MB at a time: each time the API can write in between.
  own.pragma('secure_delete = ON');
  const empty = () => own.pragma('freelist_count', { simple: true });
  for (let left = empty(); left > 0;) { own.pragma('incremental_vacuum(128)'); const now = empty(); if (now >= left) break; left = now; }
  write();
  // Nothing is left to be written now, so this only cuts the log off.
  own.pragma('wal_checkpoint(TRUNCATE)');
}
own.close();
