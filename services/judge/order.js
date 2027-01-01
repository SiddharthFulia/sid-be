// Who is next, and how long the others wait. Only arithmetic: the API tells places with it, the judge takes the next
// one with it, and both read the same lines.
//
// First one press of everybody, then the second one of everybody, and so on. What somebody has at work counts as a
// press. Whoever had a turn just now stands behind those who wait since before that. Of one address ADDRESS_ROUND have
// their turn together and the next ones count as the second press, so a hundred made-up browsers are not a hundred
// people, and a school still moves. In the same round a quick one goes before a slow one that came up to QUICK times the
// difference earlier: a Python program of half a second doesn't stand behind forty compilers, and the slow ones hardly
// notice it. A turn can be half a second or a minute, so what an address had of the place in the last ten minutes counts too:
// each HAD.round of it is one round later. Among those who had as little, one address never has two turns in a row while
// somebody from another one waits. For every AGED_MS of waiting a press counts as one round earlier: nobody is overtaken
// for ever. What the address had isn't made good by waiting, it is forgotten by itself.

import { ADDRESS_ROUND, AGED_MS, HAD, QUICK } from './config.js';

const more = (map, key) => { const n = map.get(key) ?? 0; map.set(key, n + 1); return n; };

/**
 * rows: [{ id, owner, ip, queuedAt, guess }] of those who wait. running: [{ owner, ip, startedAt }], without startedAt: only prepared.
 * served: owner → when the last turn began. spent: address → ms it had the place. last: the address that had the newest turn.
 */
export function order(rows, { running = [], served = new Map(), spent = new Map(), last = null, now = Date.now() } = {}) {
  const owners = new Map(), addresses = new Map();
  for (const r of running) { more(owners, r.owner); more(addresses, r.ip); }
  const list = [...rows].sort((a, b) => a.queuedAt - b.queuedAt || (a.id < b.id ? -1 : 1)).map((run) => {
    const round = Math.max(more(owners, run.owner), Math.floor(more(addresses, run.ip) / ADDRESS_ROUND));
    const aged = Math.floor((now - run.queuedAt) / AGED_MS);
    const had = Math.floor((spent.get(run.ip) ?? 0) / HAD.round);
    return { run, ip: run.ip, had, round: Math.max(0, round - aged) + had, at: (round || aged ? run.queuedAt : Math.max(run.queuedAt, served.get(run.owner) ?? 0)) + (run.guess ?? 0) * QUICK };
  }).sort((a, b) => a.round - b.round || a.at - b.at || a.run.queuedAt - b.run.queuedAt || (a.run.id < b.run.id ? -1 : 1));
  const next = running.filter((r) => !r.startedAt), before = next.length ? next : running;
  for (let i = 0, just = new Set(before.length ? before.map((r) => r.ip) : [last]); i < list.length; just = new Set([list[i].ip]), i++) {
    if (!just.has(list[i].ip)) continue;
    let other = i + 1;
    while (other < list.length && (list[other].had > list[i].had || just.has(list[other].ip))) other += 1;
    if (other < list.length) list.splice(i, 0, ...list.splice(other, 1));
  }
  return list.map((m) => m.run);
}

/**
 * The same with what will probably still come: a slow one is overtaken by quick ones for a while (QUICK), and as much quick work
 * as came in the last minute is expected again. Rather too long than too short. ms: from waits().
 */
export function careful(list, ms, now = Date.now()) {
  const lately = list.filter((r) => now - r.queuedAt < 60_000), out = new Map();
  for (const run of list) {
    const quick = lately.filter((r) => r.guess < run.guess * 0.8), work = quick.reduce((sum, r) => sum + r.guess, 0), wait = ms.get(run.id);
    const overtaken = quick.length ? Math.max(0, run.queuedAt + (run.guess - work / quick.length) * QUICK - now) : 0, load = Math.min(0.9, work / 60_000);
    out.set(run.id, Math.round(Math.min(wait / (1 - load), wait + load * overtaken)));
  }
  return out;
}

/** id → ms until it begins. list: in order, each with its `guess` in ms. running: [{ guess, startedAt }]. */
export function waits(list, { running = [], slots = 1, now = Date.now() } = {}) {
  const free = Array(Math.max(1, slots)).fill(0), out = new Map();
  // Somebody who takes longer than was guessed is probably done soon, but nobody knows. More of them than places: those are
  // prepared and begin when one before them is over.
  for (const [i, r] of [...running].sort((a, b) => a.startedAt - b.startedAt).entries()) free[free.indexOf(Math.min(...free))] += i < free.length ? Math.max(r.guess - (now - r.startedAt), r.guess * 0.15, 100) : r.guess;
  for (const run of list) {
    const first = free.indexOf(Math.min(...free));
    out.set(run.id, Math.round(free[first]));
    free[first] += run.guess;
  }
  return out;
}
