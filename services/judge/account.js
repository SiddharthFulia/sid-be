// What happens here when an account goes, or when a browser wants to be rid of what it has here. services/player and
// services/algo ask, so nothing in here asks back there.

import logger from '../../helpers/logger.js';
import { db as accounts } from '../aiVideo/db.js';
import { accountOwner } from '../ml/account.js';
import { forgetOwner } from './line.js';
import { isThere } from './store.js';

let stmt = null;
const isGone = (id) => { stmt ??= accounts.prepare('SELECT 1 FROM player_accounts WHERE id = ?'); return stmt.get(id) === undefined; };

/**
 * Everything of one owner (a:<number> or k:<hash>): what waits, what runs, every program and result, and what was compiled
 * for them. false: the file could not be written. Then it goes within the hour, like everything in it, and nobody can ask for it.
 */
export function forgetVisitor(owner) {
  try { if (isThere()) forgetOwner(owner); return true; } catch (err) { logger.warn('[judge] what belonged to somebody goes within the hour', err.code ?? err.message); return false; }
}
/** Called in the step that deletes the account. That step can still fail, so a moment later it is looked at whether the account is really gone. */
export function forgetAccount(id) {
  setImmediate(() => { try { if (isGone(id)) forgetVisitor(accountOwner(id)); } catch (err) { logger.warn('[judge] nobody could say whether an account is gone', err.code ?? err.message); } });
}
