// What only the owner's page needs in data/sid.db: the indexes of its lists, which places take no new runs, and what the
// owner has pressed. Making an index holds up everybody, up to 0.3 s in a database as large as the live one. So it is done once,
// before the port opens (prepareMl in index.js), and never later. When it couldn't be done then, the start goes on
// without them: visitors notice nothing, the owner's lists say so, and the next start tries again.

import logger from '../../helpers/logger.js';
import { db } from '../aiVideo/db.js';
import { mayAddTables } from '../dbCopies/index.js';
import { MlError } from './errors.js';
import { OWNERS, available } from './schema.js';

const NAMES = OWNERS.map((sql) => /IF NOT EXISTS (\w+)/.exec(sql)[1]);
const there = db.prepare('SELECT name FROM sqlite_master WHERE name IN (SELECT value FROM json_each(?))').pluck();
const missing = () => { const has = new Set(there.all(JSON.stringify(NAMES))); return OWNERS.filter((_, i) => !has.has(NAMES[i])); };

let ready = false;
const areThere = () => (ready ||= !missing().length);
/** Before the port opens: makes what is missing, if that is allowed now. Gives true when everything is there. It never throws, because the server has to start in any case. */
export function makeOwnerTables() {
  if (ready) return true;
  try {
    if (!available()) return false;
    const list = missing(), from = performance.now();
    if (list.length && !mayAddTables()) return false;
    for (const sql of list) db.exec(sql);                                // each by itself: what is made stays made, whatever happens then
    if (list.length) logger.info(`Machine learning: ${list.length} tables and indexes for the owner's page, made in ${Math.round(performance.now() - from)} ms`);
    return areThere();
  } catch (err) { logger.error("Machine learning: the indexes of the owner's page could not be made", err.code ?? err.message); return false; }
}
/** For every function of the owner. */
export function needOwnerTables() {
  if (!areThere()) throw new MlError(503, 'NOT_READY', 'The lists are not ready yet. The server makes them the next time it starts.', { retryAfterMs: 60_000 });
}

const prepared = new Map();
/** A question, prepared once. Only with texts from this section, never with anything that was sent. */
export function ask(sql) {
  needOwnerTables();
  if (!prepared.has(sql)) prepared.set(sql, db.prepare(sql));
  return prepared.get(sql);
}
export const breathe = () => new Promise(setImmediate);

// ── What was pressed ────────────────────────────────────────────

const KEPT = 1000;
export const LOG = {
  add: 'INSERT INTO ml_owner_log (at, what, kind, many) VALUES (@at, @what, @kind, @many)',
  short: 'DELETE FROM ml_owner_log WHERE id <= (SELECT MAX(id) FROM ml_owner_log) - @kept',
  last: 'SELECT at, what, kind, many FROM ml_owner_log ORDER BY id DESC LIMIT @many',
};
/** When, what and how many. Never the name or the number of anything. */
export function pressed(what, kind, many) { ask(LOG.add).run({ at: Date.now(), what, kind, many }); ask(LOG.short).run({ kept: KEPT }); }
export const lastPressed = (many = 12) => ask(LOG.last).all({ many });
