// What happens here when an account goes. services/player asks, so nothing in here asks back there.

import fs from 'fs';
import logger from '../../helpers/logger.js';
import { db as accounts } from '../aiVideo/db.js';
import { accountOwner } from '../ml/account.js';
import { FILE } from './config.js';
import { accountsAfter, isOpen, marksOf, personOf, ready, runsOf, slugFor, textOf, write } from './store.js';
import { shownRun } from './mine.js';
import { unpack } from './pack.js';

let stmt = null;
const bornOf = (id) => { stmt ??= accounts.prepare('SELECT createdAt FROM player_accounts WHERE id = ?').pluck(); return stmt.get(id); };

/** Called in the step that deletes the account. That step can still fail, so a moment later it is looked at whether the account is really gone. */
export function forgetAccount(id) {
  setImmediate(async () => {
    try { if (bornOf(id) === undefined) await write('forget', { owner: accountOwner(id) }); } catch (err) { logger.warn('Algorithms: what belonged to an account goes with the next clean-up', err.code ?? err.message); }
  });
}
/** Accounts that are gone while this file still knows them: the process ended in between, or sid.db is an older copy. */
export async function forgetGone() {
  await ready();
  let gone = 0;
  for (let after = 'a:', some; (some = accountsAfter(after)).length; after = some.at(-1).who) {
    for (const { who, born } of some) if (bornOf(Number(who.slice(2))) !== born) { await write('forget', { owner: who }); gone += 1; }
    await new Promise(setImmediate);
  }
  return gone;
}
/** Has this account anything here? true as well when nobody can say right now. */
export const accountHasMarks = (id) => (isOpen() ? personOf({ owner: accountOwner(id), born: bornOf(id) }) !== undefined : fs.existsSync(FILE));

const when = (ms) => (ms ? new Date(ms).toISOString() : null);
/** Everything we keep of an account in this section, for its export. */
export function exportOf(account) {
  if (!isOpen()) return null;
  const p = personOf({ owner: accountOwner(account.id), born: account.createdAt });
  if (!p) return { questions: [], runs: [] };
  return {
    questions: marksOf(p.id).map((m) => ({ question: slugFor(m.question), starredAt: when(m.star), solvedAt: when(m.solved), lastRunAt: when(m.tried), runs: m.runs })),
    runs: runsOf(p.id).map((r) => { const { id, hasError, hasCode, at, slug, ...run } = shownRun(r); return { question: slug, ...run, at: when(at), code: unpack(textOf(p.id, r.code)), error: unpack(textOf(p.id, r.error)) }; }),
  };
}
