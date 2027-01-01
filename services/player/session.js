// Who is logged in at the browser that asks. For /api/player and for every other part of the
// server that stands behind the same door (door.js).

import { readCookie, setCookie } from './door.js';
import { tokenHash } from './passwords.js';
import { LIMITS } from './rules.js';
import * as store from './store.js';

/**
 * What the cookie of this browser stands for, or undefined. A cookie that stands for
 * nothing is left alone: another tab may have got a new one just now, and an answer
 * that clears the old one would clear that. Only logging out and deleting do it.
 */
export function whoIs(req, res) {
  const token = readCookie(req);
  if (!token) return undefined;
  const hash = tokenHash(token), now = Date.now(), account = store.bySession(hash, now);
  if (account && store.renew(account, hash, now)) setCookie(res, token, LIMITS.sessionDays);
  return account;
}
