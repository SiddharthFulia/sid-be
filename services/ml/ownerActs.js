// What the owner of the site can do: stop a run, delete anything, and close a place for new runs. Nothing is deleted in
// here: it goes the way of the visitor's own button (runs.js, datasets.js), with the person it belongs to. So a run at
// work is ended, files are wiped, and the sums are right. Each press is written down (ownerTables.js), without a name.

import { MlError, invalid, notFound } from './errors.js';
import * as datasets from './datasets.js';
import { ID, text } from './input.js';
import { lanes, lookSoon } from './line.js';
import * as runs from './runs.js';
import { db, tables } from './schema.js';
import { roomOf } from './store.js';
import { shownRun } from './ownerLists.js';
import { ownerOf } from './ownerPeople.js';
import { ask, breathe, pressed } from './ownerTables.js';

export const MOST = 200;
const WHAT = {
  runs: { one: 'This run', drop: runs.remove },
  datasets: { one: 'This data set', drop: datasets.remove },
  models: { one: 'This model', drop: runs.removeModel },
};
export const ACTS = {
  whoseRuns: 'SELECT owner FROM ml_runs WHERE id = @id',
  whoseDatasets: 'SELECT owner FROM ml_datasets WHERE id = @id',
  whoseModels: 'SELECT owner FROM ml_models WHERE id = @id',
  runsOf: 'SELECT id FROM ml_runs WHERE owner = @owner LIMIT 50',
  datasetsOf: 'SELECT id FROM ml_datasets WHERE owner = @owner LIMIT 50',
  modelsOf: 'SELECT id FROM ml_models WHERE owner = @owner LIMIT 50',
  places: 'SELECT place, why, at FROM ml_places',
  close: 'INSERT INTO ml_places (place, why, at) VALUES (@place, @why, @at) ON CONFLICT (place) DO UPDATE SET why = @why, at = @at',
  open: 'DELETE FROM ml_places WHERE place = @place',
};
const WHOSE = { runs: ACTS.whoseRuns, datasets: ACTS.whoseDatasets, models: ACTS.whoseModels }, OF = { runs: ACTS.runsOf, datasets: ACTS.datasetsOf, models: ACTS.modelsOf };
const whose = (kind, id) => (ID.test(id) ? ask(WHOSE[kind]).get({ id })?.owner ?? null : null);

// ── Deleting ────────────────────────────────────────────────────

const nothing = () => ({ runs: 0, datasets: 0, models: 0, bytes: 0 });
/** Deletes one thing and adds what went with it: a data set takes its runs along, and a run its model. false when it is gone already. */
function dropOne(kind, id, sum) {
  const owner = whose(kind, id);
  if (!owner) return false;
  const before = roomOf('');
  WHAT[kind].drop({ owner }, id);
  const after = roomOf('');                                              // nobody else came in between: all of that is one step
  for (const key of Object.keys(sum)) sum[key] += before[key] - after[key];
  return true;
}
async function dropPerson(owner, sum) {
  // Data sets first: most of the runs go with them.
  for (const kind of ['datasets', 'runs', 'models']) {
    for (let list; (list = ask(OF[kind]).all({ owner })).length;) for (const { id } of list) { dropOne(kind, id, sum); await breathe(); }
  }
}

/** One thing. { deleted: { runs, datasets, models, bytes } } */
export function remove(kind, id) {
  tables();
  const sum = nothing();
  if (!dropOne(kind, id, sum)) throw notFound(WHAT[kind].one);
  pressed('delete', kind, 1);
  return { deleted: sum };
}
export async function removePerson(no) {
  tables();
  const owner = ownerOf(no), sum = nothing();
  await dropPerson(owner, sum);
  pressed('delete', 'people', 1);
  return { deleted: sum };
}
/** Up to 200 at once, one after the other, and others are answered in between. missing: so many were gone already. */
export async function removeMany({ kind, ids }) {
  tables();
  if (kind !== 'people' && !Object.hasOwn(WHAT, kind)) throw invalid('kind', 'Delete what: runs, data sets, models or people?');
  if (!Array.isArray(ids) || !ids.length || ids.length > MOST || ids.some((id) => typeof id !== 'string')) throw invalid('ids', `Choose 1 to ${MOST} of them.`);
  const sum = nothing(), all = [...new Set(ids)];
  let gone = 0;
  try {
    for (const id of all) {
      if (kind === 'people') { let owner = null; try { owner = ownerOf(id); } catch { /* gone already */ } if (owner) { await dropPerson(owner, sum); gone += 1; } } else if (dropOne(kind, id, sum)) gone += 1;
      await breathe();
    }
  } finally { if (gone) pressed('delete', kind, gone); }                 // also when something failed half way
  return { deleted: sum, missing: all.length - gone };
}

// ── Stopping ────────────────────────────────────────────────────

/** As the visitor's own button: the scores and the model of what was learned have a few seconds. */
export function stop(id) {
  const { q } = tables(), owner = whose('runs', id);
  if (!owner) throw notFound('This run');
  if (q.runById.get({ id }).finishedAt) throw new MlError(409, 'NOT_NOW', 'This run has ended already.');
  runs.stop({ owner }, id);
  pressed('stop', 'runs', 1);
  return { run: shownRun(q.runById.get({ id })) };
}

// ── The two places ──────────────────────────────────────────────

export const closedOf = (where) => lanes[where].closed ?? null;
/** on: false takes no new runs. Those at work go on to their end, and those in the line keep their place. why: for the owner alone. */
export function setPlace(where, { on, why }) {
  tables();
  if (!Object.hasOwn(lanes, where)) throw new MlError(404, 'NOT_FOUND', 'There is no such place.');
  if (typeof on !== 'boolean') throw invalid('on', 'On or off?');
  const before = closedOf(where);
  if (on) ask(ACTS.open).run({ place: where }); else ask(ACTS.close).run({ place: where, why: text(why, 120) || null, at: before?.at ?? Date.now() });
  lanes[where].closed = on ? null : { why: text(why, 120) || null, at: before?.at ?? Date.now() };
  if (!before !== on) pressed(on ? 'on' : 'off', where, 1);
  lookSoon();
  return { where, on, closed: closedOf(where) };
}
/** Before the lines begin: what was closed stays closed. Where the table isn't there nothing was ever closed. */
export function restorePlaces() {
  if (!db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'ml_places'").get()) return;
  for (const { place, why, at } of db.prepare(ACTS.places).all()) if (lanes[place]) lanes[place].closed = { why, at };
}
