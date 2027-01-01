// Work of the API that takes longer than its request: joining videos, looking at a room, and others.
//
//   define('combine', { over, run, fail })
//       over(ref, args)            nothing to do any more: it is done, has failed or was deleted. Asked before it is
//                                  taken up again, so that nothing is made or paid twice
//       run(ref, args, progress)   does it, from its beginning or from where its own row says it is
//       fail(ref, message, err, args)  writes down for the visitor that it will not come. message is null when it
//                                  failed by itself (err says why), else a sentence about the restart
//       unfinished()               optional: what its own table calls unfinished, [{ ref, args, at }]. After a start, when
//                                  nothing is at work yet, one of these without a line is from a version without lines, or
//                                  from the moment before it was written. Without args nobody can begin it again
//       queue                      those with the same one are taken up again one after another
//   begin('combine', id)           writes a line, then does it. Never throws
//
// What is cut off by the end of this process stays in its line (lines.js), and the next one takes it up
// again with resume(): at most three attempts in all, then its visitor is told so.

import logger from '../../../helpers/logger.js';
import { closing, ending, isAtWork, signIn } from './atwork.js';
import { addLine, allLines, countLine, dropLine } from './lines.js';

export const MOST = 3;
const DAY = 86_400_000;
export const LOST = 'The server was restarted while it worked on this. Please send it again.';
export const GAVE_UP = 'The server was restarted several times while it worked on this. Please send it again.';
const kinds = new Map();
export const define = (kind, how) => { kinds.set(kind, how); };

async function go(kind, ref, args) {
  const how = kinds.get(kind), me = signIn(kind, ref);
  try {
    await how.run(ref, args, me.progress);
    if (!closing()) dropLine(kind, ref);
  } catch (err) {
    if (closing()) return;               // not its fault: the line stays
    logger.warn(`${kind} failed: ${err.message}`);
    try { how.fail(ref, null, err, args); } catch (wrong) { logger.error(`${kind}: ${wrong.message}`); }
    dropLine(kind, ref);
  } finally { me.signOut(); }
}

/** While the server is about to restart it is only written down, and the next process begins it. */
export function begin(kind, ref, args = null) {
  if (isAtWork(kind, ref)) return Promise.resolve();
  const wait = ending() !== null;
  const kept = addLine(kind, ref, args, wait ? 0 : 1);
  if (wait && kept) return Promise.resolve();
  return go(kind, ref, args);
}

// What is a day old nobody waits for any more: it is ended in plain words instead of being made now.
function findLost() {
  const known = new Set(allLines().map((l) => `${l.kind}:${l.ref}`));
  for (const [kind, how] of kinds) {
    for (const { ref, args, at } of how.unfinished?.() ?? []) {
      if (known.has(`${kind}:${ref}`) || isAtWork(kind, ref)) continue;
      if (args === undefined || Date.now() - at > DAY || !addLine(kind, ref, args, 0)) how.fail(ref, LOST, null, args ?? {});
    }
  }
}

/** After a start: everything that has a line. Resolves when all of it is over. */
export async function resume() {
  try { findLost(); } catch (err) { logger.error(`Lost work could not be looked for: ${err.message}`); }
  const queues = new Map();
  for (const { kind, ref, args, attempt } of allLines()) {
    const how = kinds.get(kind);
    if (!how || isAtWork(kind, ref)) continue;          // a line of a newer version is left alone
    const one = async () => {
      if (ending()) return;
      try {
        if (how.over(ref, args)) { dropLine(kind, ref); return; }
        if (attempt >= MOST) { how.fail(ref, GAVE_UP, null, args); dropLine(kind, ref); return; }
      } catch (err) { logger.error(`${kind} could not be taken up again: ${err.message}`); return; }
      countLine(kind, ref);
      logger.info(`${kind} is taken up again, attempt ${attempt + 1}`);
      await go(kind, ref, args);
    };
    const queue = how.queue ?? kind;
    queues.set(queue, (queues.get(queue) ?? Promise.resolve()).then(one));
  }
  await Promise.all(queues.values());
}
