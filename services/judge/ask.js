// For what runs a program on behalf of somebody: the examples of the lessons and the agent chat. It stands in the same line
// as everybody's own presses, with the same limits, and runs in the same room. It works in the process of the API and in any
// other one of this server, because it only reads and writes the file of the line.

import { setTimeout as sleep } from 'node:timers/promises';
import { JudgeError, notReady } from './errors.js';
import { FAILED } from './events.js';
import * as line from './line.js';
import * as store from './store.js';

const LOOK_MS = 100;
const WORK_MS = 7000;                                  // kept free for compiling and running, of the time somebody waits at all

/** The language as the judge offers it at this moment, or null: nothing runs here now, or not this language. */
export function offered(lang) {
  try { return (store.isThere() && line.offer().find((l) => l.id === lang && l.ready)) || null; } catch { return null; }
}

/**
 * who and order: as for line.create, a whole program. → the result, as README.md has it.
 * Throws a JudgeError with a sentence for the visitor. After waitMs at the latest it is over, and what was asked for doesn't
 * stay in the line. signal: whoever wanted it is gone.
 */
export async function ask(who, order, { waitMs, signal }) {
  signal?.throwIfAborted();
  const end = Date.now() + waitMs, { id } = line.create(who, order, { doorMs: waitMs - WORK_MS });
  try {
    for (;;) {
      const run = store.runOf(id);
      if (!run || run.status === 'failed') throw new JudgeError(502, run?.code ?? 'BROKEN', FAILED[run?.code] ?? FAILED.BROKEN);
      if (run.finishedAt) return JSON.parse(store.textOf(id).text);
      if (!line.offer().length) throw notReady();
      if (Date.now() >= end) throw new JudgeError(502, 'LATE', `The program had no result after ${Math.round(waitMs / 1000)} seconds, so it was taken out of the line. Please try again in a minute.`);
      await sleep(LOOK_MS, undefined, { signal });
    }
  } catch (err) {
    try { line.stop(who, id); } catch { /* it is over, or the file is out of reach: then nobody listens to it, and it goes by itself */ }
    throw err;
  }
}
