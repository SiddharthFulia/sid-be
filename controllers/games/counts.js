// Likes, plays and time of the games. What may be asked is at the top of
// routes/games/index.js; how it is counted, services/games/likes.js.

import logger from '../../helpers/logger.js';
import { success } from '../../helpers/res_helper.js';
import { refuse } from '../../helpers/refuse.js';
import { jsonBody } from '../../helpers/jsonBody.js';
import { NoRoom } from '../../services/diskRoom.js';
import { take } from '../../services/swarm/rateLimit.js';
import { ipHash } from '../../services/swarm/workspace.js';
import { BoardError } from '../../services/games/boardStore.js';
import { hasLiked, keepRound, knowsRound, mayLike, takeSeconds } from '../../services/games/fair.js';
import { addPlay, counts, doesLike, likedBy, setLike, whoHash } from '../../services/games/likes.js';
import { ON_THE_PAGE, PLAYABLE } from '../../services/games/playable.js';
import { customerOf, networkOf } from '../../services/player/limits.js';
import { keyOf, waitWords } from './board.js';

const MINUTE = 60_000, HOUR = 60 * MINUTE;
const SHORTEST = 10, LONGEST = 4 * 3600;   // seconds of a play, and of one report
const ROUND = /^[A-Za-z0-9_-]{16,40}$/;

const tooLarge = 'That is too much for a game.';
export const readLike = jsonBody('1kb', tooLarge);
// A page that is being closed can only send plain text to another address (sendBeacon).
export const readPlayed = jsonBody('1kb', tooLarge, ['application/json', 'text/plain']);

/**
 * Who presses the heart: here a browser, by the hash of its random key. Whoever is logged
 * in does it at /player/like, as whoHash({ account }): no cookie comes to /games. Both
 * share press() and countsFor(), and with them the limits of an address.
 */
export function whoOf(req) {
  const key = keyOf(req);
  return key && whoHash({ key });
}

function hold(name, from, limit, ms, say) {
  const { ok, retryAfterMs } = take([{ name: `games:${name}:ip:${from}`, limit, ms }]);
  if (!ok) throw new BoardError(429, 'RATE_LIMIT', `${say} Try again ${waitWords(retryAfterMs)}.`, { retryAfterMs });
}

const answer = (what) => (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    return success(res, what(req));
  } catch (err) {
    if (err instanceof BoardError) return refuse(res, err.status, err.code, err.message, err.more);
    if (err instanceof NoRoom) return refuse(res, err.status, err.code, err.message);
    logger.error('likes and plays', err.message);
    return refuse(res, 500, 'FAILED', 'That did not work. Try again in a minute.');
  }
};
const gameOf = (body, known) => {
  const game = body?.game;
  if (typeof game !== 'string' || !known.has(game)) throw new BoardError(400, 'GAME', 'There is no such game.');
  return game;
};

export const countsFor = (who) => ({ games: counts(), mine: who ? likedBy(who) : [] });
export const getCounts = answer((req) => countsFor(whoOf(req)));

/** The heart of `who` on a game, or taken back. */
export function press(req, who) {
  const game = gameOf(req.body, PLAYABLE), { on } = req.body, from = customerOf({ ip: ipHash(req), ...networkOf(req) });
  if (typeof on !== 'boolean') throw new BoardError(400, 'ON', 'Like it or not?');
  if (!who) throw new BoardError(400, 'CLIENT_KEY', 'This browser sent no key. Reload the page to get one.');
  hold('like', from, 60, 10 * MINUTE, 'That were many likes in a short time.');
  if (!on || doesLike(game, who)) return setLike(game, who, on);
  mayLike(from, game, who);
  const said = setLike(game, who, true);
  hasLiked(from, game, who);
  return said;
}
export const postLike = answer((req) => press(req, whoOf(req)));

export const postPlayed = answer((req) => {
  const game = gameOf(req.body, ON_THE_PAGE), { seconds, round } = req.body, from = ipHash(req);
  if (!Number.isSafeInteger(seconds) || seconds < 1 || seconds > LONGEST) throw new BoardError(400, 'SECONDS', 'That is no time a game can take.');
  if (typeof round !== 'string' || !ROUND.test(round)) throw new BoardError(400, 'ROUND', 'That is no round of a game.');
  const isNew = !knowsRound(game, round);
  if (isNew && seconds < SHORTEST) throw new BoardError(400, 'TOO_SHORT', 'That was too short to count.');
  hold('played', from, 120, HOUR, 'Many games were played from here in the last hour.');
  const counted = takeSeconds(from, seconds);
  if (counted < 1) throw new BoardError(429, 'RATE_LIMIT', 'Many games were played from here in the last hour.');
  addPlay(game, counted, isNew);
  keepRound(game, round);
  return { plays: isNew ? 1 : 0, seconds: counted };
});
