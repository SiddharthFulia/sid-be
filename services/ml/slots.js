// How many trainings may be at work on the server at the same time, right now. The first slot is always there. The second
// one is only for when the machine has room for it: enough free memory, and an API that answers quickly. Each of them is
// a process with the lowest priority, so the API goes first on the processor anyway. What a second one could still take
// from it is the memory and the disk, and that shows here.
//
// Nobody is ended when that changes: the run goes on, and its slot takes no new one.

import os from 'os';
import { monitorEventLoopDelay } from 'perf_hooks';
import { SERVER } from './config.js';

const EVERY_MS = 20, TURN_MS = 5000, FRESH_MS = 500;
// Two meters that take turns. Every five seconds the older one is read, with the last ten seconds in it, and begins anew.
let meters = null, late = 0, seen = { at: 0, slots: 1, free: 0 };
function begin() {
  meters = [0, 1].map(() => { const m = monitorEventLoopDelay({ resolution: EVERY_MS }); m.enable(); return m; });
  setInterval(() => {
    const [old] = meters;
    // So late was the loop in the worst of a hundred moments. The meter counts its own waiting as well.
    late = old.count ? Math.max(0, old.percentile(99) / 1e6 - EVERY_MS) : 0;
    old.reset();
    meters.reverse();
  }, TURN_MS).unref();
}
/** What is measured. Tests put their own in its place. */
export const meter = { free: () => os.freemem(), late: () => late };

/** { slots, free: bytes of memory, late: ms }: how many may be at work, and why. */
export function slotsNow(now = Date.now()) {
  if (!meters) begin();
  if (now - seen.at < FRESH_MS && now >= seen.at) return seen;
  const free = meter.free(), ms = meter.late();
  return (seen = { at: now, slots: free >= SERVER.slotFreeBytes && ms < SERVER.slotLateMs ? SERVER.slots : Math.min(1, SERVER.slots), free, late: ms });
}
export const serverSlots = () => slotsNow().slots;
