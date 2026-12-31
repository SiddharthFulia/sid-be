// What a visitor may store in the saved-games library. Anybody can send a game, so
// every field has a kind and a size. The page checks the big ones before it sends
// anything (portfolio src/lib/savedGames.js has the same numbers).

export const LIMITS = { name: 80, pgn: 100_000, games: 500, upload: 5_000_000 };
// How often one address may do it in so many minutes; `allFiles` is for everybody together.
// Twenty players, not five: a school class can share one address, and a name that is taken counts as a try.
// For the same reason 60 matches and 300 puzzles: thirty children who each solve one a minute.
export const OFTEN = { minutes: 10, games: 60, changes: 120, files: 5, allFiles: 30, players: 20, matches: 60, attempts: 300 };

const TEXTS = {
  name: LIMITS.name, pgn: LIMITS.pgn, movesUci: 20_000, fen: 200, startFen: 200,
  side: 60, mode: 60, engineName: 60, engineType: 60, timeControl: 60, result: 60, variant: 60, collection: LIMITS.name,
};
const NUMBERS = ['engineStrength', 'moveCount'];
const count = (n) => n.toLocaleString('en-US');

export class GameRefused extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

/** The known fields of a game, checked. Everything else in the body is left out. */
export function readGame(body, which = 'this game') {
  const game = {};
  for (const [field, most] of Object.entries(TEXTS)) {
    const value = body?.[field];
    if (value == null) continue;
    if (typeof value !== 'string') throw new GameRefused(`${field} has to be text`);
    if (field === 'pgn' && value.length > most) throw new GameRefused(`${which} is too long, ${count(most)} characters is the most`, 413);
    const text = field === 'name' || field === 'collection' ? value.trim() : value;
    if (text.length > most) throw new GameRefused(`${field} too long (max ${count(most)} chars)`);
    game[field] = text;
  }
  for (const field of NUMBERS) {
    const value = body?.[field];
    if (value == null) continue;
    if (!Number.isInteger(value) || value < 0 || value > 100_000) throw new GameRefused(`${field} has to be a whole number`);
    game[field] = value;
  }
  if (!game.name) delete game.name;       // a game keeps its name, or gets one from the store
  return game;
}

/** A whole PGN file: { games, collection }. */
export function readGames(body) {
  const { games, collection } = body || {};
  if (!Array.isArray(games) || games.length === 0) throw new GameRefused('games must be a non-empty array');
  if (games.length > LIMITS.games) throw new GameRefused(`${count(games.length)} games are too many, ${LIMITS.games} at once is the most`, 413);
  const name = readGame({ collection }).collection;
  if (!name) throw new GameRefused('collection name is required');
  const read = games.map((g, i) => {
    if (typeof g?.pgn !== 'string') throw new GameRefused('every game needs a pgn string');
    return readGame(g, `game ${i + 1}`);
  });
  if (read.reduce((sum, g) => sum + g.pgn.length + (g.movesUci?.length ?? 0), 0) > LIMITS.upload) throw new GameRefused(`the games are too long together, ${count(LIMITS.upload)} characters is the most`, 413);
  return { games: read, collection: name };
}
