// Data sets of visitors: the pack as it was sent, a name and a recipe.

import { clearSoon, addDataset, datasetOf, endsAt, inOne, showDataset } from './store.js';
import { assertRoom, takeBytes } from './limits.js';
import { LIMITS } from './config.js';
import { invalid, notFound } from './errors.js';
import { datasetIn, named, nextOf, pageIn, recipeIn } from './input.js';
import { letGoOfDeleted } from './line.js';
import { checkNumbers, unpack } from './pack.js';
import { tables } from './schema.js';

const json = (text) => (text ? JSON.parse(text) : null);

export function add({ owner, ip }, body) {
  const pack = unpack(body);
  if (pack.type === 'u8' && pack.head.columns?.some?.((c) => c?.missing)) throw invalid('type', 'Small whole numbers have no sign for a missing value.');
  checkNumbers(pack.X, { missing: true });
  const data = datasetIn(pack);
  assertRoom(owner, 'datasets', body.length);
  takeBytes(ip, body.length);
  return showDataset(addDataset(owner, data, body));
}
export function list({ owner }, query) {
  const { limit, at, before } = pageIn(query), rows = tables().q.datasets.all({ owner, at, before, limit: limit + 1 });
  return { items: rows.slice(0, limit).map(showDataset), next: nextOf(rows, limit) };
}
const used = (owner, id) => tables().q.useDataset.run({ id, owner, endsAt: endsAt(owner) });
export function one({ owner }, id) {
  const { q, p } = tables(), row = datasetOf(owner, id);
  used(owner, id);
  return { ...showDataset(row), recipe: json(p.rowsHead.get({ id })?.recipe), runs: q.countOfDataset.get({ dataset: id, owner }).runs };
}
export function rows({ owner }, id) {
  datasetOf(owner, id);
  used(owner, id);
  const kept = tables().p.rows.get({ id });
  if (!kept) throw notFound('This data set');
  return kept.body;
}
export function change({ owner }, id, body) {
  const { q, p } = tables(), row = datasetOf(owner, id), name = body.name === undefined ? row.name : named(body.name);
  let { bytes } = row;
  if (body.recipe !== undefined) {
    const recipe = recipeIn(body.recipe), before = p.rowsHead.get({ id })?.recipe;
    bytes += (recipe?.length ?? 0) - (before?.length ?? 0);
    if (bytes > row.bytes) assertRoom(owner, 'none', bytes - row.bytes);
    p.setRecipe.run({ id, recipe });
  }
  q.setDataset.run({ id, owner, name, bytes: Math.max(0, bytes), at: Date.now(), endsAt: endsAt(owner) });
  return one({ owner }, id);
}
/** With all runs on it and their models. */
export function remove({ owner }, id) {
  const { q } = tables();
  datasetOf(owner, id);
  const gone = inOne(() => { const count = q.countOfDataset.get({ dataset: id, owner }); q.dropDataset.run({ id, owner }); return count; });
  letGoOfDeleted();
  clearSoon();
  return gone;
}
export const MOST = LIMITS.packBytes + LIMITS.headBytes;
