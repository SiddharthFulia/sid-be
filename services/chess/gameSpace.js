// How much room all saved games take together, and whether more still fits. Without
// a ceiling a few strangers could fill the disk that every upload and the nightly
// copies of the database need. Counted once, then kept up to date by gameStore.js,
// the only place that writes games. The server is one process.

import { db } from '../aiVideo/db.js';
import { NoRoom, assertRoom } from '../diskRoom.js';
import { MB, int } from '../editor/config.js';

export const MOST = int('CHESS_MOST_MB', 500) * MB;
const REST = 1024;   // the names, positions and dates of a game, and its places in the indexes

const bytes = (text) => Buffer.byteLength(text || '');
export const sizeOf = (game) => REST + bytes(game.pgn) + bytes(game.movesUci);

let taken = null;
export const spaceTaken = () => (taken ??= db.prepare(
  'SELECT COUNT(*) * ? + COALESCE(SUM(octet_length(pgn) + COALESCE(octet_length(movesUci), 0)), 0) FROM chess_games',
).pluck().get(REST));

/** Throws NoRoom when that many bytes more don't fit. */
export function needSpace(more) {
  assertRoom(more, { message: 'The server is short of room and can not save games right now.' });
  if (spaceTaken() + more > MOST) throw Object.assign(new NoRoom('The room for saved games is full, so no more can be saved right now.'), { code: 'FULL' });
}

/** After games were saved, changed or deleted. Nothing to do as long as nobody has counted. */
export const spaceChanged = (by) => { if (taken !== null) taken += by; };
