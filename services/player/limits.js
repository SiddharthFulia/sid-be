// How often somebody may try. A visitor is the address Nginx saw, and only a hash of
// it is kept, together with the other counters of the site and never with an account.
// An attempt is counted before it is looked at, so that many at the same moment can't
// slip through, and given back when it was right. While some are still being looked at,
// nobody is told that something was wrong: a whole class may be logging in.
//
// The counters are those of services/limits/perVisitor.js, in the same table. Its step of a
// route can't be used here: it gives no attempt back, and knows no ID, no account and no network.

import crypto from 'crypto';
import net from 'net';
import { take, usedNow } from '../swarm/rateLimit.js';
import { addressGroup, clientIp, ipHash } from '../swarm/workspace.js';
import { PlayerError, busy } from './errors.js';

const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const QUARTER = 15 * MINUTE;
const SALT = process.env.VAULT_JWT_SECRET || 'dev-only-salt';
const hashed = (text) => crypto.createHmac('sha256', SALT).update(text).digest('hex').slice(0, 24);
// Also for an ID that nobody has: the answer must not tell the two apart.
const idHash = (id) => hashed(`player:${id}`);
/**
 * The network around an address. With IPv6 one customer often has a whole /48, which is
 * 256 of what counts as one address here. With IPv4 the 256 addresses of a /24 belong to
 * many people, so `shared` says that much more is normal there.
 */
export function networkOf(req) {
  const own = addressGroup(clientIp(req)), shared = net.isIPv4(own);
  const wide = shared ? own.replace(/\d+$/, '0/24') : own.includes(':') ? `${own.split(':', 3).join(':')}::/48` : own;
  return { network: hashed(`network:${wide}`), shared };
}
/** One hash for whoever is likely one customer: the address, with IPv6 the network. */
export const customerOf = ({ ip, network, shared }) => (shared ? ip : network);

/** Who is asking, as far as the limits need it, and whether they are still there to hear the answer. */
export const visitor = (req, res) => ({
  ip: ipHash(req), ...networkOf(req),
  isGone: () => req.socket.destroyed,
  onGone: (what) => { res.once('close', what); },
});

const waitWords = (ms) => { const n = Math.ceil(ms / MINUTE); return n < 2 ? 'in a minute' : n < 90 ? `in ${n} minutes` : `in ${Math.ceil(n / 60)} hours`; };
const tooOften = (say, retryAfterMs) => new PlayerError(429, 'RATE_LIMIT', `${say} Try again ${waitWords(retryAfterMs)}.`, { retryAfterMs });
const open = new Map();     // attempts that are being looked at, by rule
/** Counts, or says when to come back. Rules marked with `back` have to be ended: end(true) gives the attempt back. */
function count(rules, now = Date.now()) {
  const named = rules.map(([name, limit, ms, say, back]) => ({ name: `player:${name}`, limit, ms, say, back }));
  const { ok, retryAfterMs, rule } = take(named, now);
  if (!ok) throw open.has(rule.name) ? busy() : tooOften(rule.say, retryAfterMs);
  const mine = named.filter((r) => r.back);
  for (const { name } of mine) open.set(name, (open.get(name) ?? 0) + 1);
  return (right) => {
    for (const { name } of mine) if (open.get(name) > 1) open.set(name, open.get(name) - 1); else open.delete(name);
    if (right) take(mine.map((r) => ({ ...r, cost: -1 })), now);
  };
}

const WRONG = 'That was wrong many times.';
/** Each password that is computed, right or wrong. What it gives back is for one that was counted and then not computed. */
export function oneHash({ ip, network, shared }, now = Date.now()) {
  const rules = [
    [`hash:ip:${ip}`, 60, QUARTER, 'There were many logins from here.'],
    [`hash:net:${network}`, shared ? 1000 : 200, QUARTER, 'There were many logins from here.'],
  ];
  count(rules, now);
  return () => { take(rules.map(([name, limit, ms]) => ({ name: `player:${name}`, limit, ms, cost: -1 })), now); };
}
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
export function joins({ ip, network, shared }, now = Date.now()) {
  const HERE = ['Many accounts were made from here in the last hour.', 'Many accounts were made from here today.'], CROWD = 'Many people are joining right now.';
  // A few with many addresses must not close the door for everybody. After 300 in an hour
  // it stays open for those who haven't made an account today, a little slower.
  const crowded = usedNow('player:join:all', HOUR, now) >= 300;
  if (crowded && usedNow(shared ? `player:join:ip:${ip}` : `player:join:net:${network}`, DAY, now) > 0) throw tooOften(CROWD, HOUR - (now % HOUR));
  return count([
    [`join:ip:${ip}`, 20, HOUR, HERE[0], true], [`join:ip:${ip}`, 60, DAY, HERE[1], true],
    [`join:net:${network}`, shared ? 200 : 40, HOUR, HERE[0], true], [`join:net:${network}`, shared ? 600 : 120, DAY, HERE[1], true],
    crowded ? ['join:late', 10, MINUTE, CROWD, true] : ['join:all', 300, HOUR, CROWD, true],
  ], now);
}

// What may be added in a day, so that nobody fills the room of all: bytes of progress and
// lines of results. A full save of somebody who has played everything is about 240 KB.
const MB = 1024 ** 2;
const GROWTH = { bytes: { address: 8 * MB, own: 16 * MB, shared: 64 * MB }, results: { address: 10_000, own: 20_000, shared: 40_000 } };
const growing = ({ ip, network, shared }, what) => [[`more:${what}:ip:${ip}`, GROWTH[what].address], [`more:${what}:net:${network}`, GROWTH[what][shared ? 'shared' : 'own']]];
/** How much of it may still be added today from where somebody is. */
export const roomToday = (who, what, now = Date.now()) => Math.max(0, Math.min(...growing(who, what).map(([name, most]) => most - usedNow(`player:${name}`, DAY, now))));
/** Counts what was added. Less than nothing gives room back: what was deleted takes none any more. */
export const hasGrown = (who, what, by, now = Date.now()) => { if (by) take(growing(who, what).map(([name]) => ({ name: `player:${name}`, limit: Infinity, ms: DAY, cost: by })), now); };

export const anyCall = ({ ip }) => count([[`call:ip:${ip}`, 300, MINUTE, 'That was asked very often from here.']]);
export const writes = (playerId) => count([[`write:${playerId}`, 60, MINUTE, 'That was saved very often.']]);
