// The only place where the rooms process touches SQLite: never on the thread that keeps time.

import path from 'path';
import { parentPort } from 'worker_threads';
import Database from 'better-sqlite3';
import { playTables } from './tables.js';

const db = new Database(path.join(process.cwd(), 'data', 'sid.db'));
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
db.pragma('foreign_keys = ON');
const tables = playTables(db);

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
parentPort.on('message', ({ id, what, key, more }) => {
  try { parentPort.postMessage({ id, value: DO[what](key && Buffer.from(key, 'hex'), more) }); } catch (err) { parentPort.postMessage({ id, error: err.message, ours: err.name === 'NoRoom' || err.name === 'Refused' }); }
});
