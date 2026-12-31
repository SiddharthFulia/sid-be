// How often somebody may try. A visitor is the address Nginx saw, and only a hash of
// it is kept, together with the other counters of the site and never with an account.
// An attempt is counted before it is looked at, so that many at the same moment can't
// slip through, and given back when it was right. While some are still being looked at,
// nobody is told that something was wrong: a whole class may be logging in.

import crypto from 'crypto';
import { take } from '../swarm/rateLimit.js';
import { ipHash } from '../swarm/workspace.js';
import { PlayerError, busy } from './errors.js';

const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const QUARTER = 15 * MINUTE;
const SALT = process.env.VAULT_JWT_SECRET || 'dev-only-salt';
// Also for an ID that nobody has: the answer must not tell the two apart.
const idHash = (id) => crypto.createHmac('sha256', SALT).update(`player:${id}`).digest('hex').slice(0, 24);

/** Who is asking, as far as the limits need it, and whether they are still there to hear the answer. */
export const visitor = (req, res) => ({
  ip: ipHash(req),
  isGone: () => req.socket.destroyed,
  onGone: (what) => { res.once('close', what); },
});

const waitWords = (ms) => { const n = Math.ceil(ms / MINUTE); return n < 2 ? 'in a minute' : n < 90 ? `in ${n} minutes` : `in ${Math.ceil(n / 60)} hours`; };
const open = new Map();     // attempts that are being looked at, by rule
/** Counts, or says when to come back. Rules marked with `back` have to be ended: end(true) gives the attempt back. */
function count(rules, now = Date.now()) {
  const named = rules.map(([name, limit, ms, say, back]) => ({ name: `player:${name}`, limit, ms, say, back }));
  const { ok, retryAfterMs, rule } = take(named, now);
  if (!ok) throw open.has(rule.name) ? busy() : new PlayerError(429, 'RATE_LIMIT', `${rule.say} Try again ${waitWords(retryAfterMs)}.`, { retryAfterMs });
  const mine = named.filter((r) => r.back);
  for (const { name } of mine) open.set(name, (open.get(name) ?? 0) + 1);
  return (right) => {
    for (const { name } of mine) if (open.get(name) > 1) open.set(name, open.get(name) - 1); else open.delete(name);
    if (right) take(mine.map((r) => ({ ...r, cost: -1 })), now);
  };
}

const WRONG = 'That was wrong many times.';
/** Each password that is computed, right or wrong. */
export const oneHash = ({ ip }) => count([[`hash:ip:${ip}`, 60, QUARTER, 'There were many logins from here.']]);
// Each kind has a count of its own: whoever gets one wrong all the time must not keep
// others at the same address from the rest.
/** A password for an ID, from somebody who is not logged in. No handle: an ID that can't exist. All of those would share one count, and close it for each other. */
export const guessLogin = ({ ip }, handle) => count([
  [`wrong:ip:${ip}`, 10, QUARTER, WRONG, true],
  ...(handle ? [[`wrong:id:${idHash(handle)}`, 20, QUARTER, `${WRONG} A restore code still works.`, true]] : []),
]);
/** A restore code that was wrong. Nobody can guess one, so a right one is never refused: it may be the only way back that is left. */
export const wrongCode = ({ ip }) => count([[`code:ip:${ip}`, 10, QUARTER, WRONG]]);
/** The own password again, from somebody who is logged in. */
export const guessOwn = (playerId) => count([[`wrong:own:${playerId}`, 10, QUARTER, WRONG, true]]);

/** A try to join, then the account itself, which is given back when none was made. A school or the phones of one provider share an address. */
export const tryJoin = ({ ip }) => count([[`try:ip:${ip}`, 120, HOUR, 'That was asked very often from here.']]);
export const joins = ({ ip }) => count([
  [`join:ip:${ip}`, 20, HOUR, 'Many accounts were made from here in the last hour.', true],
  [`join:ip:${ip}`, 60, DAY, 'Many accounts were made from here today.', true],
  ['join:all', 300, HOUR, 'Many people are joining right now.', true],
]);

export const anyCall = ({ ip }) => count([[`call:ip:${ip}`, 300, MINUTE, 'That was asked very often from here.']]);
export const writes = (playerId) => count([[`write:${playerId}`, 60, MINUTE, 'That was saved very often.']]);
