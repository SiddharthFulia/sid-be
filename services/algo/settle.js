// Takes what came together in the write-ahead log into algo.db. That can take a second when many people were at work, so
// a thread of its own does it: write.js goes on writing meanwhile, and nobody waits for it.

import Database from 'better-sqlite3';
import { FILE } from './config.js';

let db = null;
export function settle() {
  db ??= new Database(FILE, { fileMustExist: true, timeout: 200 });
  db.pragma('wal_checkpoint(PASSIVE)');
}
export function end() { const was = db; db = null; was?.close(); }
