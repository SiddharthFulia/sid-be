// The clock of all rooms: 128 steps a second, one loop. The global tick counts the
// steps since the process began. A loop that comes late does the missing steps, 32 at
// most; after a longer pause the clock itself is put back, so for the matches the
// pause did not happen.
//
// The busier the loop, the fewer pictures everybody gets (64, 32, 16 a second), and well
// before it is too busy there are no new live rooms, so that the steps stay on time for
// those that are there. Never fewer steps. A loop that is late although it does little
// waits for other programs on the machine: fewer pictures then, but nobody is turned away.

import { performance } from 'perf_hooks';
import { STEP_MS } from './shared/protocol.js';

const CATCH_UP = 32;
const REST = 50;                 // ms between two looks when no live match runs
const RATES = [64, 32, 16];
const LATE = 20;                 // ms. Windows wakes a timer every 15.6 ms at worst, that alone is not late
// Parts of a core. More than HOT for two seconds: the next lower rate. Less than COOL
// for ten: the next higher one, which takes about a third more of the loop.
const HOT = [0.3, 0.5, 1], COOL = [-1, 0.2, 0.35];
export const FULL = 0.45;
const ROOM_AGAIN = 0.3;

export const clock = { tick: 0, rate: RATES[0], full: false, load: 0 };
let origin = performance.now();
const since = () => (performance.now() - origin) / STEP_MS;
/** The tick with its part, for the clocks of the pages. */
export const exactTick = () => Math.min(since(), clock.tick + CATCH_UP);

// How late the loop came for a step, in ms: the last 8192 times, and the worst of each
// of the last ten minutes.
const lateness = new Float32Array(8192), worst = new Float32Array(10).fill(-1);
let seen = 0, lateNow = 0, wakes = 0, lived = 0;
const minute = () => Math.floor(lived / 60) % worst.length;
function came(late) {
  lateness[seen++ % lateness.length] = late;
  if (late > worst[minute()]) worst[minute()] = late;
  wakes += 1;
  if (late > LATE) lateNow += 1;
}
const newest = (many) => Float32Array.from({ length: Math.min(many, seen, lateness.length) }, (_, i) => lateness[(seen - 1 - i) % lateness.length]).sort();
const tenths = (n) => Math.round(n * 10) / 10;
const at = (list, part) => (list.length ? tenths(list[Math.floor((list.length - 1) * part)]) : null);
/** null: no live match ran so far; for `longest`: in the last ten minutes. */
export function lateStats() {
  const list = newest(lateness.length), longest = Math.max(...worst);
  return { late50: at(list, 0.5), late99: at(list, 0.99), longest: longest < 0 ? null : tenths(longest), load: Math.round(clock.load * 1000) / 1000, rate: clock.rate };
}
export const measured = () => seen;
/** The same since measured() said `from`; null when no live match ran. */
export function lateSince(from) {
  const list = newest(seen - from);
  return list.length ? { late99: at(list, 0.99), longest: at(list, 1) } : null;
}

// ms this thread has worked so far. A Node without threadCpuUsage says how long the loop did
// not rest: that counts waiting for the processor too, so it errs on the careful side.
const worked = process.threadCpuUsage
  ? () => { const { user, system } = process.threadCpuUsage(); return (user + system) / 1000; }
  : () => performance.eventLoopUtilization().active;

let level = 0, hot = 0, cool = 0, heavy = 0;
/** Once a second: the part of a core that was used, the part of the steps that came late, and what follows. */
export function weigh(load, late) {
  clock.load = load;
  if (++lived % 60 === 0) worst[minute()] = -1;
  hot = load > HOT[level] || late > 0.1 ? hot + 1 : 0;
  cool = hot || load > COOL[level] ? 0 : cool + 1;
  if (hot >= 2 && level < RATES.length - 1) { level += 1; hot = 0; }
  if (cool === 10) { level -= 1; cool = 0; }
  clock.rate = RATES[level];
  heavy = load > FULL ? heavy + 1 : 0;
  if (heavy >= 2) clock.full = true; else if (load < ROOM_AGAIN) clock.full = false;
}

/**
 * live(): is there a match that needs every step?   step(tick, more): one step; `more` follow at once
 * second(): once a second
 */
export function startLoop({ live, step, second }) {
  let nextSecond = 0, timer = null, rested = true, work = worked(), at = performance.now();
  const run = () => {
    let due = Math.floor(since()) - clock.tick;
    if (due > 0) {
      // Nobody waits for the first step after a rest.
      if (live() && !rested) came((since() - clock.tick - 1) * STEP_MS);
      if (due > CATCH_UP) { origin += (due - CATCH_UP) * STEP_MS; due = CATCH_UP; }
      while (due--) { clock.tick += 1; step(clock.tick, due); }
      if (clock.tick >= nextSecond) {
        nextSecond = clock.tick + 128;
        const before = work, from = at;
        work = worked(); at = performance.now();
        weigh(Math.min(1, (work - before) / (at - from)), lateNow / (wakes || 1));
        lateNow = wakes = 0;
        second();
      }
    }
    rested = !live();
    timer = setTimeout(run, rested ? REST : Math.max(1, Math.ceil((clock.tick + 1 - since()) * STEP_MS)));
  };
  run();
  return () => clearTimeout(timer);
}
