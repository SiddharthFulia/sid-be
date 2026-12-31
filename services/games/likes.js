// How much the games are liked and played, for the page and for the owner. The tables
// are in countTables.js. A like and its counters change in one transaction, and only when
// its line really came or went. So nothing gets lost when two people press at the same
// moment, whatever process they reach.
//
// Nothing about a person is kept with plays and time. With a like there is only a hash:
// of the random key of a browser, or of the number of an account.
//
// If the tables can't be made, the server runs on: every function here then throws
// BoardError 503.

import crypto from 'crypto';
import { db } from '../aiVideo/db.js';
import logger from '../../helpers/logger.js';
import { assertRoom } from '../diskRoom.js';
import { overwriting } from '../overwriting.js';
import { BoardError } from './boardStore.js';
import { countTables, dayOf } from './countTables.js';
import { PLAYABLE } from './playable.js';

const MOST_LIKES = Number(process.env.GAMES_MOST_LIKES) || 2_000_000;   // of all games together
const DAY = 86_400_000;

let q = null;
try {
  q = countTables(db);
  mend();
} catch (err) {
  q = null;
  logger.error('The tables for likes and plays could not be made, both stay off', err.message);
}

/** At the start every counter is held against its lines. They can only differ when somebody changed the tables by hand. */
function mend() {
  const lines = new Map(db.prepare('SELECT game, COUNT(*) AS likes FROM game_likes GROUP BY game').all().map((l) => [l.game, l.likes]));
  const wrong = [...new Set([...lines.keys(), ...PLAYABLE])].filter((game) => (lines.get(game) ?? 0) !== (q.likes.get(game) ?? 0));
  if (!wrong.length) return;
  const right = db.prepare(`INSERT INTO game_counts (game, likes, updatedAt) VALUES (@game, (SELECT COUNT(*) FROM game_likes WHERE game = @game), @at)
    ON CONFLICT(game) DO UPDATE SET likes = excluded.likes, updatedAt = @at`);
  db.transaction(() => { for (const game of wrong) right.run({ game, at: new Date().toISOString() }); }).immediate();
  logger.warn(`Likes: the counter of ${wrong.join(', ')} did not fit its lines and was put right`);
}

const need = () => { if (!q) throw new BoardError(503, 'NOT_AVAILABLE', 'Likes are not available right now.'); };
const NOTHING = { likes: 0, plays: 0, seconds: 0 };

// ── Likes ───────────────────────────────────────────────────────

/** Who likes: a browser by its key, or an account wherever it is logged in. */
export const whoHash = ({ account, key }) => crypto.createHash('sha256').update(account ? `likes:account:${account}` : `likes:browser:${key}`).digest();

const takeBack = (line, at) => { q.unlike.run({ game: line.game, at }); q.unlikeDay.run(line); };

const likeTx = db.transaction((game, who, on, now) => {
  const at = new Date(now).toISOString(), day = dayOf(now);
  if (on) {
    if (q.addLike.run({ game, who, day }).changes) {
      const one = { ...NOTHING, game, likes: 1, at, day };
      q.count.run(one); q.countDay.run(one);
    }
  } else for (const line of q.dropLike.all({ game, who })) takeBack(line, at);
  return { likes: q.likes.get(game) ?? 0, mine: on };
});

export const doesLike = (game, who) => { need(); return q.has.get({ game, who }) === 1; };
export const likedBy = (who) => { need(); return q.mine.all(who); };

/** One person, one like for each game. Said twice it is still one, taken back twice it is gone once. */
export function setLike(game, who, on, now = Date.now()) {
  need();
  if (on) {
    assertRoom(0, { message: 'The server is short of room and can not keep new likes right now.' });
    if (q.counts.all().reduce((n, c) => n + c.likes, 0) >= MOST_LIKES) throw new BoardError(409, 'FULL', 'No more likes can be kept right now.');
  }
  return overwriting(() => likeTx.immediate(game, who, on, now));
}

/**
 * When somebody logs in: the likes of this browser belong to the account from now on.
 * A game that both liked counts once. Gives back what the account likes then.
 *   moveLikes(whoHash({ key }), whoHash({ account }))
 */
export function moveLikes(from, to) {
  need();
  return overwriting(() => db.transaction(() => {
    if (!from.equals(to)) {
      q.moveLikes.run({ from, to });
      const at = new Date().toISOString();
      for (const line of q.dropAll.all(from)) takeBack(line, at); // what is left was liked in both places
    }
    return q.mine.all(to);
  }).immediate());
}

/** Every like of one person is gone, and the counters go down with them. Gives back how many it were. */
export function forgetLikes(who) {
  need();
  return overwriting(() => db.transaction(() => {
    const at = new Date().toISOString(), lines = q.dropAll.all(who);
    for (const line of lines) takeBack(line, at);
    return lines.length;
  }).immediate());
}

/**
 * An account is deleted, and its likes with it. For removeAccount() and removeByOwner():
 * called inside the transaction that deletes the account, either all is gone or nothing.
 * While the tables are missing there is nothing to forget, and the account can still go.
 */
export const forgetPlayer = (id) => (q ? forgetLikes(whoHash({ account: id })) : 0);

// ── Plays and time ──────────────────────────────────────────────

const playTx = db.transaction((line) => { q.count.run(line); q.countDay.run(line); });

/** `isNew`: a play that was not counted yet. Else only its time is added. */
export function addPlay(game, seconds, isNew, now = Date.now()) {
  need();
  assertRoom(0);
  playTx.immediate({ ...NOTHING, game, seconds, plays: isNew ? 1 : 0, at: new Date(now).toISOString(), day: dayOf(now) });
}

/** { [game]: { likes, plays, seconds } }, only games that have something to say. */
export function counts() {
  need();
  return Object.fromEntries(q.counts.all().filter((c) => PLAYABLE.has(c.game) && (c.likes || c.plays)).map(({ game, ...c }) => [game, c]));
}

// ── For the owner (/settings, behind the vault) ─────────────────

const WINDOW = { likesWindow: 0, playsWindow: 0, secondsWindow: 0 };
const lastDays = (days, now) => new Map(Array.from({ length: days }, (_, i) => dayOf(now - (days - 1 - i) * DAY)).map((day) => [day, { day, plays: 0, seconds: 0, likes: 0 }]));
const add = (to, { plays, seconds, likes }) => { to.plays += plays; to.seconds += seconds; to.likes += likes; };

/** Every game in all and in the last `days`, today included, and what each of these days brought. */
export function ownerCounts(days, now = Date.now()) {
  need();
  return db.transaction(() => {
    const byDay = lastDays(days, now), games = new Map([...PLAYABLE].map((game) => [game, { game, ...NOTHING, ...WINDOW }]));
    for (const c of q.counts.all()) if (games.has(c.game)) Object.assign(games.get(c.game), c);
    for (const line of q.days.all(byDay.keys().next().value)) {
      const game = games.get(line.game), day = byDay.get(line.day);
      if (!game || !day) continue;
      add(day, line);
      game.likesWindow += line.likes; game.playsWindow += line.plays; game.secondsWindow += line.seconds;
    }
    const totals = { ...NOTHING, ...WINDOW };
    for (const game of games.values()) for (const name of Object.keys(totals)) totals[name] += game[name];
    return { games: [...games.values()], totals, days: [...byDay.values()] };
  })();
}

export function ownerDays(game, days, now = Date.now()) {
  need();
  const byDay = lastDays(days, now);
  for (const line of q.daysOf.all({ from: byDay.keys().next().value, game })) if (byDay.has(line.day)) add(byDay.get(line.day), line);
  return { game, days: [...byDay.values()] };
}
