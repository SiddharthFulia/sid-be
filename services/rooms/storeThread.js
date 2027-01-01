// The only place where the rooms process touches SQLite: never on the thread that keeps time.

import path from 'path';
import { parentPort } from 'worker_threads';
import Database from 'better-sqlite3';
import { toWal } from '../../helpers/toWal.js';
import { playTables } from './tables.js';

let db, tables;
try {
  db = new Database(path.join(process.cwd(), 'data', 'sid.db'));
  toWal(db);
  db.pragma('synchronous = NORMAL');
  db.pragma('foreign_keys = ON');
  db.pragma('wal_autocheckpoint = 60000');       // the API does it: services/aiVideo/db.js
  tables = playTables(db);
} catch (err) { throw new Error(`${err.code} ${err.message}`); }       // errors of SQLite lose their words on the way out of a thread

const DO = {
  chars: (key) => tables.chars(key),
  saveChar: (key, { char, from }) => tables.saveChar(key, char, from),
  used: (key) => tables.used(key),
  dropChar: (key, slot) => tables.dropChar(key, slot),
  forget: (key) => tables.forget(key),
  saveMatch: (_, match) => tables.saveMatch(match),
  saveLoad: (_, load) => tables.saveLoad(load),
  close: () => { db.close(); },
};

/** Every hour, a few at a time with pauses, so that nobody else who writes has to wait. */
function oldNames() {
  let more = 0;
  try { more = tables.oldNames(); } catch (err) { parentPort.postMessage({ error: `old names stay for now: ${err.message}` }); }
  setTimeout(oldNames, more ? 100 : 3_600_000).unref();
}
setTimeout(oldNames, 5000).unref();
parentPort.on('message', ({ id, what, key, more }) => {
  try { parentPort.postMessage({ id, value: DO[what](key && Buffer.from(key, 'hex'), more) }); } catch (err) { parentPort.postMessage({ id, error: err.message, ours: err.name === 'NoRoom' || err.name === 'Refused' }); }
});
