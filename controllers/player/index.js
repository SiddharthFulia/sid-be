// The accounts of players. What the page may ask is at the top of
// routes/player/index.js. No ID, password, code or key is ever logged here.

import logger from '../../helpers/logger.js';
import { success } from '../../helpers/res_helper.js';
import { refuse } from '../../helpers/refuse.js';
import { jsonBody } from '../../helpers/jsonBody.js';
import { NoRoom } from '../../services/diskRoom.js';
import { ipHash } from '../../services/swarm/workspace.js';
import * as accounts from '../../services/player/accounts.js';
import * as store from '../../services/player/store.js';
import { anyCall, writes } from '../../services/player/limits.js';
import { clearCookie, readCookie, setCookie } from '../../services/player/door.js';
import { tokenHash } from '../../services/player/passwords.js';
import { LIMITS, checkChanges, checkResults } from '../../services/player/rules.js';
import { PlayerError } from '../../services/player/errors.js';

const TOO_MUCH = 'That is too much at once.';
export const readBody = jsonBody('4kb', TOO_MUCH);
// All saves of an account at once: a text inside JSON is longer than the text.
export const readSaves = jsonBody('1500kb', TOO_MUCH);
export const readResults = jsonBody('200kb', TOO_MUCH);

const { shown } = accounts;
const say = (res, status, code, message, more = {}) => refuse(res, status, code, message, { ...more, error: { code, ...(more.field ? { field: more.field } : {}) } });

/** What the cookie of this browser stands for, or undefined. */
function whoIs(req, res) {
  const token = readCookie(req);
  if (!token) return undefined;
  const hash = tokenHash(token), now = Date.now(), account = store.bySession(hash, now);
  if (!account) clearCookie(res);
  else if (store.renew(account, hash, now)) setCookie(res, token, LIMITS.sessionDays);
  return account;
}

const answer = (what) => async (req, res) => {
  try {
    // Without the door in front (app.js) anybody's page could ask: then nothing works.
    if (!res.locals.playerDoor) throw new Error('the door is missing');
    store.need();
    const ip = ipHash(req);
    anyCall(ip);
    return await what(req, res, ip);
  } catch (err) {
    if (err instanceof PlayerError) return say(res, err.status, err.code, err.message, err.more);
    if (err instanceof NoRoom) return say(res, err.status, err.code, err.message);
    logger.error('player', err.message);
    return say(res, 500, 'FAILED', 'That did not work. Try again in a minute.');
  }
};
const loggedIn = (what) => answer((req, res, ip) => {
  const player = whoIs(req, res);
  if (!player) throw new PlayerError(401, 'LOGGED_OUT', 'You are not logged in any more.');
  return what(req, res, { player, ip });
});
const enter = (res, { account, token, code }, status = 200) => {
  setCookie(res, token, LIMITS.sessionDays);
  return success(res, { player: shown(account), ...(code ? { code } : {}) }, 'OK', status);
};

export const postJoin = answer(async (req, res, ip) => enter(res, await accounts.join(req.body ?? {}, ip), 201));
export const postLogin = answer(async (req, res, ip) => {
  const old = readCookie(req);
  return enter(res, await accounts.login(req.body ?? {}, ip, old && tokenHash(old)));
});
export const postRecover = answer(async (req, res, ip) => enter(res, await accounts.recover(req.body ?? {}, ip)));
export const postLogout = answer((req, res) => {
  const token = readCookie(req);
  if (token) store.logOut(tokenHash(token));
  clearCookie(res);
  return success(res, {});
});

export const getMe = answer((req, res) => { const player = whoIs(req, res); return success(res, { player: player ? shown(player) : null }); });
export const patchMe = loggedIn((req, res, { player }) => { writes(player.id); return success(res, { player: shown(accounts.changeProfile(player, req.body ?? {})) }); });
export const postPassword = loggedIn(async (req, res, { player, ip }) => enter(res, await accounts.changePassword(player, req.body ?? {}, ip)));
export const postCode = loggedIn(async (req, res, { player, ip }) => success(res, await accounts.changeCode(player, req.body ?? {}, ip)));
export const deleteMe = loggedIn(async (req, res, { player, ip }) => {
  await accounts.remove(player, req.body ?? {}, ip);
  clearCookie(res);
  return success(res, {});
});
export const getExport = loggedIn((_req, res, { player }) => {
  res.set({ 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': 'attachment; filename="my-progress.json"' });
  return res.send(JSON.stringify(accounts.everything(player), null, 2));
});

// What fits is saved. `why` is the sentence for the player when something found no room.
const partly = (res, { why, ...rest }) => success(res, rest, why ?? 'OK');

export const getSaves = loggedIn((_req, res, { player }) => success(res, { saves: store.savesOf(player.id) }));
export const putSaves = loggedIn((req, res, { player }) => { writes(player.id); return partly(res, store.putSaves(player.id, checkChanges(req.body?.changes))); });
export const getResults = loggedIn((_req, res, { player }) => success(res, { results: store.resultsOf(player.id) }));
export const putResults = loggedIn((req, res, { player }) => { writes(player.id); return partly(res, store.putResults(player.id, checkResults(req.body?.results))); });
