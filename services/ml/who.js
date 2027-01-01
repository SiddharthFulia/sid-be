// Who is asking: an account by its cookie, or a browser by its key. The same login as everywhere on the site
// (services/player), and only a hash of the key is kept.

import crypto from 'crypto';
import logger from '../../helpers/logger.js';
import { whoIs } from '../player/session.js';
import { KEY_RE, ipHash } from '../swarm/workspace.js';
import { accountOwner, bringWork } from './account.js';
import { MlError } from './errors.js';

export const guestOwner = (key) => `k:${crypto.createHash('sha256').update(`ml:${key}`).digest('hex').slice(0, 40)}`;
const keyOf = (req) => { const key = req.get('x-client-key'); return typeof key === 'string' && KEY_RE.test(key) ? key : null; };

/** { owner, ip, signedIn, left }, or null when there is neither a cookie that counts nor a key. left: work of this browser that the account has no room for. */
export function person(req, res) {
  const ip = ipHash(req), key = keyOf(req);
  let account;
  // Without accounts right now, everybody is a guest. What is in an account waits there.
  try { account = whoIs(req, res); } catch { account = undefined; }
  if (!account) return key ? { owner: guestOwner(key), ip, signedIn: false, left: null } : null;
  const owner = accountOwner(account.id);
  let left = null;
  try { if (key) left = bringWork(guestOwner(key), owner); } catch (err) { logger.warn('Machine learning: the work of a browser could not go to its account', err.code ?? err.message); }
  return { owner, ip, signedIn: true, left };
}
export function mustBe(req, res) {
  const who = person(req, res);
  if (!who) throw new MlError(400, 'CLIENT_KEY', 'This browser sent no key. Reload the page to get one.');
  return who;
}
