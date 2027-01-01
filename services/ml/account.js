// What an account takes with it: the work of a guest when somebody joins or logs in, and everything when the
// account is deleted. services/player asks here, so nothing in here asks back there.

import logger from '../../helpers/logger.js';
import { LIMITS } from './config.js';
import { available, lines, tables } from './schema.js';
import { clearSoon, endsAt, inOne, kindOf, roomOf } from './store.js';

export const accountOwner = (id) => `a:${id}`;
const WHAT = ['datasets', 'runs', 'models'];
const hooks = { moved: [], gone: [], left: [] };
/** moved(from, to): work changed hands. gone(): lines were deleted from outside. left(owner): nobody asks with that name any more, because its browser logged in or its account was deleted. For line.js and live.js. */
export const onWork = (what, hear) => { hooks[what].push(hear); };
/** This browser has logged in: what listens with its key has to ask again. */
export const keyLeft = (owner) => { for (const hear of hooks.left) hear(owner); };

/** What a guest has: { datasets, runs, models, bytes }, or null. */
export function workOf(owner) { const r = roomOf(owner); return WHAT.some((w) => r[w]) ? { datasets: r.datasets, runs: r.runs, models: r.models, bytes: r.bytes } : null; }

/** All of it or nothing. null when nothing stays behind, else what does because the account has no room for it. */
export function bringWork(from, to) {
  if (from === to || !workOf(from)) return null;
  const kind = kindOf(to);
  const left = inOne(() => {
    const { q } = tables(), guest = workOf(from), mine = roomOf(to);
    if (!guest) return null;
    if (mine.bytes + guest.bytes > LIMITS.bytes[kind] || WHAT.some((w) => mine[w] + guest[w] > LIMITS[w][kind])) return guest;
    const given = { owner: from, to, endsAt: endsAt(to) };
    q.giveDatasets.run(given); q.giveRuns.run(given); q.giveModels.run({ owner: from, to });
    return null;
  });
  if (!left) for (const hear of hooks.moved) hear(from, to);
  return left;
}

/** Is there anything of this account? For the accounts that nobody ever used. */
export const accountHasWork = (id) => !!lines()?.room.get({ owner: accountOwner(id) });
/**
 * Everything of an account, in the transaction that deletes the account: after that nobody can reach it. The numbers
 * themselves go right after (schema.js). Without the tables there is nothing.
 */
export function forgetAccount(id) {
  const q = lines(), owner = accountOwner(id);
  setImmediate(() => { for (const hear of hooks.left) hear(owner); });
  if (!q?.room.get({ owner })) return;
  q.dropRunsOf.run({ owner });
  q.dropDatasetsOf.run({ owner });
  setImmediate(() => { clearSoon(); for (const hear of hooks.gone) hear(); });
}
export function exportOf(id) {
  if (!available()) return null;
  const { q } = tables(), all = { owner: accountOwner(id), at: Number.MAX_SAFE_INTEGER, before: '', limit: 1000, status: null }, json = (t) => { try { return JSON.parse(t); } catch { return null; } };
  const when = (ms) => (ms ? new Date(ms).toISOString() : null);
  try {
    return {
      dataSets: q.datasets.all(all).map((d) => ({ name: d.name, rows: d.rows, columns: d.columns, bytes: d.bytes, savedAt: when(d.createdAt) })),
      runs: q.runs.all(all).map((r) => ({ name: r.name, model: r.model, way: r.way, settings: json(r.params), rows: r.rows, columns: r.columns, status: r.status, scores: json(r.scores), startedAt: when(r.createdAt) })),
      models: q.models.all(all).map((m) => ({ name: m.name, model: m.model, bytes: m.bytes, savedAt: when(m.createdAt) })),
    };
  } catch (err) { logger.warn('The machine learning work of an account could not be read for its export', err.code ?? err.message); return null; }
}
