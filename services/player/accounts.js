// Joining, logging in, and everything that asks for a password or a restore code.
// Checking a password takes a while. What was true before may be over by then, so
// the last step of each of these looks again, in one transaction with its change
// (store.js): two of them at the same moment can't both win.

import * as store from './store.js';
import * as limits from './limits.js';
import { checkPassword, hashPassword, isCode, isPassword, newCode, newToken, tokenHash } from './passwords.js';
import { foldHandle, newFigure, newHandle, newName } from './rules.js';
import { PlayerError } from './errors.js';

// One sentence for a wrong password, a wrong code and an ID that nobody has.
const wrong = (field) => new PlayerError(401, 'WRONG', field === 'code' ? 'This ID and this code don\'t belong together.' : field === 'old' ? 'That is not your password.' : 'This ID and this password don\'t belong together.', { field });

/** Everything of an account that may leave the server. */
export const shown = ({ handle, name, figure, createdAt }) => ({ id: handle, name, figure, createdAt });

/** Runs `work` after a guess was counted, and gives the guess back unless it was a wrong one. */
async function guessed(giveBack, work) {
  try { const out = await work(); giveBack(); return out; } catch (err) { if (err.code !== 'WRONG') giveBack(); throw err; }
}

export async function join({ id, name, password, figure = '' }, ip) {
  const handle = newHandle(id), called = newName(name), look = newFigure(figure);
  checkPassword(password, { handle, name: called.name });
  limits.tryJoin(ip);
  store.assertPlace(handle);
  const giveBack = limits.joins(ip);
  try {
    const { code, codeHash } = newCode(), token = newToken();
    const account = store.addAccount({ handle, ...called, figure: look, codeHash, ...await hashPassword(password) }, tokenHash(token), Date.now());
    return { account, code, token };
  } catch (err) { giveBack(); throw err; }
}

export async function login({ id, password }, ip, old) {
  // An ID that can't exist goes the same way as one that nobody has.
  const handle = foldHandle(id);
  const giveBack = limits.guessLogin(ip, handle ?? 'none');
  return guessed(giveBack, async () => {
    const found = store.byHandle(handle);
    if (!await isPassword(password, found)) throw wrong('password');
    const token = newToken();
    const account = store.logIn(found, tokenHash(token), old, Date.now());
    if (!account) throw wrong('password');
    return { account, token };
  });
}

export async function recover({ id, code, password }, ip) {
  const handle = foldHandle(id);
  checkPassword(password, { handle });
  return guessed(limits.guessCode(ip), async () => {
    const found = store.byHandle(handle);
    if (!isCode(code, found)) throw wrong('code');
    checkPassword(password, found);
    const next = newCode(), token = newToken();
    const account = store.restore(found, await hashPassword(password), next.codeHash, tokenHash(token), Date.now());
    if (!account) throw wrong('code');
    return { account, code: next.code, token };
  });
}

export async function changePassword(player, { old, password }, ip) {
  checkPassword(password, player);
  return guessed(limits.guessOwn(ip, player.id), async () => {
    if (!await isPassword(old, player)) throw wrong('old');
    const token = newToken();
    const account = store.setPassword(player, await hashPassword(password), tokenHash(token), Date.now());
    if (!account) throw wrong('old');
    return { account, token };
  });
}

export const remove = (player, { password }, ip) => guessed(limits.guessOwn(ip, player.id), async () => {
  if (!await isPassword(password, player) || !store.removeAccount(player)) throw wrong('password');
});

export function changeProfile(player, { name, figure }) {
  const called = name === undefined ? { name: player.name, bare: player.bare } : newName(name);
  return store.setProfile(player.id, { ...called, figure: figure === undefined ? player.figure : newFigure(figure) }, Date.now());
}

/** Everything we keep about a player, except the hashes: nobody can read anything in those. */
export const everything = (player) => ({
  madeAt: new Date().toISOString(),
  player: { ...shown(player), changedAt: player.updatedAt, lastDay: player.seenAt, secondsPlayed: player.seconds },
  loggedIn: store.sessionsOf(player.id),
  saves: store.savesOf(player.id),
  results: store.resultsOf(player.id),
});
