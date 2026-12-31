// Which browser a saved game, a player of an online match and a puzzle player belong to.
//
// The columns for that came when the tables already had rows in them. They are only added
// after a good copy of the database (services/dbCopies). Until then hasOwners() says no, asks
// again with the next request, and chess goes on without them:
//   - saved games: a browser has none, and saving is refused with NOT_NOW; the vault reaches
//     every game as before
//   - online matches are played as always, and are given to nobody at their end
//   - puzzles are played as always, a rating only changes with the vault, and no new player is made
//
// NULL in such a column: from before there were owners, or from a page that sent no key.
// Nobody can prove that a row like that is theirs, so only the vault changes it.

import logger from '../../helpers/logger.js';
import { ownerHash } from '../auth/clientKey.js';
import { db } from '../aiVideo/db.js';
import { mayAddTables } from '../dbCopies/index.js';

export const NOT_NOW = 'Saving is not possible at the moment. Please try again later.';

const has = db.prepare('SELECT 1 FROM pragma_table_info(?) WHERE name = ?');
const addColumn = (table, column) => { if (!has.get(table, column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} TEXT`); };

// `last`: with that one the others are there too, all of a part come in one transaction.
const PARTS = {
  games: {
    last: ['chess_matches', 'blackOwnerHash'],
    change() {
      addColumn('chess_games', 'ownerHash');
      db.exec('CREATE INDEX IF NOT EXISTS idx_chess_games_owner ON chess_games(ownerHash, updatedAt DESC)');
      addColumn('chess_matches', 'whiteOwnerHash');
      addColumn('chess_matches', 'blackOwnerHash');
    },
  },
  puzzles: { last: ['chess_puzzle_users', 'ownerHash'], change() { addColumn('chess_puzzle_users', 'ownerHash'); } },
};
const ready = new Set();
let told = null;                 // the last error in the log, so that it isn't there once for each request

/** Are the columns of 'games' or 'puzzles' there? Adds them as soon as that is allowed. */
export function hasOwners(part) {
  if (ready.has(part)) return true;
  const { last, change } = PARTS[part];
  try {
    if (!has.get(...last)) {
      if (!mayAddTables()) return false;
      db.transaction(change).immediate();
      logger.info(`chess: ${part} can belong to a browser now`);
    }
    ready.add(part);
    return true;
  } catch (err) {
    if (told !== err.message) logger.error(`chess: the owner columns for ${part} could not be added`, err.message);
    told = err.message;
    return false;
  }
}

/** Who sends this request. `vault` only behind maybeVault or requireVault, else it is false. */
export const whoAsks = (req) => ({ vault: !!req.vault, ownerHash: ownerHash('chess', req.get('x-client-key')) });

/** May they change what belongs to this hash? */
export const isTheirs = (owner, who) => Boolean(who?.vault || (owner && owner === who?.ownerHash));
