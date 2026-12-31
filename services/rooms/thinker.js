// The computer players of the table games think in a thread of their own, which starts
// with the first of them, one after the other. A thought that takes too long costs that
// thread its life.
//
// The loop doesn't see this work, but everything else on the machine has less of the
// processor by it. So it is measured, and there is a limit to the tables with a computer.

import { performance } from 'perf_hooks';
import { Worker } from 'worker_threads';
import { THINK_MS } from './shared/turns.js';

const LONGEST = 5000;      // ms; a game's bot() should need 400 at most
const MANY = 4, SHORTEST = 60;               // from so many in line on each thinks shorter, down to so many ms
const SPAN = 10_000;                         // ms, over which the work is measured
const MOST = { work: 0.3, tables: 12, ofAddress: 2 };

let worker = null, id = 0, busy = null;      // busy: the one that is thought about
const waiting = [], used = [];               // used: { at, ms } of every thought

const count = (ms) => used.push({ at: performance.now(), ms });
/** The part of a core that the computers used for thinking over the last ten seconds. */
export function thinking() {
  const from = performance.now() - SPAN;
  while (used.length && used[0].at < from) used.shift();
  return used.reduce((sum, u) => sum + u.ms, 0) / SPAN;
}

/** The thread is gone, and with it the thought it was at. The others get a new one. */
function lose(err) {
  worker?.terminate();
  worker = null;
  const lost = busy;
  busy = null;
  if (lost) { clearTimeout(lost.timer); lost.fail(err); }
  next();
}

function start() {
  const mine = new Worker(new URL('./thinkThread.js', import.meta.url), { resourceLimits: { maxOldGenerationSizeMb: 96 } });
  worker = mine;
  mine.on('message', ({ id: which, used: ms, move, error }) => {
    count(ms);
    if (busy?.task.id !== which) return;
    const { timer, done, fail } = busy;
    clearTimeout(timer);
    busy = null;
    next();
    if (error) fail(new Error(error)); else done(move);
  });
  mine.on('error', (err) => { if (worker === mine) lose(err); });
  mine.on('exit', () => { if (worker === mine) lose(new Error('the thinking thread ended')); });
  mine.unref();
}

function next() {
  const line = waiting.length;
  if (busy || !line) return;
  if (!worker) start();
  busy = waiting.shift();
  // A weaker move soon is better than a long queue.
  const ms = line < MANY ? THINK_MS : Math.max(SHORTEST, Math.round((THINK_MS * (MANY - 1)) / line));
  worker.postMessage({ ...busy.task, ms });
  busy.timer = setTimeout(() => { count(LONGEST); lose(new Error('thought too long')); }, LONGEST);
}

/** The move of a computer player for { url, state, seat, level }. */
export const think = ({ state, ...task }) => new Promise((done, fail) => {
  waiting.push({ task: { ...task, id: ++id, state: structuredClone(state) }, done, fail, timer: null });
  next();
});

const withComputer = (room) => room.info.kind === 'turns' && room.members.some((m) => m.bot);
/** Why this table can't have a computer player now, or null. One that has one may have more. */
export function noComputer(rooms, room, address) {
  if (room.info.kind !== 'turns' || withComputer(room)) return null;
  // Where nobody is there any more, the computer waits as well.
  const tables = [...rooms.values()].filter((r) => withComputer(r) && !r.aloneSince);
  if (address && tables.filter((r) => r.opener.address === address).length >= MOST.ofAddress) return ['MANY', 'The computer plays at two tables from your network already. Finish one of them first, or play with somebody.'];
  if (tables.length >= MOST.tables || thinking() > MOST.work) return ['FULL', 'The computer has its hands full right now. Please try again in a moment, or play with somebody meanwhile.'];
  return null;
}
