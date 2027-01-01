// Once an hour: what nobody used for long, runs nobody came back to, the events of old runs, and whatever the two
// files don't agree about (schema.js says how that can happen).

import { DAY, LIMITS } from './config.js';
import { close } from './job.js';
import { letGoOfDeleted, lookSoon } from './line.js';
import { available, tables } from './schema.js';
import { clear, inOne, sizeOf } from './store.js';

const breathe = () => new Promise(setImmediate);

/** Numbers without a line, and lines without their numbers, page by page. */
async function compareFiles() {
  const { q, p } = tables(), known = { rows: q.knownDatasets, states: q.knownModels };
  let odd = 0;
  for (const table of ['rows', 'inputs', 'events', 'results', 'keeps', 'states']) {
    for (let after = '', ids; (ids = p[`next_${table}`].all({ after }).map((r) => r.id)).length; after = ids.at(-1)) {
      const there = new Set((known[table] ?? q.knownRuns).all({ ids: JSON.stringify(ids) }).map((r) => r.id));
      // One that is being made stands in ml_gone already, with a time of its own.
      for (const id of ids) if (!there.has(id) && !q.isGone.get({ id })) { q.addGone.run({ id, due: 0 }); odd += 1; }
      await breathe();
    }
  }
  for (const [lines, numbers, drop] of [[q.nextDatasets, p.knownRows, q.dropDataset], [q.nextModels, p.knownStates, q.dropModel]]) {
    for (let after = '', rows; (rows = lines.all({ after })).length; after = rows.at(-1).id) {
      const there = new Set(numbers.all({ ids: JSON.stringify(rows.map((r) => r.id)) }).map((r) => r.id));
      for (const { id, owner } of rows) if (!there.has(id)) { inOne(() => drop.run({ id, owner })); odd += 1; }
      await breathe();
    }
  }
  return odd;
}

export async function sweep(now = Date.now()) {
  if (!available()) return {};
  const { q, p } = tables(), done = { datasets: 0, runs: 0, left: 0, quiet: 0 };
  for (let rows; (rows = q.endedDatasets.all({ now })).length;) { for (const r of rows) inOne(() => q.dropDataset.run(r)); done.datasets += rows.length; await breathe(); }
  for (let rows; (rows = q.endedRuns.all({ now })).length;) { for (const r of rows) inOne(() => q.dropRun.run(r)); done.runs += rows.length; await breathe(); }
  for (let rows; (rows = q.leftRuns.all({ now })).length;) { for (const run of rows) close(run, { status: 'failed', code: 'LEFT' }); done.left += rows.length; await breathe(); }
  // The last three days are looked at each time, so an hour without this server leaves nothing behind.
  const until = now - LIMITS.eventHours * 3_600_000;
  for (let from = until - 3 * DAY, rows; (rows = q.quietRuns.all({ from, now: until })).length; from = rows.at(-1).finishedAt) {
    for (const { id } of rows) if (p.drop_events.run({ id }).changes) { q.setBytes.run({ id, bytes: sizeOf(id) }); done.quiet += 1; }
    await breathe();
  }
  q.dropDays.run({ before: new Date(now - 400 * DAY).toISOString().slice(0, 10) });
  done.odd = await compareFiles();
  done.cleared = await clear();
  letGoOfDeleted();
  lookSoon();
  return done;
}
