// What nobody on the server uses, and so what the settings recommend to remove. `scripts/care.sh advice`
// looks for it: a process of its own with the lowest priority, one at a time, at most every ten minutes
// whoever asks. Nobody waits for it. An answer has what was found last, and says so while a new look
// is under way. When the API ends, the look ends with it.
//
//   advice of a thing    { verdict, why, usedBy, lastUsedAt, regrows }, or null: nothing of the kind is
//                        there, or nobody has looked yet
//     verdict            remove   nothing uses it, and that was looked at
//                        fine     it can go without harm, and programs fill it again
//                        look     nothing was found that uses it, but that isn't certain
//                        keep     something uses it, and it can't be cleaned
//   advice of the whole  { ids, bytes, locked: { ids, bytes }, lookedAt, looking }
//     lookedAt           when that look began: what was used later may not be on the page yet
//
// What is recommended here is only words: before something goes, the script looks at all of it again, and compares it
// with what the page says it has shown (input.js).

import logger from '../../helpers/logger.js';
import { wrap } from '../editor/ffmpeg.js';
import { atWork } from './jobs.js';
import { ask } from './script.js';

const FRESH = 10 * 60_000, AGAIN = 20_000, LONGEST = 170_000, WORTH = 1024 * 1024;
export const NO_RIGHTS = 'This needs administrator rights, and the server does not give them to the site.';
const NOT_YET = 'It was not looked at yet.';

let seen = null;                                           // the last whole look: { at, items, home }
let looking = null, tried = 0, stale = false, turn = 0, failed = false;
const gone = new Set();                                    // a job was about it since that look, so what that said is old

// The system tells the first process of the look when the API has ended, however that was. `timeout` is the one
// that hands it on to all the others, so it may not be killed at once as `wrap` would do it.
const LAST = () => (process.platform === 'linux' ? [...wrap(19).map((w) => (w === 'KILL' ? 'TERM' : w)), 'timeout', '-k', '5', String(LONGEST / 1000)] : wrap(19));

/** Begins a new look when the last one is old. Returns at once. */
function begin() {
  if (looking || Date.now() - tried < AGAIN || (seen && !stale && Date.now() - seen.at < FRESH)) return;
  const mine = turn;
  tried = Date.now();
  looking = (async () => {
    if (await atWork()) return;                            // the job itself uses what would be looked at
    const at = Date.now(), said = await ask(['advice'], { timeout: LONGEST + 10_000, before: LAST() });
    if (mine !== turn) { tried = 0; return; }              // a job has changed something meanwhile
    seen = { at, items: new Map(said.items.map((i) => [i.id, i])), home: new Map(said.home.map((i) => [i.key, i.lastUsedAt])) };
    stale = failed = false;
    gone.clear();
  })().catch((err) => { failed = true; logger.warn(`[care] what nobody uses: ${err.message}`); }).finally(() => { looking = null; });
}

/** After a job. What it was about is no longer recommended, the rest stays until the next look has ended. */
export function changed(ids = []) {
  turn += 1; stale = true; tried = 0;
  for (const id of ids) gone.add(id);
}

const IN_USE = /( right now\.| so (it|they) stays?\.| is used\.)$/;
/** What the script says of a thing in the home folder that somebody names, has open or has hung in. */
const HELD = /( right now| names it| leads to it| hung in(| there)| as a disk| second place too)\.$/;
const keepOf = (why, used = IN_USE) => ({ verdict: /could not be/.test(why) || !used.test(why) ? 'look' : 'keep', why, usedBy: [], lastUsedAt: null, regrows: false });

/** Puts what was found beside what is so right now: { id, sizeBytes, can, why, … } gets its advice. */
function advised(item) {
  const found = gone.has(item.id) ? null : seen?.items.get(item.id) ?? null, { advice = null } = found ?? {};
  // Only the long look knows these at all.
  if (item.why === NOT_YET) {
    if (!found) return { ...item, advice: null };
    return { ...item, sizeBytes: found.bytes, can: found.can, why: found.why, advice };
  }
  if (item.sizeBytes === null && item.can && found?.bytes) return advised({ ...item, sizeBytes: found.bytes });
  if (item.sizeBytes === 0) return { ...item, advice: null };
  if (item.can) {
    // Nobody will know more soon, and that is no reason to keep everything: whoever presses has to know it.
    if (failed && !seen) return { ...item, advice: keepOf('What uses it could not be looked at.') };
    if (advice?.verdict !== 'keep') return { ...item, advice };
    stale = true;                                          // it is free again: nobody knows more until the next look
    return { ...item, advice: null };
  }
  if (item.why === NO_RIGHTS) return { ...item, advice: advice?.verdict === 'keep' ? null : advice };
  return { ...item, advice: advice && !IN_USE.test(item.why) ? { ...advice, verdict: 'look', why: item.why } : { ...keepOf(item.why), usedBy: advice?.verdict === 'keep' ? advice.usedBy : [], lastUsedAt: advice?.lastUsedAt ?? null, regrows: advice?.regrows ?? false } };
}

const sum = (items) => ({ ids: items.map((i) => i.id), bytes: items.reduce((n, i) => n + i.sizeBytes, 0) });

/** The things with their advice, and what is recommended together. */
export function advise(items) {
  const all = items.map(advised);
  begin();
  const good = all.filter((i) => ['remove', 'fine'].includes(i.advice?.verdict) && i.sizeBytes > WORTH);
  return { items: all, advice: { ...sum(good.filter((i) => i.can)), locked: sum(good.filter((i) => !i.can && i.why === NO_RIGHTS)), lookedAt: seen && new Date(seen.at).toISOString(), looking: !!looking } };
}

const dayOf = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
/** The things of the home folder. Nobody can load them again, so none of them is ever recommended. */
export function adviseHome({ items, ...rest }) {
  begin();
  return {
    ...rest,
    items: items.map((i) => {
      const lastUsedAt = gone.has(i.key) ? null : seen?.home.get(i.key) ?? null;
      if (!i.can) return { ...i, advice: { ...keepOf(i.why, HELD), usedBy: /^(?!A |The )([\w.+-]+) uses it right now\.$/.exec(i.why)?.slice(1) ?? [], lastUsedAt } };
      const recent = lastUsedAt && Date.now() - Date.parse(lastUsedAt) < 30 * 86_400_000;
      const why = !lastUsedAt ? 'Nothing on the server uses it. Only you know if you still need it.'
        : recent ? `Nothing on the server uses it right now, but it was opened or changed on ${dayOf(lastUsedAt)}.`
          : `Nothing on the server uses it. The last sign of use is from ${dayOf(lastUsedAt)}.`;
      return { ...i, advice: { verdict: 'look', why, usedBy: [], lastUsedAt, regrows: false } };
    }),
  };
}

/** For the tests: nothing was ever looked at. */
export async function startOver() { await looking; seen = null; stale = failed = false; tried = 0; turn += 1; gone.clear(); }
