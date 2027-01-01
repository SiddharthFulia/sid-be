// Data sets of visitors: the pack as it was sent, a name and a recipe.

import { clearSoon, addDataset, datasetOf, endsAt, inOne, showDataset, withLarge } from './store.js';
import { assertRoom, takeBytes } from './limits.js';
import { LIMITS } from './config.js';
import { invalid, notFound } from './errors.js';
import { datasetIn, named, nextOf, pageIn, recipeIn } from './input.js';
import { send } from './large.js';
import { letGoOfDeleted } from './line.js';
import { lookAtTable } from './check.js';
import { unpack } from './pack.js';
import { tables } from './schema.js';
import { touched } from './stream.js';

const json = (text) => (text ? JSON.parse(text) : null);

export async function add(who, sent) {
  const { owner } = who;
  const body = await lookAtTable(sent, { missing: true }), pack = unpack(body);
  if (pack.type === 'u8' && pack.head.columns?.some?.((c) => c?.missing)) throw invalid('type', 'Small whole numbers have no sign for a missing value.');
  const data = datasetIn(pack);
  assertRoom(owner, 'datasets', body.length);
  takeBytes(who, body.length);
  return withLarge('rows', body, (id) => { assertRoom(owner, 'datasets', body.length); const made = showDataset(addDataset(id, owner, data, body.length)); touched({ owner }); return made; });
}
export function list({ owner }, query) {
  const { limit, at, before } = pageIn(query), rows = tables().q.datasets.all({ owner, at, before, limit: limit + 1 });
  return { items: rows.slice(0, limit).map(showDataset), next: nextOf(rows, limit) };
}
const used = (owner, id) => tables().q.useDataset.run({ id, owner, endsAt: endsAt(owner) });
export function one({ owner }, id) {
  const { q, p } = tables(), row = datasetOf(owner, id);
  used(owner, id);
  return { ...showDataset(row), recipe: json(p.rows.get({ id })?.recipe), runs: q.countOfDataset.get({ dataset: id, owner }).runs };
}
/** Sends the pack as it came. */
export async function rows({ owner }, id, res) {
  datasetOf(owner, id);
  used(owner, id);
  if (!await send(res, 'rows', id, { packed: false })) throw notFound('This data set');
}
export function change({ owner }, id, body) {
  const { q, p } = tables(), row = datasetOf(owner, id), name = body.name === undefined ? row.name : named(body.name);
  let { bytes } = row;
  if (body.recipe !== undefined) {
    const recipe = recipeIn(body.recipe), before = p.rows.get({ id })?.recipe;
    bytes += (recipe?.length ?? 0) - (before?.length ?? 0);
    if (bytes > row.bytes) assertRoom(owner, null, bytes - row.bytes);
    p.setRecipe.run({ id, recipe });
  }
  q.setDataset.run({ id, owner, name, bytes: Math.max(0, bytes), at: Date.now(), endsAt: endsAt(owner) });
  touched({ owner });
  return one({ owner }, id);
}
/** With all runs on it and their models. */
export function remove({ owner }, id) {
  const { q } = tables();
  datasetOf(owner, id);
  const runs = q.idsOfDataset.all({ dataset: id, owner }).map((r) => r.id), gone = inOne(() => { const count = q.countOfDataset.get({ dataset: id, owner }); q.dropDataset.run({ id, owner }); return count; });
  letGoOfDeleted();
  touched({ owner, gone: runs });
  clearSoon();
  return gone;
}
export const MOST = LIMITS.packBytes + LIMITS.headBytes;
