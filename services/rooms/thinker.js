// The computer players of the table games think in a thread of their own, which starts
// with the first of them. A thought that takes too long costs that thread its life.

import { Worker } from 'worker_threads';

const LONGEST = 5000;      // ms; a game's bot() should need 400 at most
let worker = null, id = 0;
const waiting = new Map();

function lose(err) {
  worker?.terminate();
  worker = null;
  const all = [...waiting.values()];
  waiting.clear();
  for (const w of all) { clearTimeout(w.timer); w.fail(err); }
}

function start() {
  const mine = new Worker(new URL('./thinkThread.js', import.meta.url), { resourceLimits: { maxOldGenerationSizeMb: 96 } });
  worker = mine;
  mine.on('message', ({ id: which, move, error }) => {
    const w = waiting.get(which);
    if (!w) return;
    waiting.delete(which);
    clearTimeout(w.timer);
    if (error) w.fail(new Error(error)); else w.done(move);
    arm();
  });
  mine.on('error', (err) => { if (worker === mine) lose(err); });
  mine.on('exit', () => { if (worker === mine) lose(new Error('the thinking thread ended')); });
  mine.unref();
}

// They think one after the other, so only the first in line has its time running.
function arm() {
  const first = waiting.values().next().value;
  if (first && !first.timer) first.timer = setTimeout(() => lose(new Error('thought too long')), LONGEST);
}

/** The move of a computer player for { url, state, seat, level }. */
export const think = (task) => new Promise((done, fail) => {
  if (!worker) start();
  waiting.set(++id, { done, fail, timer: null });
  worker.postMessage({ id, ...task });
  arm();
});
