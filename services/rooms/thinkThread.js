import os from 'os';
import { parentPort } from 'worker_threads';
import { worked } from './worked.js';

// Behind everything else on the machine, the videos and the tools too, but only once the
// first rules are read: with what is left of a busy processor that alone could take seconds.
// Linux gives every thread a priority of its own; elsewhere this would hold up the whole process.
let first = true;
function stepBack() {
  first = false;
  if (process.platform === 'linux') try { os.setPriority(19); } catch { /* not allowed here */ }
}

parentPort.on('message', async ({ id, url, state, seat, level, ms }) => {
  const before = worked(), say = (what) => parentPort.postMessage({ id, used: worked() - before, ...what });
  try {
    const { default: game } = await import(url);
    if (first) stepBack();
    say({ move: game.bot(state, seat, level, ms) ?? null });
  } catch (err) { say({ error: err?.message || String(err) }); }
});
