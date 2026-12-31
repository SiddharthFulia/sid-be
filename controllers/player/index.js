// The accounts of players. What the page may ask is at the top of
// routes/player/index.js. No ID, password, code or key is ever logged here.

import logger from '../../helpers/logger.js';
import { success } from '../../helpers/res_helper.js';
import { refuse } from '../../helpers/refuse.js';
import { jsonBody } from '../../helpers/jsonBody.js';
import { NoRoom } from '../../services/diskRoom.js';
import { SMALL, fewBrackets, readsItself } from '../../services/limits/bodies.js';
import * as accounts from '../../services/player/accounts.js';
import * as store from '../../services/player/store.js';
import { anyCall, hasGrown, roomToday, visitor, writes } from '../../services/player/limits.js';
import { clearCookie, readCookie, setCookie } from '../../services/player/door.js';
import { tokenHash } from '../../services/player/passwords.js';
import { LIMITS, checkChanges, checkResults } from '../../services/player/rules.js';
import { PlayerError } from '../../services/player/errors.js';
import { BoardError } from '../../services/games/boardStore.js';
import { likesAs } from '../../services/games/fair.js';
import { likedBy, moveLikes, whoHash } from '../../services/games/likes.js';
import { keyOf } from '../games/board.js';
import { countsFor, press } from '../games/counts.js';

const { shown } = accounts;
const say = (res, status, code, message, more = {}) => refuse(res, status, code, message, { ...more, error: { code, ...(more.field ? { field: more.field } : {}) } });

/**
 * What the cookie of this browser stands for, or undefined. A cookie that stands for
 * nothing is left alone: another tab may have got a new one just now, and an answer
 * that clears the old one would clear that. Only logging out and deleting do it.
 */
function whoIs(req, res) {
  const token = readCookie(req);
  if (!token) return undefined;
  const hash = tokenHash(token), now = Date.now(), account = store.bySession(hash, now);
  if (account && store.renew(account, hash, now)) setCookie(res, token, LIMITS.sessionDays);
  return account;
}

const safely = (what) => async (req, res, next) => {
  try {
    // Without the door in front (app.js) anybody's page could ask: then nothing works.
    if (!res.locals.playerDoor) throw new Error('the door is missing');
    return await what(req, res, next);
  } catch (err) {
    if (err instanceof PlayerError || err instanceof BoardError) return say(res, err.status, err.code, err.message, err.more);
    if (err instanceof NoRoom) return say(res, err.status, err.code, err.message);
    logger.error('player', err.message);
    return say(res, 500, 'FAILED', 'That did not work. Try again in a minute.');
  }
};
const mustBe = (req, res) => { const player = whoIs(req, res); if (!player) throw new PlayerError(401, 'LOGGED_OUT', 'You are not logged in any more.'); return player; };

// ── Before anything is read ─────────────────────────────────────
// Reading a large body takes a while, so whoever asks too often or isn't logged in gets
// the answer without it. What is asked of everybody fits into 2 KB.

const TOO_MUCH = 'That is too much at once.';
const lookFirst = safely((req, res, next) => {
  res.locals.who = visitor(req, res);
  anyCall(res.locals.who);
  store.need();
  next();
});
const onlyLoggedIn = safely((req, res, next) => {
  const player = mustBe(req, res);
  if (req.method === 'PUT') writes(player.id);
  next();
});
/** The step of a route that reads its body itself: PUT /player/saves, in the table of services/limits/bodies.js. */
export function requirePlayer(req, res, next) { return onlyLoggedIn(req, res, next); }
const [readLittle, sayTooMuch] = jsonBody('2kb', TOO_MUCH);
/** For app.js, in this order. */
export const readers = [
  ['/api/player', [lookFirst]],
  ['/api/player/results', [onlyLoggedIn, ...jsonBody(SMALL, TOO_MUCH, undefined, fewBrackets)]],
  ['/api/player', [(req, res, next) => (readsItself(req) ? next() : readLittle(req, res, next)), sayTooMuch]],
];

// ── The answers ─────────────────────────────────────────────────

const answer = (what) => safely((req, res) => what(req, res, res.locals.who));
// Asked again here: while a slow body came in, the session may have ended.
const loggedIn = (what) => answer((req, res, who) => what(req, res, { player: mustBe(req, res), who }));

/**
 * What this browser liked as a guest belongs to the account from now on, and a game that
 * both like counts once. Asked for whenever somebody comes in, and again with their likes:
 * another tab may not know yet that they are logged in. Nobody is kept out if it fails.
 */
function bringLikes(req, id) {
  const key = keyOf(req);
  if (!key) return;
  try {
    const browser = whoHash({ key }), account = whoHash({ account: id });
    if (!likedBy(browser).length) return;
    moveLikes(browser, account);
    likesAs(browser, account);
  } catch (err) { logger.warn('Likes of a browser could not go to its account', err.message); }
}
const enter = (req, res, { account, token, code }, status = 200) => {
  bringLikes(req, account.id);
  setCookie(res, token, LIMITS.sessionDays);
  return success(res, { player: shown(account), ...(code ? { code } : {}) }, 'OK', status);
};

const oldOf = (req) => { const token = readCookie(req); return token && tokenHash(token); };
export const postJoin = answer(async (req, res, who) => enter(req, res, await accounts.join(req.body ?? {}, who, oldOf(req)), 201));
export const postLogin = answer(async (req, res, who) => enter(req, res, await accounts.login(req.body ?? {}, who, oldOf(req))));
export const postRecover = answer(async (req, res, who) => enter(req, res, await accounts.recover(req.body ?? {}, who, oldOf(req))));
export const postLogout = answer((req, res) => {
  const token = readCookie(req);
  if (token) store.logOut(tokenHash(token));
  clearCookie(res);
  return success(res, {});
});

export const getMe = answer((req, res) => { const player = whoIs(req, res); return success(res, { player: player ? shown(player) : null }); });
export const patchMe = loggedIn((req, res, { player }) => { writes(player.id); return success(res, { player: shown(accounts.changeProfile(player, req.body ?? {})) }); });
export const postPassword = loggedIn(async (req, res, { player, who }) => enter(req, res, await accounts.changePassword(player, req.body ?? {}, who)));
export const postCode = loggedIn(async (req, res, { player, who }) => success(res, await accounts.changeCode(player, req.body ?? {}, who)));
export const deleteMe = loggedIn(async (req, res, { player, who }) => {
  await accounts.remove(player, req.body ?? {}, who);
  clearCookie(res);
  return success(res, {});
});
export const getExport = loggedIn((_req, res, { player }) => {
  res.set({ 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': 'attachment; filename="my-progress.json"' });
  return res.send(JSON.stringify(accounts.everything(player), null, 2));
});

/** Saves what fits, into the account and into what may be added from here today. `why` is the sentence for the player when something found no room. */
const keep = (what, put, sent) => loggedIn((req, res, { player, who }) => {
  const { why, grown, ...rest } = put(player.id, sent(req.body ?? {}), roomToday(who, what));
  hasGrown(who, what, grown);
  return success(res, rest, why ?? 'OK');
});

export const getSaves = loggedIn((_req, res, { player }) => success(res, { saves: store.savesOf(player.id) }));
export const putSaves = keep('bytes', store.putSaves, ({ changes }) => checkChanges(changes));
export const getResults = loggedIn((_req, res, { player }) => success(res, { results: store.resultsOf(player.id) }));
export const putResults = keep('results', store.putResults, ({ results }) => checkResults(results));

// The likes. Whoever isn't logged in sees those of the browser, as at /games/counts.
export const getCounts = answer((req, res) => {
  const player = whoIs(req, res);
  if (player) bringLikes(req, player.id);
  const key = keyOf(req);
  return success(res, countsFor(player ? whoHash({ account: player.id }) : key && whoHash({ key })));
});
export const postLike = loggedIn((req, res, { player }) => {
  bringLikes(req, player.id);
  return success(res, press(req, whoHash({ account: player.id })));
});
