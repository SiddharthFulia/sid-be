// Once an hour: what nobody used for long, runs nobody came back to, the events of old runs, and whatever the two
// files don't agree about (schema.js says how that can happen).

import logger from '../../helpers/logger.js';
import { DAY, LIMITS } from './config.js';
import { close } from './job.js';
import { letGoOfDeleted, lookSoon } from './line.js';
import { dropEnded, ease } from './pictures.js';
import { KINDS, has, hasFolder, names, wipe } from './large.js';
import { TABLES } from './private.js';
import { available, tables } from './schema.js';
import { clear, inOne } from './store.js';
import { touched } from './stream.js';

const SPARE = 1024;                                                       // pages, 8 MB
const breathe = () => new Promise(setImmediate);

/**
 * sid.db, private.db and the files were written one after the other, so after a sudden end a few lines can be without
 * what belongs to them, and the other way round. A few. When many don't fit at once the disk, the folder or one of the
 * databases is not what it was, an old copy for example, and then nothing goes away: somebody has to look.
 */
const tooMany = (odd, all) => odd > 20 && odd > all / 2;
async function pages(next, each) { for (let after = '', ids; (ids = next(after)).length; after = ids.at(-1)) { await each(ids); await breathe(); } }

/** Lines of private.db without one in sid.db. */
async function linesInside(table) {
  const { q, p } = tables(), known = { rows: q.knownDatasets, states: q.knownModels }[table] ?? q.knownRuns, odd = [];
  let all = 0;
  await pages((after) => p[`next_${table}`].all({ after }).map((r) => r.id), (ids) => {
    const there = new Set(known.all({ ids: JSON.stringify(ids) }).map((r) => r.id));
    // One that is being made stands in ml_gone already, with a time of its own.
    all += ids.length; odd.push(...ids.filter((id) => !there.has(id) && !q.isGone.get({ id })));
  });
  return { all, odd, drop: (id) => q.addGone.run({ id, due: 0 }) };
}
/** Files without a line. Those with an ending never got their name: the server ended while they were written. */
async function filesAlone(kind, now) {
  const { q, p } = tables(), lines = { rows: q.knownDatasets, inputs: p.knownInputs, keeps: p.knownKeeps, states: q.knownModels }[kind], odd = [];
  let all = 0;
  for await (const list of names(kind)) {
    const there = new Set(lines.all({ ids: JSON.stringify(list.map((f) => f.name)) }).map((r) => r.id));
    for (const { name, at } of list) {
      if (now - at <= 10 * 60_000) continue;                               // it gets its line in a moment
      if (name.endsWith('.new')) { await wipe(kind, name); continue; }
      all += 1;
      if (!there.has(name) && !q.isGone.get({ id: name })) odd.push(name);
    }
  }
  return { all, odd, drop: (name) => wipe(kind, name) };
}
/** Data sets and models that have lost their file, and data sets without the names of their columns. */
async function linesAlone(kind) {
  const { q, p } = tables(), [next, drop] = kind === 'rows' ? [q.nextDatasets, q.dropDataset] : [q.nextModels, q.dropModel], odd = [];
  let all = 0;
  for (let after = '', rows; (rows = next.all({ after })).length; after = rows.at(-1).id) {
    const there = await Promise.all(rows.map(({ id }) => has(kind, id)));
    if (kind === 'rows') { const named = new Set(p.knownRows.all({ ids: JSON.stringify(rows.map((r) => r.id)) }).map((r) => r.id)); rows.forEach(({ id }, i) => { there[i] &&= named.has(id); }); }
    all += rows.length; odd.push(...rows.filter((_, i) => !there[i]));
  }
  const gone = odd.length > 0 && (!await hasFolder(kind) || (kind === 'rows' && !p.next_rows.all({ after: '' }).length));
  return { all, odd, gone, drop: ({ id, owner }) => inOne(() => drop.run({ id, owner })) };
}
/** Looks at all of it. What can't be looked at is left alone until the next hour. */
async function compareFiles(now) {
  const looks = [
    ...TABLES.map((table) => [`lines of ${table} that nobody knows`, () => linesInside(table)]),
    ...KINDS.map((kind) => [`files of ${kind} without a line`, () => filesAlone(kind, now)]),
    ...['rows', 'states'].map((kind) => [`lines of ${kind} that have lost what belongs to them`, () => linesAlone(kind)]),
  ];
  let n = 0;
  for (const [what, look] of looks) {
    try {
      const { all, odd, gone = false, drop } = await look();
      if (gone || tooMany(odd.length, all)) { logger.error(`Machine learning: ${odd.length} of ${all} ${what}${gone ? ', and there is nothing at all of that kind' : ''}. Nothing was removed: look at data/ml and the databases first`); continue; }
      for (const one of odd) { await drop(one); n += 1; await breathe(); }
    } catch (err) { logger.error(`Machine learning: ${what} could not be looked for, the next sweep does it`, err.code ?? err.message); }
  }
  return n;
}

/** Empty pages of private.db go back to the disk when they are many: a few at a time, and by this connection, because whoever else did it would keep the API from writing. They are filled with zeros already. */
async function shrink() {
  const { own, log } = tables(), empty = () => own.pragma('freelist_count', { simple: true });
  let left = empty();
  if (left < SPARE) return;
  for (let now; left > 0; left = now) { own.pragma('incremental_vacuum(8)'); now = empty(); if (now >= left) break; await breathe(); }
  log.empty();
}

export async function sweep(now = Date.now()) {
  if (!available()) return {};
  const { q } = tables(), done = { datasets: 0, runs: 0, left: 0, quiet: 0 };
  for (let rows; (rows = q.endedDatasets.all({ now })).length;) { for (const r of rows) inOne(() => q.dropDataset.run(r)); done.datasets += rows.length; await breathe(); }
  for (let rows; (rows = q.endedRuns.all({ now })).length;) { for (const r of rows) { inOne(() => q.dropRun.run(r)); touched({ owner: r.owner, gone: [r.id] }); } done.runs += rows.length; await breathe(); }
  for (let rows; (rows = q.leftRuns.all({ now })).length;) { for (const run of rows) close(run, { status: 'failed', code: 'LEFT' }); done.left += rows.length; await breathe(); }
  done.quiet = await dropEnded(now - LIMITS.eventHours * 3_600_000);
  await ease();
  q.dropDays.run({ before: new Date(now - 400 * DAY).toISOString().slice(0, 10) });
  done.odd = await compareFiles(now);
  done.cleared = await clear();
  await shrink();
  letGoOfDeleted();
  lookSoon();
  return done;
}
