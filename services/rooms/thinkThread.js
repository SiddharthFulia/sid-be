import os from 'os';
import { parentPort } from 'worker_threads';
import { worked } from './worked.js';

// Behind everything else on the machine, the videos and the tools too. Linux gives every
// thread a priority of its own; elsewhere this would hold up the whole process.
if (process.platform === 'linux') try { os.setPriority(19); } catch { /* not allowed here */ }

parentPort.on('message', async ({ id, url, state, seat, level, ms }) => {
  const before = worked(), say = (what) => parentPort.postMessage({ id, used: worked() - before, ...what });
  try {
    const { default: game } = await import(url);
    say({ move: game.bot(state, seat, level, ms) ?? null });
  } catch (err) { say({ error: err?.message || String(err) }); }
});
