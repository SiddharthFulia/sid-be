// The scoreboards of the games. One line per browser and list: its best result
// ever and its best of this week. A list is a game, a difficulty and, where a
// game has them, a level or a size.
//
// A browser is known by the hash of a random key it made itself. No names, no
// addresses. What a visitor is called there is a figure from a fixed list and a
// number from here.
//
// If the tables can't be made, the server runs on without scoreboards: every
// function here then throws BoardError 503.

import crypto from 'crypto';
import { db } from '../aiVideo/db.js';
import logger from '../../helpers/logger.js';
import { ownerLook } from '../database/threads.js';
import { assertRoom } from '../diskRoom.js';

export class BoardError extends Error {
  constructor(status, code, message, more = {}) {
    super(message);
    Object.assign(this, { status, code, more });
  }
}

export const SHOWN = 20;
export const MOST_LINES = Number(process.env.SCOREBOARD_MOST_LINES) || 5000;   // in one list
const DAY = 86_400_000;

// `bestRank` and `weekRank` are what the lists are sorted by, always the lowest
// first: minus the points, or the time, or the moves (rankOf in boards.js).
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS scoreboard_players (
    id            INTEGER PRIMARY KEY,
    keyHash       BLOB    NOT NULL UNIQUE CHECK (length(keyHash) = 32),
    number        INTEGER NOT NULL CHECK (number BETWEEN 10 AND 99),
    createdAt     TEXT    NOT NULL
  );

  CREATE TABLE IF NOT EXISTS scoreboard_lines (
    id            INTEGER PRIMARY KEY,
    playerId      INTEGER NOT NULL REFERENCES scoreboard_players(id) ON DELETE CASCADE,
    game          TEXT    NOT NULL CHECK (length(game) BETWEEN 1 AND 40),
    difficulty    TEXT    NOT NULL CHECK (length(difficulty) <= 20),
    level         TEXT    NOT NULL DEFAULT '' CHECK (length(level) <= 20),
    kind          TEXT    NOT NULL CHECK (kind IN ('points', 'time', 'moves', 'strokes', 'stars', 'streak')),
    figure        TEXT    NOT NULL CHECK (length(figure) BETWEEN 1 AND 20),
    best          INTEGER NOT NULL CHECK (best >= 0),
    bestSeconds   INTEGER NOT NULL CHECK (bestSeconds >= 0),
    bestRank      INTEGER NOT NULL,
    bestAt        TEXT    NOT NULL,
    week          TEXT    NOT NULL CHECK (length(week) = 10),
    weekBest      INTEGER NOT NULL CHECK (weekBest >= 0),
    weekSeconds   INTEGER NOT NULL CHECK (weekSeconds >= 0),
    weekRank      INTEGER NOT NULL,
    weekAt        TEXT    NOT NULL,
    createdAt     TEXT    NOT NULL,
    updatedAt     TEXT    NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_scoreboard_one_line ON scoreboard_lines(playerId, game, difficulty, level, kind);
  CREATE INDEX IF NOT EXISTS idx_scoreboard_all_time ON scoreboard_lines(game, difficulty, level, kind, bestRank, bestAt);
  CREATE INDEX IF NOT EXISTS idx_scoreboard_week     ON scoreboard_lines(game, difficulty, level, kind, week, weekRank, weekAt);
  CREATE INDEX IF NOT EXISTS idx_scoreboard_game_new ON scoreboard_lines(game, updatedAt DESC);
  CREATE INDEX IF NOT EXISTS idx_scoreboard_new      ON scoreboard_lines(updatedAt DESC);
`;

const LIST = 'l.game = @game AND l.difficulty = @difficulty AND l.level = @level AND l.kind = @kind';
const SPANS = {
  all: { where: LIST, value: 'best', seconds: 'bestSeconds', rank: 'bestRank', at: 'bestAt' },
  week: { where: `${LIST} AND l.week = @week`, value: 'weekBest', seconds: 'weekSeconds', rank: 'weekRank', at: 'weekAt' },
};
const OWNER_COLUMNS = 'l.id, l.game, l.difficulty, l.level, l.kind, l.figure, p.number, l.best, l.bestSeconds, l.bestAt, l.week, l.weekBest, l.updatedAt';
const FROM = 'FROM scoreboard_lines l JOIN scoreboard_players p ON p.id = l.playerId';

export const SQL = {
  player: 'SELECT id, number FROM scoreboard_players WHERE keyHash = ?',
  mine: 'SELECT * FROM scoreboard_lines l WHERE l.playerId = @playerId AND l.game = @game AND l.difficulty = @difficulty AND l.level = @level AND l.kind = @kind',
  // For the ceiling: the last line of somebody who did not play this week.
  last: `SELECT id, playerId, bestRank AS rank, bestAt AS at FROM scoreboard_lines l WHERE ${LIST} AND l.week <> @week ORDER BY bestRank DESC, bestAt DESC LIMIT 1`,
  ownerNew: `SELECT ${OWNER_COLUMNS} ${FROM} WHERE l.updatedAt <= @now ORDER BY l.updatedAt DESC LIMIT @limit OFFSET @offset`,
  ownerGameNew: `SELECT ${OWNER_COLUMNS} ${FROM} WHERE l.game = @game ORDER BY l.updatedAt DESC LIMIT @limit OFFSET @offset`,
  ownerListBest: `SELECT ${OWNER_COLUMNS} ${FROM} WHERE ${LIST} ORDER BY l.bestRank, l.bestAt LIMIT @limit OFFSET @offset`,
  ownerLists: `SELECT difficulty, level, kind, COUNT(*) AS lines, MIN(bestRank) AS top FROM scoreboard_lines l WHERE l.game = @game GROUP BY difficulty, level, kind`,
  ownerWeek: `SELECT COUNT(*) AS lines FROM scoreboard_lines l WHERE ${SPANS.week.where}`,
};
for (const [span, s] of Object.entries(SPANS)) {
  SQL[`top:${span}`] = `SELECT l.playerId, l.figure, p.number, l.${s.value} AS value, l.${s.seconds} AS seconds, l.${s.at} AS at ${FROM} WHERE ${s.where} ORDER BY l.${s.rank}, l.${s.at} LIMIT ${SHOWN}`;
  SQL[`count:${span}`] = `SELECT COUNT(*) FROM scoreboard_lines l WHERE ${s.where}`;
  // Better ones, then those as good that were there first.
  SQL[`before:${span}`] = `SELECT (SELECT COUNT(*) FROM scoreboard_lines l WHERE ${s.where} AND l.${s.rank} < @rank) + (SELECT COUNT(*) FROM scoreboard_lines l WHERE ${s.where} AND l.${s.rank} = @rank AND l.${s.at} < @at)`;
}

let q = null;
try {
  db.exec(SCHEMA);
  q = Object.fromEntries(Object.entries(SQL).map(([name, sql]) => [name, db.prepare(sql)]));
  for (const name of Object.keys(q)) if (/^(count|before):/.test(name)) q[name].pluck();
  Object.assign(q, {
    // Neighbours get different numbers: 37 and 90 have no common divisor.
    addPlayer: db.prepare('INSERT INTO scoreboard_players (keyHash, number, createdAt) SELECT @keyHash, 10 + ((COALESCE(MAX(id), 0) + 1) * 37) % 90, @at FROM scoreboard_players'),
    addLine: db.prepare(`INSERT INTO scoreboard_lines (playerId, game, difficulty, level, kind, figure, best, bestSeconds, bestRank, bestAt, week, weekBest, weekSeconds, weekRank, weekAt, createdAt, updatedAt)
      VALUES (@playerId, @game, @difficulty, @level, @kind, @figure, @value, @seconds, @rank, @at, @week, @value, @seconds, @rank, @at, @at, @at)`),
    setBest: db.prepare('UPDATE scoreboard_lines SET best = @value, bestSeconds = @seconds, bestRank = @rank, bestAt = @at WHERE id = @id'),
    setWeek: db.prepare('UPDATE scoreboard_lines SET figure = @figure, week = @week, weekBest = @value, weekSeconds = @seconds, weekRank = @rank, weekAt = @at, updatedAt = @at WHERE id = @id'),
    lineOwner: db.prepare('SELECT playerId FROM scoreboard_lines WHERE id = ?').pluck(),
    dropLine: db.prepare('DELETE FROM scoreboard_lines WHERE id = ?'),
    dropPlayer: db.prepare('DELETE FROM scoreboard_players WHERE id = ?'),
    dropIdle: db.prepare('DELETE FROM scoreboard_players WHERE id = @id AND NOT EXISTS (SELECT 1 FROM scoreboard_lines WHERE playerId = @id)'),
    linesOf: db.prepare('SELECT COUNT(*) FROM scoreboard_lines WHERE playerId = ?').pluck(),
  });
} catch (err) {
  q = null;
  logger.error('The scoreboard tables could not be made, the scoreboards stay off', err.message);
}

export const available = () => q !== null;
const need = () => { if (!q) throw new BoardError(503, 'NOT_AVAILABLE', 'The scoreboard is not available right now.'); };

export const keyHash = (key) => crypto.createHash('sha256').update(`scoreboard:${key}`).digest();

/** The Monday a week began with, in UTC: '2026-12-28'. */
export function weekOf(now = Date.now()) {
  const day = (new Date(now).getUTCDay() + 6) % 7;
  return new Date(now - day * DAY).toISOString().slice(0, 10);
}

function placeOf(span, list, line) {
  const s = SPANS[span];
  if (!line || (span === 'week' && line.week !== list.week)) return null;
  return {
    place: q[`before:${span}`].get({ ...list, rank: line[s.rank], at: line[s.at] }) + 1,
    figure: line.figure, value: line[s.value], seconds: line[s.seconds], at: line[s.at],
  };
}

/** What the window shows: the first lines, how many there are, and the own one wherever it stands. */
export function readBoard(list, span, key, now = Date.now()) {
  need();
  const at = { ...list, week: weekOf(now) };
  const player = key ? q.player.get(keyHash(key)) : undefined;
  const lines = q[`top:${span}`].all(at).map(({ playerId, ...line }, i) => ({ place: i + 1, ...line, mine: playerId === player?.id }));
  const mine = player ? placeOf(span, at, q.mine.get({ ...at, playerId: player.id })) : null;
  return { span, week: at.week, total: q[`count:${span}`].get(at), lines, mine: mine && { ...mine, number: player.number, mine: true } };
}

export const knows = (key) => { need(); return q.player.get(keyHash(key)) !== undefined; };

const saveTx = db.transaction((list, { key, figure, value, seconds, rank }, now) => {
  const at = new Date(now).toISOString();
  const here = { ...list, week: weekOf(now) };
  const result = { figure, value, seconds, rank, at };
  let player = q.player.get(keyHash(key));
  const old = player && q.mine.get({ ...here, playerId: player.id });
  const better = { all: !old || rank < old.bestRank, week: !old || old.week !== here.week || rank < old.weekRank };
  if (!old) {
    if (q['count:all'].get(here) >= MOST_LINES) {
      const last = q.last.get(here);
      // Nobody who can be seen among the best of all time makes room.
      if (!last || q['before:all'].get({ ...here, ...last }) < SHOWN) throw new BoardError(409, 'FULL', 'This scoreboard is full. Try again next week.');
      q.dropLine.run(last.id);
      q.dropIdle.run({ id: last.playerId });
    }
    if (!player) { q.addPlayer.run({ keyHash: keyHash(key), at }); player = q.player.get(keyHash(key)); }
    q.addLine.run({ ...here, ...result, playerId: player.id });
  } else {
    if (better.all) q.setBest.run({ ...result, id: old.id });
    if (better.week) q.setWeek.run({ ...here, ...result, id: old.id });
  }
  const line = q.mine.get({ ...here, playerId: player.id });
  const spans = Object.fromEntries(['week', 'all'].map((span) => [span, { ...placeOf(span, here, line), total: q[`count:${span}`].get(here) }]));
  return { number: player.number, better, week: here.week, ...{ thisWeek: spans.week, allTime: spans.all } };
});

/** Keeps a result if it is the best of this browser, ever or this week. */
export function saveScore(list, entry, now = Date.now()) {
  need();
  assertRoom(0, { message: 'The server is short of room, so the scoreboard takes no new scores right now.' });
  return saveTx.immediate(list, entry, now);
}

/** Everything of one browser is gone, its number too. */
export const removeMine = (key) => {
  need();
  return db.transaction(() => {
    const player = q.player.get(keyHash(key));
    if (!player) return 0;
    const lines = q.linesOf.get(player.id);
    q.dropPlayer.run(player.id);
    return lines;
  }).immediate();
};

// ── For the owner (/settings, behind the vault) ─────────────────

export const removeLine = (id) => {
  need();
  return db.transaction(() => {
    const playerId = q.lineOwner.get(id);
    if (playerId === undefined) return false;
    q.dropLine.run(id);
    q.dropIdle.run({ id: playerId });
    return true;
  }).immediate();
};

// The questions to all lists at once take a while, so a thread reads them.
export async function listsOf(games, now = Date.now()) {
  need();
  const week = weekOf(now);
  const found = await ownerLook(...games.map((game) => [SQL.ownerLists, [{ game }]]));
  const lists = games.flatMap((game, i) => found[i].map(({ difficulty, level, kind, lines }) => ({ list: { game, difficulty, level, kind }, lines })));
  const more = await ownerLook(...lists.flatMap(({ list }) => [[SQL.ownerWeek, [{ ...list, week }], 'get'], [SQL.ownerListBest, [{ ...list, limit: 1, offset: 0 }], 'get']]));
  return lists.map(({ list, lines }, i) => ({ ...list, lines, thisWeek: more[2 * i].lines, best: more[2 * i + 1] }));
}

/** The newest lines of all games or of one, or one list from the top. `more`: there are others after these. */
export async function ownerLines({ game, list, limit, offset }) {
  need();
  const page = { limit: limit + 1, offset };
  const [lines] = await ownerLook(list ? [SQL.ownerListBest, [{ ...list, ...page }]] : game ? [SQL.ownerGameNew, [{ game, ...page }]] : [SQL.ownerNew, [{ ...page, now: new Date(Date.now()).toISOString() }]]);
  return { more: lines.length > limit, lines: lines.slice(0, limit) };
}
