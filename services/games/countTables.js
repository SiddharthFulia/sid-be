// The tables behind likes, plays and time, and every question to them.
//
//   game_likes   one line for each person and game they like
//   game_counts  one line for each game: what the page shows
//   game_days    the same for each day (UTC), for the owner. `likes` are those given on
//                that day that still stand.
//
// Two processes write: the API (likes.js) and the rooms, when a match ends (matchCounter
// below). So a counter changes only by "+ n" or "- 1" in SQL, never read, added up in
// JavaScript and written back, and always in one transaction with what it counts.

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS game_likes (
    game       TEXT    NOT NULL CHECK (length(game) BETWEEN 1 AND 40),
    whoHash    BLOB    NOT NULL CHECK (length(whoHash) = 32),
    createdAt  TEXT    NOT NULL CHECK (length(createdAt) = 10),
    PRIMARY KEY (game, whoHash)
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS idx_game_likes_who ON game_likes(whoHash);

  CREATE TABLE IF NOT EXISTS game_counts (
    game       TEXT    NOT NULL PRIMARY KEY CHECK (length(game) BETWEEN 1 AND 40),
    likes      INTEGER NOT NULL DEFAULT 0 CHECK (likes >= 0),
    plays      INTEGER NOT NULL DEFAULT 0 CHECK (plays >= 0),
    seconds    INTEGER NOT NULL DEFAULT 0 CHECK (seconds >= 0),
    updatedAt  TEXT    NOT NULL
  ) WITHOUT ROWID;

  CREATE TABLE IF NOT EXISTS game_days (
    day        TEXT    NOT NULL CHECK (length(day) = 10),
    game       TEXT    NOT NULL CHECK (length(game) BETWEEN 1 AND 40),
    plays      INTEGER NOT NULL DEFAULT 0 CHECK (plays >= 0),
    seconds    INTEGER NOT NULL DEFAULT 0 CHECK (seconds >= 0),
    likes      INTEGER NOT NULL DEFAULT 0 CHECK (likes >= 0),
    PRIMARY KEY (day, game)
  ) WITHOUT ROWID;
`;

export const SQL = {
  counts: 'SELECT game, likes, plays, seconds FROM game_counts',   // all of it: as many lines as there are games
  likes: 'SELECT likes FROM game_counts WHERE game = ?',
  mine: 'SELECT game FROM game_likes WHERE whoHash = ?',
  has: 'SELECT 1 FROM game_likes WHERE game = @game AND whoHash = @who',
  addLike: 'INSERT INTO game_likes (game, whoHash, createdAt) VALUES (@game, @who, @day) ON CONFLICT(game, whoHash) DO NOTHING',
  dropLike: 'DELETE FROM game_likes WHERE game = @game AND whoHash = @who RETURNING game, createdAt AS day',
  moveLikes: 'UPDATE OR IGNORE game_likes SET whoHash = @to WHERE whoHash = @from',
  dropAll: 'DELETE FROM game_likes WHERE whoHash = ? RETURNING game, createdAt AS day',
  count: `INSERT INTO game_counts (game, likes, plays, seconds, updatedAt) VALUES (@game, @likes, @plays, @seconds, @at)
    ON CONFLICT(game) DO UPDATE SET likes = likes + @likes, plays = plays + @plays, seconds = seconds + @seconds, updatedAt = @at`,
  countDay: `INSERT INTO game_days (day, game, plays, seconds, likes) VALUES (@day, @game, @plays, @seconds, @likes)
    ON CONFLICT(day, game) DO UPDATE SET plays = plays + @plays, seconds = seconds + @seconds, likes = likes + @likes`,
  unlike: 'UPDATE game_counts SET likes = likes - 1, updatedAt = @at WHERE game = @game',
  unlikeDay: 'UPDATE game_days SET likes = likes - 1 WHERE day = @day AND game = @game',
  days: 'SELECT day, game, plays, seconds, likes FROM game_days WHERE day >= ?',
  daysOf: 'SELECT day, plays, seconds, likes FROM game_days WHERE day >= @from AND game = @game',
};

// The matches from before anybody counted, once. They are taken only when the kept ones
// are all there ever were: play_hours has the sums of every match, play_matches forgets
// the oldest. As soon as one match is counted, this is over.
const COUNTED = "SELECT 1 FROM game_counts WHERE game >= 'play-' AND game < 'play.' AND plays > 0 LIMIT 1";
const SUMS = ['SELECT game, COUNT(*) AS matches, SUM(people) AS people, SUM(seconds) AS seconds FROM play_matches GROUP BY game ORDER BY game',
  'SELECT game, SUM(matches) AS matches, SUM(people) AS people, SUM(seconds) AS seconds FROM play_hours GROUP BY game ORDER BY game'];
const BEFORE = `SELECT 'play-' || game AS game, substr(createdAt, 1, 10) AS day, SUM(people) AS plays, SUM(people * seconds) AS seconds, 0 AS likes
  FROM play_matches WHERE people > 0 GROUP BY game, substr(createdAt, 1, 10)`;

export const dayOf = (at) => new Date(at).toISOString().slice(0, 10);

/** Makes the tables if they are not there. Throws when that can't be. */
export function countTables(db) {
  db.exec(SCHEMA);
  const q = Object.fromEntries(Object.entries(SQL).map(([name, sql]) => [name, db.prepare(sql)]));
  q.likes.pluck(); q.mine.pluck(); q.has.pluck();
  const there = db.prepare("SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name IN ('play_matches', 'play_hours')").pluck().get() === 2;
  if (there && !db.prepare(COUNTED).get()) db.transaction(() => {
    if (db.prepare(COUNTED).get()) return;                        // another process was faster
    const [kept, ever] = SUMS.map((sql) => JSON.stringify(db.prepare(sql).all()));
    if (kept !== ever) return;
    const at = new Date().toISOString();
    for (const line of db.prepare(BEFORE).all()) { q.count.run({ ...line, at }); q.countDay.run(line); }
  }).immediate();
  return q;
}

/**
 * For the rooms: gives back what counts a finished match, called inside the transaction
 * that writes it. One play is one person's round: four people at a table for a minute are
 * four plays and four minutes. The computer doesn't count. A match in the rooms is
 * `play-<id>`, because chess and the board games have a page of their own too.
 */
export function matchCounter(db) {
  let q;
  try { q = countTables(db); } catch (err) {
    if (/^SQLITE_(BUSY|LOCKED)/.test(err.code)) throw err;        // tried again with the other tables of the rooms
    return () => {};                                              // matches are kept, only not counted
  }
  return ({ game, people, seconds, at }) => {
    if (!people) return;
    const line = { game: `play-${game}`, plays: people, seconds: people * seconds, likes: 0, at, day: at.slice(0, 10) };
    q.count.run(line);
    q.countDay.run(line);
  };
}
