// Who is next, and how long the others wait. Only arithmetic: the API tells places with it, the judge takes the next
// one with it, and both read the same lines.
//
// First one press of everybody, then the second one of everybody, and so on. What somebody has at work counts as a
// press. Whoever had a turn just now stands behind those who wait since before that. Of one address ADDRESS_ROUND have
// their turn together and the next ones count as the second press, so a hundred made-up browsers are not a hundred
// people, and a school still moves. For every AGED_MS of waiting a press counts as one round earlier: nobody is
// overtaken for ever.

import { ADDRESS_ROUND, AGED_MS } from './config.js';

const more = (map, key) => { const n = map.get(key) ?? 0; map.set(key, n + 1); return n; };

/** rows: [{ id, owner, ip, queuedAt }] of those who wait. running: [{ owner, ip }]. served: owner → when the last turn began. */
export function order(rows, { running = [], served = new Map(), now = Date.now() } = {}) {
  const owners = new Map(), addresses = new Map();
  for (const r of running) { more(owners, r.owner); more(addresses, r.ip); }
  return [...rows].sort((a, b) => a.queuedAt - b.queuedAt || (a.id < b.id ? -1 : 1)).map((run) => {
    const round = Math.max(more(owners, run.owner), Math.floor(more(addresses, run.ip) / ADDRESS_ROUND));
    const aged = Math.floor((now - run.queuedAt) / AGED_MS);
    return { run, round: Math.max(0, round - aged), at: round || aged ? run.queuedAt : Math.max(run.queuedAt, served.get(run.owner) ?? 0) };
  }).sort((a, b) => a.round - b.round || a.at - b.at || a.run.queuedAt - b.run.queuedAt || (a.run.id < b.run.id ? -1 : 1)).map((m) => m.run);
}

/** id → ms until it begins. list: in order, each with its `guess` in ms. running: [{ guess, startedAt }]. */
export function waits(list, { running = [], slots = 1, now = Date.now() } = {}) {
  const free = Array(Math.max(1, slots, running.length)).fill(0), out = new Map();
  // Somebody who takes longer than was guessed is probably done soon, but nobody knows.
  running.forEach((r, i) => { free[i] = Math.max(r.guess - (now - r.startedAt), r.guess * 0.15, 100); });
  free.sort((a, b) => a - b).splice(Math.max(1, slots));
  for (const run of list) {
    const first = free.indexOf(Math.min(...free));
    out.set(run.id, Math.round(free[first]));
    free[first] += run.guess;
  }
  return out;
}
