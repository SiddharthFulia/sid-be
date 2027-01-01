// An order for a job, out of a request. Only what is written down in here gets further: known words,
// or a key that the script itself has given out. The script checks all of it once more.

import { ITEMS, PROGRAMS } from './items.js';
import { ORDERS, TOOL } from './judge.js';

const KEY = /^[0-9a-f]{24}$/;
const CLEAN = new Set(ITEMS.map((i) => i.id)), RESTART = new Set([...PROGRAMS, 'all']);
const MOST = 40;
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

/** { kind, ids, args }: `args` is the order for the script. */
export function orderIn(body) {
  const { kind, ids = [], again = false, mode = 'normal' } = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  if (typeof kind !== 'string' || !Object.hasOwn(KINDS, kind)) throw wrong('That is not something this page can do.');
  if (!Array.isArray(ids) || ids.length > MOST || !ids.every((i) => typeof i === 'string' && i.length <= 40) || new Set(ids).size !== ids.length) throw wrong('That order could not be read.');
  if (typeof again !== 'boolean') throw wrong('That order could not be read.');
  if (!['normal', 'force'].includes(mode)) throw wrong('That order could not be read.');
  KINDS[kind](ids);
  if (mode === 'force' && kind !== 'restart') throw wrong('Only a restart can be forced.');
  return { kind, ids, mode, args: [kind, ...ids, ...(kind === 'deploy' && again ? ['again'] : []), ...(mode === 'force' ? ['force'] : [])] };
}
