// The way from our own judge into the tables. services/judge calls this once for each run that is over, also when nobody
// listens any more, and again until it has worked: the same runId changes nothing the second time.

import { byNumber } from '../player/store.js';
import { idFor, ready } from './store.js';
import { keepRun, readRun } from './mine.js';

const FINE = new Set(['right', 'ok', 'passed', 'skipped', 'unknown']);

/** Gives { id }: of the run as the person finds it in their history. null when there is nobody or nothing to write it down for. */
export async function keep({ runId, owner, ip, slug, kind, lang, version, result, code }) {
  await ready();
  const account = owner.startsWith('a:') ? byNumber(Number(owner.slice(2))) : null;
  if (account === undefined || idFor(slug) === null) return { id: null };
  const wrong = result.tests?.find((t) => t.status && !FINE.has(t.status)) ?? null;
  const run = readRun({ ...result, kind, lang, version, code, error: result.error ?? wrong?.fault ?? null, failed: result.failed ?? (wrong && { name: wrong.name, group: wrong.group }) });
  const { id } = await keepRun({ owner, born: account?.createdAt ?? null, ip }, slug, run, { by: 'judge', runId });
  return { id };
}
