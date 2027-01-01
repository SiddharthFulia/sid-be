// Who is asking: an account by its cookie, or a browser by its key. The same login as everywhere on the site
// (services/player), and only a hash of the key is kept.

import crypto from 'crypto';
import logger from '../../helpers/logger.js';
import { readCookie } from '../player/door.js';
import { tokenHash } from '../player/passwords.js';
import { whoIs } from '../player/session.js';
import { bySession } from '../player/store.js';
import { KEY_RE, ipHash } from '../swarm/workspace.js';
import { accountOwner, bringWork, keyLeft } from './account.js';
import { MlError } from './errors.js';

export const guestOwner = (key) => `k:${crypto.createHash('sha256').update(`ml:${key}`).digest('hex').slice(0, 40)}`;
const keyOf = (req) => { const key = req.get('x-client-key'); return typeof key === 'string' && KEY_RE.test(key) ? key : null; };

/** What this browser made as a guest belongs to the account from now on. Gives what the account has no room for, or null. Nobody is kept out when it fails. */
export function bringAlong(req, id) {
  const key = keyOf(req);
  if (!key) return null;
  keyLeft(guestOwner(key));
  try { return bringWork(guestOwner(key), accountOwner(id)); } catch (err) { logger.warn('Machine learning: the work of a browser could not go to its account', err.code ?? err.message); return null; }
}
/** For a stream that stays open: is the login it began with still good? */
export function loginOf(req) {
  const token = readCookie(req), hash = token && tokenHash(token);
  return () => { try { return !!hash && !!bySession(hash, Date.now()); } catch { return true; } };      // without accounts just now nobody is sent away
}
/** Where somebody asks from, also without key and cookie. */
export const addressOf = ipHash;
/** { owner, ip, signedIn, left }, or null when there is neither a cookie that counts nor a key. left: work of this browser that the account has no room for. */
export function person(req, res) {
  const ip = ipHash(req), key = keyOf(req);
  let account;
  // Without accounts right now, everybody is a guest. What is in an account waits there.
  try { account = whoIs(req, res); } catch { account = undefined; }
  if (!account) return key ? { owner: guestOwner(key), ip, signedIn: false, left: null } : null;
  return { owner: accountOwner(account.id), ip, signedIn: true, left: bringAlong(req, account.id) };
}
export function mustBe(req, res) {
  const who = person(req, res);
  if (!who) throw new MlError(400, 'CLIENT_KEY', 'This browser sent no key. Reload the page to get one.');
  return who;
}
