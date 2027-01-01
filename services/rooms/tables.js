// The tables of /play and every question to them. The rooms process writes (its store
// thread, storeThread.js), the API reads for the owner's page. No addresses, no keys:
// a browser is known by the hash of the random key it made itself.

import { setImmediate } from 'timers/promises';
import { assertRoom } from '../diskRoom.js';
import { matchCounter } from '../games/countTables.js';
import { bare } from './shared/names.js';

// `ofOne`, `ofAll`: new characters in an hour from one address, and from everybody together.
export const MOST = { characters: 50_000, ofOne: 40, ofAll: 1000, matches: 200_000, loadDays: 731 };
const HOUR = 3_600_000, DAY = 24 * HOUR, UNUSED = 183 * DAY, NAMES = 90 * DAY;
export const PAGE = 50;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS play_characters (
    id         INTEGER PRIMARY KEY,
    keyHash    BLOB    NOT NULL CHECK (length(keyHash) = 32),
    slot       INTEGER NOT NULL CHECK (slot BETWEEN 0 AND 7),
    name       TEXT    NOT NULL CHECK (length(name) BETWEEN 1 AND 40),
    look       TEXT    NOT NULL CHECK (length(look) <= 400),
    createdAt  TEXT    NOT NULL,
    updatedAt  TEXT    NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_play_characters_one ON play_characters(keyHash, slot);
  CREATE INDEX IF NOT EXISTS idx_play_characters_old ON play_characters(updatedAt);

  CREATE TABLE IF NOT EXISTS play_matches (
    id         INTEGER PRIMARY KEY,
    game       TEXT    NOT NULL CHECK (length(game) BETWEEN 1 AND 40),
    options    TEXT    NOT NULL,
    isOpen     INTEGER NOT NULL CHECK (isOpen IN (0, 1)),
    startedAt  TEXT    NOT NULL,
    seconds    INTEGER NOT NULL CHECK (seconds >= 0),
    seats      INTEGER NOT NULL,
    people     INTEGER NOT NULL,
    winner     INTEGER,
    note       TEXT    NOT NULL DEFAULT '',
    createdAt  TEXT    NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_play_matches_new  ON play_matches(createdAt);
  CREATE INDEX IF NOT EXISTS idx_play_matches_game ON play_matches(game, createdAt);

  CREATE TABLE IF NOT EXISTS play_players (
    matchId    INTEGER NOT NULL REFERENCES play_matches(id) ON DELETE CASCADE,
    seat       INTEGER NOT NULL,
    name       TEXT    NOT NULL,
    bare       TEXT    NOT NULL,
    bot        INTEGER NOT NULL DEFAULT 0,
    place      INTEGER NOT NULL,
    score      INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (matchId, seat)
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS idx_play_players_bare  ON play_players(bare);
  CREATE INDEX IF NOT EXISTS idx_play_players_named ON play_players(matchId) WHERE bare <> '';

  CREATE TABLE IF NOT EXISTS play_hours (
    day        TEXT    NOT NULL CHECK (length(day) = 10),
    hour       INTEGER NOT NULL CHECK (hour BETWEEN 0 AND 23),
    game       TEXT    NOT NULL,
    matches    INTEGER NOT NULL DEFAULT 0,
    people     INTEGER NOT NULL DEFAULT 0,
    seconds    INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (day, hour, game)
  ) WITHOUT ROWID;

  CREATE TABLE IF NOT EXISTS play_load (
    day        TEXT    NOT NULL CHECK (length(day) = 10),
    hour       INTEGER NOT NULL CHECK (hour BETWEEN 0 AND 23),
    live       INTEGER NOT NULL,
    people     INTEGER NOT NULL,
    load       REAL    NOT NULL,
    late99     REAL    NOT NULL,
    longest    REAL    NOT NULL,
    rate       INTEGER NOT NULL,
    memory     INTEGER NOT NULL,
    hardness   REAL    NOT NULL,
    PRIMARY KEY (day, hour)
  ) WITHOUT ROWID;
`;

const AT_ONCE = 100;                       // names taken out in one piece, a few ms
const BETWEEN = 'm.createdAt >= @from AND m.createdAt < @to';
const NAMED = 'm.id IN (SELECT matchId FROM play_players WHERE bare >= @name AND bare < @nameTo)';
export const SQL = {
  chars: 'SELECT slot, name, look FROM play_characters WHERE keyHash = ? ORDER BY slot',
  putChar: `INSERT INTO play_characters (keyHash, slot, name, look, createdAt, updatedAt) VALUES (@key, @slot, @name, @look, @at, @at)
    ON CONFLICT(keyHash, slot) DO UPDATE SET name = @name, look = @look, updatedAt = @at`,
  dropChar: 'DELETE FROM play_characters WHERE keyHash = ? AND slot = ?',
  forget: 'DELETE FROM play_characters WHERE keyHash = ?',
  usedChars: 'UPDATE play_characters SET updatedAt = @at WHERE keyHash = @key AND updatedAt < @before',
  oldChars: 'DELETE FROM play_characters WHERE updatedAt < ?',

  addMatch: 'INSERT INTO play_matches (game, options, isOpen, startedAt, seconds, seats, people, winner, note, createdAt) VALUES (@game, @options, @isOpen, @startedAt, @seconds, @seats, @people, @winner, @note, @at)',
  addPlayer: 'INSERT INTO play_players (matchId, seat, name, bare, bot, place, score) VALUES (@matchId, @seat, @name, @bare, @bot, @place, @score)',
  addHour: `INSERT INTO play_hours (day, hour, game, matches, people, seconds) VALUES (@day, @hour, @game, 1, @people, @seconds)
    ON CONFLICT(day, hour, game) DO UPDATE SET matches = matches + 1, people = people + @people, seconds = seconds + @seconds`,
  oldMatches: 'DELETE FROM play_matches WHERE id <= ?',
  putLoad: `INSERT INTO play_load (day, hour, live, people, load, late99, longest, rate, memory, hardness) VALUES (@day, @hour, @live, @people, @load, @late99, @longest, @rate, @memory, @hardness)
    ON CONFLICT(day, hour) DO UPDATE SET live = @live, people = @people, load = @load, late99 = @late99, longest = @longest, rate = @rate, memory = @memory, hardness = @hardness WHERE @hardness > hardness`,
  oldLoad: 'DELETE FROM play_load WHERE day < ?',

  matches: `SELECT m.* FROM play_matches m WHERE ${BETWEEN} ORDER BY m.createdAt DESC LIMIT @limit OFFSET @offset`,
  matchesOfGame: `SELECT m.* FROM play_matches m WHERE m.game = @game AND ${BETWEEN} ORDER BY m.createdAt DESC LIMIT @limit OFFSET @offset`,
  matchesOfName: `SELECT m.* FROM play_matches m WHERE ${NAMED} AND ${BETWEEN} AND (@game = '' OR m.game = @game) ORDER BY m.id DESC LIMIT @limit OFFSET @offset`,
  players: 'SELECT seat, name, bot, place, score FROM play_players WHERE matchId = ? ORDER BY seat',
  days: 'SELECT day, game, SUM(matches) AS matches, SUM(people) AS people, SUM(seconds) AS seconds FROM play_hours WHERE day BETWEEN ? AND ? GROUP BY day, game',
  load: 'SELECT day, hour, live, people, load, late99, longest, rate, memory FROM play_load WHERE day BETWEEN ? AND ? ORDER BY day, hour',
  hours: 'SELECT hour, SUM(matches) AS matches FROM play_hours WHERE day BETWEEN ? AND ? GROUP BY hour',

  someOfName: `SELECT matchId, seat FROM play_players WHERE bare = ? LIMIT ${AT_ONCE}`,
  withNames: `SELECT matchId, seat FROM play_players INDEXED BY idx_play_players_named WHERE bare <> '' ORDER BY matchId LIMIT ${AT_ONCE}`,
  endedAt: 'SELECT createdAt FROM play_matches WHERE id = ?',
  note: 'SELECT note FROM play_matches WHERE id = ?',
  setNote: 'UPDATE play_matches SET note = ? WHERE id = ?',
  takeName: "UPDATE play_players SET name = 'Player', bare = '' WHERE matchId = ? AND seat = ?",
};

const refused = (why) => Object.assign(new Error(why), { name: 'Refused' });
/** So many in an hour for each. They come back evenly. */
function hourly(most) {
  const used = new Map();
  const left = (who) => { const u = used.get(who); return u ? Math.min(most, u.left + (Math.max(0, Date.now() - u.at) / HOUR) * most) : most; };
  return {
    left,
    take(who) {
      used.set(who, { left: left(who) - 1, at: Date.now() });
      if (used.size > 5000) for (const [one, { at }] of used) if (Date.now() - at > HOUR) used.delete(one);
    },
  };
}

/** What the owner looks at. It only reads, so it works on a connection that can't write too (services/database/look.js). */
export function playHistory(db) {
  const q = Object.fromEntries(['matches', 'matchesOfGame', 'matchesOfName', 'players', 'hours', 'load', 'days'].map((name) => [name, db.prepare(SQL[name])]));
  return {
    /** The newest first. `day`: when they ended (UTC). `name`: the beginning of a player's name. */
    matches({ game = '', day = '', name = '', offset = 0 }) {
      const words = { game, from: day, to: day ? `${day}~` : '~', name: bare(name), nameTo: `${bare(name)}\u{10ffff}`, limit: PAGE + 1, offset };
      const list = q[name ? 'matchesOfName' : game ? 'matchesOfGame' : 'matches'].all(words);
      return {
        more: list.length > PAGE,
        matches: list.slice(0, PAGE).map((m) => ({ ...m, options: JSON.parse(m.options), isOpen: m.isOpen === 1, players: q.players.all(m.id) })),
      };
    },
    /**
     * What was played on each day, and in each hour (UTC) of all these days together: matches. `hard`: the hardest
     * ten seconds of every hour with a live match, of the last 31 of these days: a year of them is a lot to send.
     */
    days(from, to) {
      const hours = Array(24).fill(0);
      for (const { hour, matches } of q.hours.all(from, to)) hours[hour] = matches;
      const month = new Date(Date.parse(to) - 30 * 86_400_000).toISOString().slice(0, 10);
      const hard = q.load.all(from > month ? from : month, to).map(({ day, hour, ...load }) => ({ hour: `${day}T${String(hour).padStart(2, '0')}:00:00Z`, ...load }));
      return { days: q.days.all(from, to), hours, hard };
    },
  };
}

/** Makes the tables if they are not there. Throws when that can't be. */
export function playTables(db, most = MOST) {
  db.exec(SCHEMA);
  const q = Object.fromEntries(Object.entries(SQL).map(([name, sql]) => [name, db.prepare(sql)]));
  const countPlays = matchCounter(db);
  let characters = db.prepare('SELECT COUNT(*) FROM play_characters').pluck().get();
  const now = (before = 0) => new Date(Date.now() - before).toISOString();
  const ofOne = hourly(most.ofOne), ofAll = hourly(most.ofAll);
  const chars = (key) => q.chars.all(key).map((c) => ({ ...c, look: JSON.parse(c.look) }));

  const saveMatch = db.transaction(({ game, options, isOpen, startedAt, seconds, players, winner, note }) => {
    const at = now(), people = players.filter((p) => !p.bot).length;
    const matchId = Number(q.addMatch.run({ game, options: JSON.stringify(options), isOpen: isOpen ? 1 : 0, startedAt: new Date(startedAt).toISOString(), seconds, seats: players.length, people, winner, note: note.slice(0, 200), at }).lastInsertRowid);
    for (const p of players) q.addPlayer.run({ matchId, seat: p.seat, name: p.name, bare: p.bot ? '' : bare(p.name), bot: p.bot, place: p.place, score: Math.round(p.score) || 0 });
    q.addHour.run({ day: at.slice(0, 10), hour: Number(at.slice(11, 13)), game, people, seconds });
    countPlays({ game, people, seconds, at });
    q.oldMatches.run(matchId - most.matches);
  });

  /** The names of these seats are gone, also from the sentence about the match. It begins with a name, the longest that fits: "Ada gave up." */
  const takeNames = db.transaction((seats) => {
    for (const { matchId, seat } of seats) {
      const note = q.note.pluck().get(matchId);
      const [said] = q.players.all(matchId).filter((p) => note.startsWith(`${p.name} `)).sort((a, b) => b.name.length - a.name.length);
      if (said?.seat === seat) q.setNote.run(`Player${note.slice(said.name.length)}`, matchId);
      q.takeName.run(matchId, seat);
    }
    return seats.length;
  });

  return {
    chars,
    /** `from`: the address it comes from, when that is known. Nobody loses a character to somebody else's new one. */
    saveChar(key, { slot, name, look }, from) {
      assertRoom(0, { message: 'The server is short of room and can not save characters right now.' });
      const isNew = !q.chars.all(key).some((c) => c.slot === slot);
      if (isNew) {
        if ((from && ofOne.left(from) < 1) || ofAll.left('') < 1) throw refused('Too many new characters in a short time. Please try again later.');
        if (characters >= most.characters) characters -= q.oldChars.run(now(UNUSED)).changes;
        if (characters >= most.characters) throw refused('There is no room for new characters right now.');
      }
      q.putChar.run({ key, slot, name, look: JSON.stringify(look), at: now() });
      if (isNew) { characters += 1; ofAll.take(''); if (from) ofOne.take(from); }
      return chars(key);
    },
    /** They were here again. Written down once a day at most. */
    used(key) { assertRoom(0); q.usedChars.run({ key, at: now(), before: now(DAY) }); },
    dropChar(key, slot) { characters -= q.dropChar.run(key, slot).changes; return chars(key); },
    forget(key) { characters -= q.forget.run(key).changes; return []; },
    saveMatch(match) { assertRoom(0); saveMatch.immediate(match); },
    /** The hardest ten seconds of an hour (hardest.js). The harder ones stay. */
    saveLoad(load) {
      assertRoom(0);
      q.putLoad.run(load);
      q.oldLoad.run(new Date(Date.parse(load.day) - MOST.loadDays * 86_400_000).toISOString().slice(0, 10));
    },

    /** Takes the names out of some matches older than 90 days. Gives back how many; 0: no more. */
    oldNames() {
      assertRoom(0);
      const limit = now(NAMES), seats = q.withNames.all(), young = seats.findIndex((s) => q.endedAt.pluck().get(s.matchId) >= limit);
      return takeNames.immediate(young < 0 ? seats : seats.slice(0, young));
    },

    // ── For the owner ──
    ...playHistory(db),
    /** The name is gone from every match. In pieces, because the site has to answer others in between. */
    async removeName(name) {
      const wanted = bare(name);
      let removed = 0;
      for (let seats; wanted && (seats = q.someOfName.all(wanted)).length; await setImmediate()) removed += takeNames.immediate(seats);
      return removed;
    },
  };
}
