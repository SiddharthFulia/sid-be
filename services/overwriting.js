// For whatever belongs to a person. SQLite only marks the place of a deleted row as free and
// leaves the old text standing there. What changes inside `work` is overwritten in the file
// as well. Older copies of a row elsewhere it doesn't reach: db/schema/player.md.

import { DbLog } from '../helpers/dbLog.js';
import { db } from './aiVideo/db.js';

export function overwriting(work) {
  const was = db.pragma('secure_delete', { simple: true });      // one inside another must not end it for the outer one
  db.pragma('secure_delete = ON');
  try { return work(); } finally { db.pragma(`secure_delete = ${was}`); }
}

const log = new DbLog(db);
/** What was overwritten still stands in the write-ahead log. It is out of there a moment later, without anybody waiting for the disk. */
export const emptyLog = () => log.empty();
