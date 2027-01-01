// Everything of one visitor: how much it is, and all of it gone at once. For the visitor (GET and DELETE /mine) and for
// the owner of the site.

import { LIMITS } from './config.js';
import { letGoOfDeleted } from './line.js';
import { tables } from './schema.js';
import { clearSoon, inOne, kindOf, roomOf } from './store.js';
import { touched } from './stream.js';

const breathe = () => new Promise(setImmediate);

export function mineOf(owner) {
  const { runs, datasets, models, bytes } = roomOf(owner), kind = kindOf(owner), most = (what) => LIMITS[what][kind];
  return { runs, datasets, models, bytes, maxBytes: most('bytes'), atWork: tables().q.countActive.pluck().get({ owner }), most: { runs: most('runs'), datasets: most('datasets'), models: most('models') } };
}
/**
 * What trains or waits goes first, so that nothing of it begins while the rest is taken out. A few lines at a time, and
 * others are answered in between. What comes while this is going on is a new order, and stays. Gives what there was.
 */
export async function removeAll(owner) {
  const { q } = tables(), at = Date.now(), { runs, datasets, models, bytes } = roomOf(owner);
  const drop = (rows) => {
    if (!rows.length) return;
    inOne(() => { for (const { id } of rows) q.dropRun.run({ id, owner }); });
    letGoOfDeleted();
    touched({ owner, gone: rows.map((r) => r.id) });
  };
  drop(q.activeOf.all({ owner }).filter((run) => run.createdAt <= at));
  for (let rows; (rows = q.someRunsOf.all({ owner, at })).length;) { drop(rows); await breathe(); }
  for (let rows; (rows = q.someDatasetsOf.all({ owner, at })).length;) { inOne(() => { for (const { id } of rows) q.dropDataset.run({ id, owner }); }); letGoOfDeleted(); await breathe(); }
  touched({ owner });
  clearSoon();
  return { runs, datasets, models, bytes };
}
