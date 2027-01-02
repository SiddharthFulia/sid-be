// An order for a job, out of a request. Only what is written down in here gets further: known words,
// or a key that the script itself has given out. The script checks all of it once more.

import { ITEMS, PROGRAMS } from './items.js';
import { ORDERS, TOOL } from './judge.js';

const KEY = /^[0-9a-f]{24}$/;
const CLEAN = new Set(ITEMS.map((i) => i.id)), RESTART = new Set([...PROGRAMS, 'all']);
const MOST = 40, TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,3})?Z$/;
const ADVICE = { remove: 'remove', fine: 'fine', look: 'look', keep: 'look' };
const unread = () => wrong('That order could not be read.');
const timeOf = (t) => { if (t === undefined || t === null) return null; if (typeof t !== 'string' || !TIME.test(t) || Number.isNaN(Date.parse(t))) throw unread(); return Math.floor(Date.parse(t) / 1000); };
const wrong = (message) => Object.assign(new Error(message), { status: 400, code: 'VALIDATION' });

const KINDS = {
  clean: (ids) => { if (!ids.length || !ids.every((i) => CLEAN.has(i))) throw wrong('Pick what should be cleaned.'); },
  restart: (ids) => { if (ids.length !== 1 || !RESTART.has(ids[0])) throw wrong('Pick one program, or all of them.'); },
  trash: (ids) => { if (ids.length !== 1 || !KEY.test(ids[0])) throw wrong('Pick one thing of the list.'); },
  untrash: (ids) => { if (ids.length !== 1 || !KEY.test(ids[0])) throw wrong('Pick one thing of the list.'); },
  'empty-trash': (ids) => { if (ids.length) throw wrong('That order could not be read.'); },
  deploy: (ids) => { if (ids.length) throw wrong('That order could not be read.'); },
  // Which words are tools knows the script, and it refuses all others.
  judge: ([order, ...sets]) => { if (!ORDERS.includes(order) || (sets.length && !['plan', 'install'].includes(order)) || !sets.every((i) => TOOL.test(i))) throw wrong('That is not something the room for programs knows.'); },
};

/**
 * What goes, with what the page has shown of it: `<id>:<advice>:<second>`. From that second on a use is news to whoever
 * pressed: right after the last use on show, and when that wasn't known, when the look began that is on show. The server
 * keeps none of this, so it holds after a restart too. Who can't say what was shown has to look again first.
 */
function shownOf(ids, { lookedAt, shown }) {
  const at = timeOf(lookedAt), list = shown ?? {};
  if (at > Date.now() / 1000 + 60 || typeof list !== 'object' || Array.isArray(list) || Object.keys(list).length > MOST) throw unread();
  return ids.map((id) => {
    const one = (Object.hasOwn(list, id) ? list[id] : null) ?? {}, { verdict = null } = one, used = timeOf(one.lastUsedAt);
    if (typeof one !== 'object' || (verdict !== null && !Object.hasOwn(ADVICE, verdict))) throw unread();
    const since = used && used * 1000 <= Date.now() ? used + 1 : at;      // a file may say a time that is still to come
    if (!since) throw Object.assign(wrong('This page does not say what it has shown. Load it again, then press again.'), { code: 'OLD_LOOK' });
    return `${id}:${shown ? ADVICE[verdict] ?? 'none' : 'any'}:${since}${shown && !used ? ':unknown' : ''}`;
  });
}
// The trash goes as a whole, however many things are in it, so there only the time of its list counts.
const DELETES = { clean: shownOf, trash: shownOf, 'empty-trash': (ids, { lookedAt }) => shownOf(['all'], { lookedAt }) };

/** { kind, ids, args }: `args` is the order for the script. */
export function orderIn(body) {
  const { kind, ids = [], again = false, mode = 'normal' } = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  if (typeof kind !== 'string' || !Object.hasOwn(KINDS, kind)) throw wrong('That is not something this page can do.');
  if (!Array.isArray(ids) || ids.length > MOST || !ids.every((i) => typeof i === 'string' && i.length <= 40) || new Set(ids).size !== ids.length) throw wrong('That order could not be read.');
  if (typeof again !== 'boolean') throw wrong('That order could not be read.');
  if (!['normal', 'force'].includes(mode)) throw wrong('That order could not be read.');
  KINDS[kind](ids);
  if (mode === 'force' && kind !== 'restart') throw wrong('Only a restart can be forced.');
  return { kind, ids, mode, args: [kind, ...(Object.hasOwn(DELETES, kind) ? DELETES[kind](ids, body) : ids), ...(kind === 'deploy' && again ? ['again'] : []), ...(mode === 'force' ? ['force'] : [])] };
}
