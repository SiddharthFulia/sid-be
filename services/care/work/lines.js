// Long work of the API that outlives its request has a line here from before it begins until it is over.
// So the next process knows what the last one could not end, however that one went. The state of the work
// itself stands in its own table (combined_videos, room_jobs, ...), here is only that somebody has to do it.
//
//   attempt   how often it was begun. One that a restart in order took back doesn't count
//
// Until the table may be made (services/dbCopies) there are no lines, and the work is done without.

import logger from '../../../helpers/logger.js';
import { db } from '../../aiVideo/db.js';
import { mayAddTables } from '../../dbCopies/index.js';

const isThere = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'open_work'");
let q = null, asked = 0;
function table() {
  if (q || Date.now() - asked < 60_000) return q;
  asked = Date.now();
  try {
    if (!isThere.get()) {
      if (!mayAddTables()) return null;
      db.exec(`CREATE TABLE IF NOT EXISTS open_work (
        kind    TEXT    NOT NULL,            -- a key of KINDS in kinds.js
        ref     TEXT    NOT NULL,            -- what the work calls itself: a row in its own table
        args    TEXT,                        -- JSON, what it needs beside that row
        attempt INTEGER NOT NULL DEFAULT 0,
        since   INTEGER NOT NULL,
        PRIMARY KEY (kind, ref)
      ) WITHOUT ROWID`);
    }
    q = {
      add: db.prepare('INSERT INTO open_work (kind, ref, args, attempt, since) VALUES (@kind, @ref, @args, @attempt, @since) ON CONFLICT (kind, ref) DO UPDATE SET args = @args, attempt = @attempt, since = @since'),
      again: db.prepare('UPDATE open_work SET attempt = attempt + 1 WHERE kind = ? AND ref = ?'),
      giveBack: db.prepare('UPDATE open_work SET attempt = max(attempt - 1, 0) WHERE kind = ? AND ref = ?'),
      over: db.prepare('DELETE FROM open_work WHERE kind = ? AND ref = ?'),
      all: db.prepare('SELECT * FROM open_work ORDER BY since, kind, ref LIMIT 1000'),
      one: db.prepare('SELECT * FROM open_work WHERE kind = ? AND ref = ?'),
    };
  } catch (err) { logger.error(`Open work can not be written down, it is done without: ${err.message}`); }
  return q;
}
table();

/** A line less must never stop the work itself. */
const safely = (fn, other = null) => { try { const t = table(); return t ? fn(t) : other; } catch (err) { logger.error(`Open work: ${err.message}`); return other; } };
const read = (row) => row && { ...row, args: row.args === null ? null : JSON.parse(row.args) };

export const addLine = (kind, ref, args = null, attempt = 1) => safely((t) => t.add.run({ kind, ref: String(ref), args: args === null ? null : JSON.stringify(args), attempt, since: Date.now() }));
export const countLine = (kind, ref) => safely((t) => t.again.run(kind, String(ref)));
export const giveBackLine = (kind, ref) => safely((t) => t.giveBack.run(kind, String(ref)));
export const dropLine = (kind, ref) => safely((t) => t.over.run(kind, String(ref)));
export const allLines = () => safely((t) => t.all.all().map(read), []);
export const lineOf = (kind, ref) => safely((t) => read(t.one.get(kind, String(ref))));
