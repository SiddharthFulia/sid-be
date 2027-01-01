// The events of a run are for watching it, and for watching it again soon after: with pictures they can have 4 MB, more
// than everything else of it. So only the last runs of a visitor keep them, and for a day. After that a run has its
// result, its curves and its model.

import logger from '../../helpers/logger.js';
import { LIMITS } from './config.js';
import { available, tables } from './schema.js';
import { roomOf, sizeOf, totalCap } from './store.js';

const breathe = () => new Promise(setImmediate);

/** Gives the bytes that are free now. Should the server end in between, the next one to look puts the size right. */
function drop({ id, bytes }) {
  const { q, p } = tables();
  p.drop_events.run({ id });
  const left = sizeOf(id);
  if (left !== bytes) q.setBytes.run({ id, bytes: left });
  return bytes - left;
}
/** Those that ended before `until`, oldest first. The last three days are looked at, so some hours without this server leave nothing behind. */
export async function dropEnded(until, { enough = () => false } = {}) {
  let n = 0;
  for (let from = until - 3 * 86_400_000, rows; (rows = tables().q.quietRuns.all({ from, now: until })).length; from = rows.at(-1).finishedAt) {
    for (const run of rows) { if (enough()) return n; if (drop(run) > 0) { n += 1; await breathe(); } }
    await breathe();
  }
  return n;
}

/** When everybody together has nearly all the room there is, the oldest pictures of anybody go, before a visitor is refused. */
let easing = null;
export const ease = () => (easing ??= (async () => {
  const most = totalCap() || 1;
  if (roomOf('').bytes < most * 0.8) return 0;
  return dropEnded(Date.now(), { enough: () => roomOf('').bytes < most * 0.7 });
})().catch(said).finally(() => { easing = null; }));
/** After a run of `owner` ended. */
export function afterRun(owner) {
  setImmediate(async () => {
    try {
      if (!available()) return;
      for (const run of tables().q.watchedRuns.all({ owner, from: LIMITS.replays })) if (run.finishedAt && drop(run) > 0) await breathe();
      await ease();
    } catch (err) { said(err); }
  });
}
// The tables may be closed while this is under way: then the next start goes on with it.
const said = (err) => { if (available()) logger.error('Machine learning: old pictures could not be cleared, the next sweep does it', err.code ?? err.message); return 0; };
