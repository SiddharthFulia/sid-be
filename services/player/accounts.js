// Joining, logging in, and everything that asks for a password or a restore code.
// Checking a password takes a while. What was true before may be over by then, so
// the last step of each of these looks again, in one transaction with its change
// (store.js): two of them at the same moment can't both win.
//
// `who` is a visitor (limits.js), `old` the session this browser had until now.

import * as store from './store.js';
import * as limits from './limits.js';
import { checkPassword, hashPassword, isCode, isPassword, newCode, newToken, tokenHash } from './passwords.js';
import { foldHandle, newFigure, newHandle, newName } from './rules.js';
import { PlayerError } from './errors.js';
import { likedBy, whoHash } from '../games/likes.js';
import { exportOf } from '../ml/account.js';
import { exportOf as marksAndRuns, whenRead } from '../algo/account.js';

// One sentence for a wrong password, a wrong code and an ID that nobody has.
const wrong = (field) => new PlayerError(401, 'WRONG', field === 'code' ? 'This ID and this code don\'t belong together.' : field === 'old' ? 'That is not your password.' : 'This ID and this password don\'t belong together.', { field });

/** Everything of an account that may leave the server. */
export const shown = ({ handle, name, figure, createdAt }) => ({ id: handle, name, figure, createdAt });

/** Runs `work` after a guess was counted, and gives the guess back unless it was a wrong one. */
async function guessed(end, work) {
  let wasWrong = false;
  try { return await work(); } catch (err) { wasWrong = err.code === 'WRONG'; throw err; } finally { end(!wasWrong); }
}

export async function join({ id, name, password, figure = '' }, who, old) {
  const handle = newHandle(id), called = newName(name), look = newFigure(figure);
  checkPassword(password, { handle, name: called.name });
  limits.tryJoin(who);
  if (store.isFull()) { await whenRead(); store.makePlace(); }
  store.assertPlace(handle);
  const end = limits.joins(who);
  let made = false;
  try {
    const { code, codeHash } = newCode(), token = newToken();
    const account = store.addAccount({ handle, ...called, figure: look }, { codeHash, ...await hashPassword(password, who) }, tokenHash(token), old, Date.now());
    made = true;
    return { account, code, token };
  } finally { end(!made); }
}

export async function login({ id, password }, who, old) {
  // An ID that can't exist goes the same way as one that nobody has.
  const handle = foldHandle(id);
  return guessed(limits.guessLogin(who, handle), async () => {
    const secrets = store.secretsOf(store.byHandle(handle));
    if (!await isPassword(password, secrets, who)) throw wrong('password');
    const token = newToken();
    const account = store.logIn(secrets, tokenHash(token), old, Date.now());
    if (!account) throw wrong('password');
    return { account, token };
  });
}

export async function recover({ id, code, password }, who, old) {
  const handle = foldHandle(id);
  checkPassword(password, { handle });
  const found = store.byHandle(handle), secrets = store.secretsOf(found);
  if (!isCode(code, secrets)) { limits.wrongCode(who); throw wrong('code'); }
  checkPassword(password, found);
  const next = newCode(), token = newToken();
  const account = store.restore(secrets, await hashPassword(password, who), next.codeHash, tokenHash(token), old, Date.now());
  if (!account) throw wrong('code');
  return { account, code: next.code, token };
}

export async function changePassword(player, { old, password }, who) {
  checkPassword(password, player);
  return guessed(limits.guessOwn(player.id), async () => {
    const secrets = store.secretsOf(player);
    if (!await isPassword(old, secrets, who)) throw wrong('old');
    const token = newToken();
    const account = store.setPassword(secrets, await hashPassword(password, who), tokenHash(token), Date.now());
    if (!account) throw wrong('old');
    return { account, token };
  });
}

/** A new restore code, for somebody who has lost the old one but not the password. */
export const changeCode = (player, { password }, who) => guessed(limits.guessOwn(player.id), async () => {
  const secrets = store.secretsOf(player);
  if (!await isPassword(password, secrets, who)) throw wrong('password');
  const { code, codeHash } = newCode();
  if (!store.setCode(secrets, codeHash)) throw new PlayerError(409, 'CHANGED', 'This account was changed in another window just now. Try again.');
  return { code };
});

export const remove = (player, { password }, who) => guessed(limits.guessOwn(player.id), async () => {
  const secrets = store.secretsOf(player);
  if (!await isPassword(password, secrets, who) || !store.removeAccount(secrets)) throw wrong('password');
});

export function changeProfile(player, { name, figure }) {
  const called = name === undefined ? { name: player.name, bare: player.bare } : newName(name);
  return store.setProfile(player.id, { ...called, figure: figure === undefined ? player.figure : newFigure(figure) }, Date.now());
}

/** The games an account likes, or null while nobody can say. */
const likesOf = (id) => { try { return likedBy(whoHash({ account: id })); } catch { return null; } };

/** Everything we keep about a player, except the hashes: nobody can read anything in those. */
export async function everything(player) {
  await whenRead();
  return {
    madeAt: new Date().toISOString(),
    player: { ...shown(player), changedAt: player.updatedAt, lastDay: player.seenAt, secondsPlayed: player.seconds },
    loggedIn: store.sessionsOf(player.id),
    saves: store.datedSavesOf(player.id),
    results: store.resultsOf(player.id),
    likes: likesOf(player.id),
    machineLearning: exportOf(player.id),
    algorithms: marksAndRuns(player),
  };
}
