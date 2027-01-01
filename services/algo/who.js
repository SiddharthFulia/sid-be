// Who is asking: an account by its cookie, or a browser by its key, under the same names as in the machine learning
// section (services/ml/who.js). When both come together, what the browser did as a guest goes to the account.

import { whoIs } from '../player/session.js';
import { customerOf, networkOf } from '../player/limits.js';
import { guestOwner } from '../ml/who.js';
import { accountOwner } from '../ml/account.js';
import { KEY_RE, ipHash } from '../swarm/workspace.js';
import { LIMITS } from './config.js';
import { AlgoError } from './errors.js';
import { personOf, ready, write } from './store.js';

// ── How often in a minute, in memory: a restart may begin it anew. What counts for a day is in the tables. ──
const MINUTE = 60_000;
let minute = 0;
const calls = new Map();
function count(name, most, now = Date.now()) {
  const at = Math.floor(now / MINUTE);
  if (at !== minute) { calls.clear(); minute = at; }
  const n = (calls.get(name) ?? 0) + 1;
  if (n > most) throw new AlgoError(429, 'RATE_MINUTE', 'That was very much at once. Try again in a minute.', { retryAfterMs: (at + 1) * MINUTE - now });
  calls.set(name, n);
}
export const takeCall = (req) => count(`call:${ipHash(req)}`, LIMITS.callsPerMinute);
export const takeWrite = (req) => count(`write:${ipHash(req)}`, LIMITS.writesPerMinute);

/**
 * { owner, born, ip, owners }, or null when there is neither a cookie that counts nor a key. ip: a hash of the address, with IPv6
 * of the network around it. owners: every name this request stands for, in an account also the one of the browser before it logged in.
 */
export async function person(req, res) {
  const sent = req.get('x-client-key'), key = typeof sent === 'string' && KEY_RE.test(sent) ? sent : null;
  const ip = customerOf({ ip: ipHash(req), ...networkOf(req) });
  let account;
  // Without accounts right now, everybody is a guest. What is in an account waits there.
  try { account = whoIs(req, res); } catch { account = undefined; }
  if (!account) return key ? { owner: guestOwner(key), born: null, ip, owners: [guestOwner(key)] } : null;
  const owner = accountOwner(account.id), who = { owner, born: account.createdAt, ip, owners: key ? [owner, guestOwner(key)] : [owner] };
  if (key) await bringAlong({ owner: guestOwner(key) }, who);
  return who;
}
async function bringAlong(from, to) {
  await ready();
  if (personOf(from)) await write('merge', { from, to, now: Date.now() });
}
/** For services/player, when somebody logs in. Nobody waits for it: with the next question from that browser it is tried again. */
export function guestComes(req, account) {
  const key = req.get('x-client-key');
  if (typeof key !== 'string' || !KEY_RE.test(key)) return;
  bringAlong({ owner: guestOwner(key) }, { owner: accountOwner(account.id), born: account.createdAt }).catch(() => {});
}
export async function mustBe(req, res) {
  const who = await person(req, res);
  if (!who) throw new AlgoError(400, 'CLIENT_KEY', 'This browser sent no key. Reload the page to get one.');
  return who;
}
