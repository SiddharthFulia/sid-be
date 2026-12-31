// Which browser made what, for the lanes whose own tables don't say it. What has no line
// here was made before there was one, or without a key: that belongs to nobody but the owner.
//
// The table comes with the start, or with the first request after that for which there is a good
// copy of the database (services/dbCopies). Until then, and if it can't be made, the server runs on:
// knowsMakers() says no and asks again with the next request, what is made meanwhile
// belongs to nobody, and whatever asks for a maker is open to the vault alone.

import { db } from '../aiVideo/db.js';
import { mayAddTables } from '../dbCopies/index.js';
import logger from '../../helpers/logger.js';
import { refuse } from '../../helpers/refuse.js';
import { ownerHash } from './clientKey.js';
import { isWorker } from './workerKey.js';

let q = null;
let told = null;                 // the last error in the log, so that it isn't there once for each request

/** Is the table there? Makes it as soon as that is allowed. */
export function knowsMakers() {
  if (q) return true;
  try {
    if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'made_by'").get()) {
      if (!mayAddTables()) return false;
      db.transaction(() => db.exec(`
        CREATE TABLE IF NOT EXISTS made_by (
          lane      TEXT NOT NULL,
          id        TEXT NOT NULL,
          keyHash   TEXT NOT NULL,
          createdAt TEXT NOT NULL,
          PRIMARY KEY (lane, id)
        ) WITHOUT ROWID;
        CREATE INDEX IF NOT EXISTS idx_made_by_key ON made_by(lane, keyHash, createdAt DESC);
      `)).immediate();
    }
    q = {
      add: db.prepare('INSERT OR IGNORE INTO made_by (lane, id, keyHash, createdAt) VALUES (?, ?, ?, ?)'),
      one: db.prepare('SELECT keyHash FROM made_by WHERE lane = ? AND id = ?'),
      drop: db.prepare('DELETE FROM made_by WHERE lane = ? AND id = ?'),
    };
    return true;
  } catch (err) {
    if (told !== err.message) logger.error('The table made_by could not be made, so nothing belongs to a visitor and only the vault opens it', err.message);
    told = err.message;
    return false;
  }
}
knowsMakers();                    // with the start, if that is allowed: so the next deploy finds the table there

export const setMaker = (lane, id, keyHash) => { if (knowsMakers()) q.add.run(lane, String(id), keyHash, new Date().toISOString()); };
export const makerOf = (lane, id) => (knowsMakers() && q.one.get(lane, String(id))?.keyHash) || null;
/** With the row itself: the id is gone too. */
export const forgetMaker = (lane, ...ids) => { if (knowsMakers()) for (const id of ids) q.drop.run(lane, String(id)); };

/** Who asks: the hash of the browser's key in this lane, or null. `link`: ?k= counts too, where a browser can't send a header. */
export const browserOf = (req, lane, { link = false } = {}) => ownerHash(lane, req.headers['x-client-key'] || (link ? req.query?.k : undefined));

/** Writes down whose it is, if the browser sent a key. An order never fails over this. */
export function noteMaker(req, lane, id) {
  const key = browserOf(req, lane);
  if (!key) return;
  try { setMaker(lane, id, key); } catch (err) { logger.warn(`made_by: ${lane} ${id} not written down: ${err.message}`); }
}

export function isMine(req, lane, id) {
  const key = browserOf(req, lane);
  return !!key && makerOf(lane, id) === key;
}

/** What only one's own browser reads: also open to the owner, and to the PC that works with it. */
export const seesAll = (req, lane, id) => !!req.vault || isWorker(req) || isMine(req, lane, id);

export const needVault = (res) => res.status(401).json({ status: false, message: 'Vault auth required', code: 'VAULT_REQUIRED' });
/** Whoever sent a login that has run out is asked for the password again, everybody else reads why not. */
export const notYours = (req, res, message) => (req.headers.authorization ? needVault(res) : refuse(res, 403, 'NOT_YOURS', message));
