// So that nobody pushes a number up alone. A new key is a new person to the server, and
// a page can say that it was played for any time, so the address counts here too.
// `from` is its hash (ipHash). It stays in memory: in no table, and gone with a restart.

import { BoardError } from './boardStore.js';

const HOUR = 3_600_000, DAY = 24 * HOUR;
export const MOST = { newLikes: 10, seconds: 6 * 3600, rounds: 50_000, addresses: 100_000 };

const trim = (map, most) => { while (map.size > most) map.delete(map.keys().next().value); }; // the oldest

// ── New likes of one game from one address, in a day (UTC). With IPv6 the address is the network around it ──
let day = 0;
const likers = new Map();   // 'address|game' -> Set of who liked it. Who takes a like back and gives it again is no new person.

export function mayLike(from, game, who, now = Date.now()) {
  const today = Math.floor(now / DAY);
  if (today !== day) { likers.clear(); day = today; }
  const seen = likers.get(`${from}|${game}`);
  if (seen && !seen.has(who.toString('base64')) && seen.size >= MOST.newLikes) {
    throw new BoardError(429, 'MANY_LIKES', 'This game got many likes from your connection today. Try again tomorrow.', { retryAfterMs: (today + 1) * DAY - now });
  }
}
export function hasLiked(from, game, who) {
  const name = `${from}|${game}`;
  if (!likers.has(name)) likers.set(name, new Set());
  likers.get(name).add(who.toString('base64'));
  trim(likers, MOST.addresses);
}
/**
 * The likes of `from` belong to `to` now (moveLikes). So does the place among the ten, wherever
 * it was taken: the browser would else be known already, and could like again for the next account.
 */
export function likesAs(from, to) {
  const [was, is] = [from, to].map((who) => who.toString('base64'));
  for (const seen of likers.values()) if (seen.delete(was)) seen.add(is);
}

// ── Time from one address, in an hour ──
const played = new Map();   // address -> { hour, seconds }
/** How much of it still counts. */
export function takeSeconds(from, seconds, now = Date.now()) {
  const hour = Math.floor(now / HOUR), old = played.get(from), used = old?.hour === hour ? old.seconds : 0;
  const counted = Math.min(seconds, MOST.seconds - used);
  played.delete(from);
  played.set(from, { hour, seconds: used + counted });
  trim(played, MOST.addresses);
  return counted;
}

// ── One round is one play, however often it is reported ──
const rounds = new Map();   // 'game|round' -> when it was last heard of
const LONG = 12 * HOUR;
export const knowsRound = (game, round, now = Date.now()) => now - rounds.get(`${game}|${round}`) < LONG;
export function keepRound(game, round, now = Date.now()) {
  const name = `${game}|${round}`;
  rounds.delete(name);
  rounds.set(name, now);
  trim(rounds, MOST.rounds);
}
