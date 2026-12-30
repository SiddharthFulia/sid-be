// For the owner, before they allow more live rooms: the hardest ten seconds of every hour
// in which a live match ran. The hardest are those closest to a limit, either to the load
// from which on there are no new live rooms, or to steps that come LATE.

import { FULL, clock, lateSince, measured } from './loop.js';
import { liveNow } from './room.js';
import { saveLoad } from './store.js';

const LONG = 10, LATE = 25;      // seconds, ms
const fresh = () => ({ seconds: 0, from: measured(), live: 0, people: 0, load: 0, rate: Infinity, memory: 0 });
let now = fresh(), hour = '', hardest = 0;

/** Once a second. */
export function watchLoad() {
  const { live, inLive } = liveNow();
  now.seconds += 1;
  now.live = Math.max(now.live, live);
  now.people = Math.max(now.people, inLive);
  now.load += clock.load / LONG;
  now.rate = Math.min(now.rate, clock.rate);
  now.memory = Math.max(now.memory, process.memoryUsage.rss());
  if (now.seconds < LONG) return;
  const { seconds, from, ...ten } = now, late = lateSince(from);
  now = fresh();
  if (!late) return;             // no match ran
  const at = new Date().toISOString().slice(0, 13), hardness = Math.max(ten.load / FULL, late.late99 / LATE);
  if (at === hour && hardness <= hardest) return;
  hour = at;
  hardest = hardness;
  // The table keeps the harder one, should this hour have begun in a process before this one.
  saveLoad({ day: at.slice(0, 10), hour: Number(at.slice(11)), ...ten, ...late, hardness });
}
