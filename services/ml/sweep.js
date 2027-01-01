// Once an hour: what nobody used for long, runs nobody came back to, the events of old runs, and whatever the two
// files don't agree about (schema.js says how that can happen).

import { DAY, LIMITS } from './config.js';
import { close } from './job.js';
import { letGoOfDeleted, lookSoon } from './line.js';
import { dropEnded, ease } from './pictures.js';
import { has, names, wipe } from './large.js';
import { TABLES } from './private.js';
import { available, tables } from './schema.js';
import { clear, inOne } from './store.js';

const breathe = () => new Promise(setImmediate);

/** What lies in data/ml without a line, and lines without what belongs to them, page by page. */
async function compareFiles(now) {
  const { q, p } = tables(), known = { rows: q.knownDatasets, states: q.knownModels };
  let odd = 0;
  for (const table of TABLES) {
    for (let after = '', ids; (ids = p[`next_${table}`].all({ after }).map((r) => r.id)).length; after = ids.at(-1)) {
      const there = new Set((known[table] ?? q.knownRuns).all({ ids: JSON.stringify(ids) }).map((r) => r.id));
      // One that is being made stands in ml_gone already, with a time of its own.
      for (const id of ids) if (!there.has(id) && !q.isGone.get({ id })) { q.addGone.run({ id, due: 0 }); odd += 1; }
      await breathe();
    }
  }
  for (const [kind, lines] of [['rows', p.knownRows], ['inputs', p.knownInputs], ['keeps', p.knownKeeps], ['states', q.knownModels]]) {
    for await (const list of names(kind)) {
      const there = new Set(lines.all({ ids: JSON.stringify(list.map((f) => f.name)) }).map((r) => r.id));
      // One that was written just now gets its line in a moment.
      for (const { name, at } of list) if (now - at > 10 * 60_000 && !there.has(name) && !q.isGone.get({ id: name })) { await wipe(kind, name); odd += 1; }
    }
  }
  for (const [kind, lines, drop] of [['rows', q.nextDatasets, q.dropDataset], ['states', q.nextModels, q.dropModel]]) {
    for (let after = '', rows; (rows = lines.all({ after })).length; after = rows.at(-1).id) {
      const there = await Promise.all(rows.map(({ id }) => has(kind, id)));
      for (const [i, { id, owner }] of rows.entries()) if (!there[i]) { inOne(() => drop.run({ id, owner })); odd += 1; }
    }
  }
  return odd;
}

export async function sweep(now = Date.now()) {
  if (!available()) return {};
  const { q } = tables(), done = { datasets: 0, runs: 0, left: 0, quiet: 0 };
  for (let rows; (rows = q.endedDatasets.all({ now })).length;) { for (const r of rows) inOne(() => q.dropDataset.run(r)); done.datasets += rows.length; await breathe(); }
  for (let rows; (rows = q.endedRuns.all({ now })).length;) { for (const r of rows) inOne(() => q.dropRun.run(r)); done.runs += rows.length; await breathe(); }
  for (let rows; (rows = q.leftRuns.all({ now })).length;) { for (const run of rows) close(run, { status: 'failed', code: 'LEFT' }); done.left += rows.length; await breathe(); }
  done.quiet = await dropEnded(now - LIMITS.eventHours * 3_600_000);
  await ease();
  q.dropDays.run({ before: new Date(now - 400 * DAY).toISOString().slice(0, 10) });
  done.odd = await compareFiles(now);
  done.cleared = await clear();
  letGoOfDeleted();
  lookSoon();
  return done;
}
