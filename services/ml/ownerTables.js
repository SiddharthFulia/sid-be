// What only the owner's page needs in data/sid.db: the indexes of its lists, which places take no new runs, and what the
// owner has pressed. Visitors notice nothing when it is missing, so it is made after the start and not before it: one
// piece after the other, and everybody else is answered in between. On a table like the one of today that is a few
// milliseconds each, with a million runs up to a second (README.md, "For the owner").

import logger from '../../helpers/logger.js';
import { db } from '../aiVideo/db.js';
import { mayAddTables } from '../dbCopies/index.js';
import { MlError } from './errors.js';
import { OWNERS, available } from './schema.js';

const NAMES = OWNERS.map((sql) => /IF NOT EXISTS (\w+)/.exec(sql)[1]);
const there = db.prepare('SELECT name FROM sqlite_master WHERE name IN (SELECT value FROM json_each(?))').pluck();
const missing = () => { const has = new Set(there.all(JSON.stringify(NAMES))); return OWNERS.filter((_, i) => !has.has(NAMES[i])); };

let ready = false, making = null, failed = 0;
/** Makes what is missing, as soon as that is allowed. Gives true when everything is there. */
export function makeOwnerTables() {
  if (ready) return Promise.resolve(true);
  making ??= (async () => {
    try {
      if (!available()) return false;
      const list = missing();
      if (list.length && !mayAddTables()) return false;
      const took = [];
      for (const sql of list) {
        const t = performance.now();
        db.exec(sql);
        took.push(performance.now() - t);
        await new Promise((r) => { setTimeout(r, 20); });
      }
      if (list.length) logger.info(`Machine learning: ${list.length} tables and indexes for the owner's page, the slowest took ${Math.round(Math.max(...took))} ms`);
      ready = true;
      return true;
    } catch (err) {
      if (Date.now() - failed > 60_000) logger.error("Machine learning: the indexes of the owner's page could not be made", err.code ?? err.message);
      failed = Date.now();
      return false;
    }
  })().finally(() => { making = null; });
  return making;
}
/** For every function of the owner. Asks for the missing ones on the way. */
export function needOwnerTables() {
  if (ready) return;
  makeOwnerTables();
  throw new MlError(503, 'NOT_READY', 'The lists are being prepared. Try again in a moment.', { retryAfterMs: 3000 });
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
