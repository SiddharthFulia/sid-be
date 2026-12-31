// SQLite store for the chess saved-games library.
//
// Lichess-style: every game saved as PGN + metadata. The FE library list
// renders one card per row with preview FEN, engine info, result, etc.
//
// A game belongs to the browser that saved it. Everything that reads or changes
// one takes `who` = { ownerHash, vault }: the vault reaches every row, a browser
// its own, and a caller without a key none. No row leaves this file with its owner.
// The column for that may still be missing: see owners.js.

import { db } from '../aiVideo/db.js';
import { GameRefused } from './gameInput.js';
import { needSpace, sizeOf, spaceChanged } from './gameSpace.js';
import { NOT_NOW, hasOwners } from './owners.js';

export const canSave = () => hasOwners('games');
const needSaving = () => { if (!canSave()) throw new GameRefused(NOT_NOW, 503); };

let insertStmt = null;
const prepareInsert = () => db.prepare(`INSERT INTO chess_games (
  name, pgn, fen, side, mode, engineName, engineType, engineStrength,
  timeControl, result, moveCount, collection, variant, startFen, movesUci,
  ownerHash, createdAt, updatedAt
) VALUES (
  @name, @pgn, @fen, @side, @mode, @engineName, @engineType, @engineStrength,
  @timeControl, @result, @moveCount, @collection, @variant, @startFen, @movesUci,
  @ownerHash, @createdAt, @updatedAt
)`);

// `ownerHash = NULL` is never true, so without a key nothing matches. As long as there
// is no such column, nothing belongs to a browser.
const mine = () => (canSave() ? '(@vault = 1 OR ownerHash = @ownerHash)' : '@vault = 1');
const reach = (who) => ({ vault: who?.vault ? 1 : 0, ownerHash: who?.ownerHash ?? null });

const withoutOwner = ({ ownerHash, ...row }) => row;

const UPDATABLE_COLS = new Set([
  'name', 'pgn', 'fen', 'side', 'mode', 'engineName', 'engineType',
  'engineStrength', 'timeControl', 'result', 'moveCount', 'collection',
  'variant', 'startFen', 'movesUci', 'updatedAt',
]);

function insert(data, ownerHash) {
  const now = new Date().toISOString();
  const row = {
    name: data.name || `Game · ${now.slice(0, 10)}`,
    pgn: data.pgn || '',
    fen: data.fen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    side: data.side || null,
    mode: data.mode || 'play',
    engineName: data.engineName || null,
    engineType: data.engineType || null,
    engineStrength: data.engineStrength || null,
    timeControl: data.timeControl || null,
    result: data.result || '*',
    moveCount: data.moveCount || 0,
    collection: data.collection || null,
    variant: data.variant || 'standard',
    startFen: data.startFen || null,
    movesUci: data.movesUci || null,
    ownerHash,
    createdAt: now,
    updatedAt: now,
  };
  insertStmt ??= prepareInsert();
  const info = insertStmt.run(row);
  return { id: info.lastInsertRowid, ...row };
}

/** Did this browser get its copy of an online match that is over? None is made when the room is full, or for a page that sent no key. */
export const hasCopy = ({ pgn, completedAt }, ownerHash) => !!ownerHash && canSave()
  && !!db.prepare("SELECT 1 FROM chess_games WHERE ownerHash = ? AND mode = 'live' AND pgn = ? AND createdAt >= ?").get(ownerHash, pgn, completedAt);

export function createGame(data, ownerHash = null) {
  needSaving();
  const size = sizeOf(data);
  needSpace(size);
  const game = insert(data, ownerHash);
  spaceChanged(size);
  return withoutOwner(game);
}

export function getGame(id, who) {
  const row = db.prepare(`SELECT * FROM chess_games WHERE id = @id AND ${mine()}`).get({ id, ...reach(who) });
  return row ? withoutOwner(row) : null;
}

export function updateGame(id, patch, who) {
  if (!who?.vault) needSaving();
  const existing = getGame(id, who);
  if (!existing) return null;
  const cols = Object.keys(patch).filter(c => UPDATABLE_COLS.has(c));
  if (cols.length === 0) return existing;
  const more = sizeOf({ ...existing, ...patch }) - sizeOf(existing);
  if (more > 0) needSpace(more);   // a new name or a shorter game always fits
  // Always bump updatedAt on any change.
  if (!cols.includes('updatedAt')) cols.push('updatedAt');
  const params = { id, ...reach(who), updatedAt: new Date().toISOString() };
  for (const c of cols) params[c] = c === 'updatedAt' ? params.updatedAt : patch[c];
  const set = cols.map(c => `${c} = @${c}`).join(', ');
  db.prepare(`UPDATE chess_games SET ${set} WHERE id = @id AND ${mine()}`).run(params);
  spaceChanged(more);
  return getGame(id, who);
}

export function deleteGame(id, who) {
  const gone = db.prepare(`DELETE FROM chess_games WHERE id = @id AND ${mine()} RETURNING pgn, movesUci`).get({ id, ...reach(who) });
  if (gone) spaceChanged(-sizeOf(gone));
  return Boolean(gone);
}

// One page of saved games, newest first, and how many there are in all.
export function listGames({ limit = 50, offset = 0, result, variant, who } = {}) {
  const safe = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 200);
  const skip = Math.min(Math.max(parseInt(offset, 10) || 0, 0), 1_000_000);
  const where = [];
  const params = [];
  if (!who?.vault) {
    if (!canSave()) return { items: [], total: 0 };
    where.push('ownerHash = ?'); params.push(who?.ownerHash ?? null);
  }
  if (result && ['1-0', '0-1', '1/2-1/2', '*'].includes(result)) {
    where.push('result = ?'); params.push(result);
  }
  if (variant && typeof variant === 'string' && variant.length <= 24) {
    where.push('variant = ?'); params.push(variant);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  // The id settles the order of games saved in the same second, so no page repeats one.
  const items = db.prepare(
    `SELECT * FROM chess_games ${clause} ORDER BY updatedAt DESC, id DESC LIMIT ? OFFSET ?`
  ).all(...params, safe, skip).map(withoutOwner);
  const { total } = db.prepare(`SELECT COUNT(*) AS total FROM chess_games ${clause}`).get(...params);
  return { items, total };
}

// ─── Collections ─────────────────────────────────────────────────────
// Folder-style grouping of saved games. Each row in chess_games can opt
// into a `collection` text label — when a PGN file with 100+ games is
// bulk-uploaded, all rows land under the same collection so the FE can
// fold them under a single ►/▼ header.
// Bulk insert N games under one collection in a single SQLite transaction
// so a 100-game PGN file saves atomically (no half-saved batches if the
// connection drops mid-flight). Returns the array of new row ids.
const insertAll = db.transaction((games, collection, ownerHash) => (
  games.map((g) => insert({ mode: 'analyze', ...g, collection }, ownerHash).id)
));
export function bulkCreateGames(games, collection, ownerHash = null) {
  needSaving();
  const size = games.reduce((sum, game) => sum + sizeOf(game), 0);
  needSpace(size);
  const ids = insertAll(games, collection, ownerHash);
  spaceChanged(size);
  return ids;
}
