// An order for a job, out of a request. Only what is written down in here gets further: known words,
// or a key that the script itself has given out. The script checks all of it once more.

import { ITEMS, PROGRAMS } from './items.js';

const KEY = /^[0-9a-f]{24}$/;
const CLEAN = new Set(ITEMS.map((i) => i.id)), RESTART = new Set([...PROGRAMS, 'all']);
const wrong = (message) => Object.assign(new Error(message), { status: 400, code: 'VALIDATION' });

const KINDS = {
  clean: (ids) => { if (!ids.length || !ids.every((i) => CLEAN.has(i))) throw wrong('Pick what should be cleaned.'); },
  restart: (ids) => { if (ids.length !== 1 || !RESTART.has(ids[0])) throw wrong('Pick one program, or all of them.'); },
  trash: (ids) => { if (ids.length !== 1 || !KEY.test(ids[0])) throw wrong('Pick one thing of the list.'); },
  untrash: (ids) => { if (ids.length !== 1 || !KEY.test(ids[0])) throw wrong('Pick one thing of the list.'); },
  'empty-trash': (ids) => { if (ids.length) throw wrong('That order could not be read.'); },
  deploy: (ids) => { if (ids.length) throw wrong('That order could not be read.'); },
};

/** { kind, ids, args }: `args` is the order for the script. */
export function orderIn(body) {
  const { kind, ids = [], again = false, mode = 'normal' } = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  if (typeof kind !== 'string' || !Object.hasOwn(KINDS, kind)) throw wrong('That is not something this page can do.');
  if (!Array.isArray(ids) || ids.length > CLEAN.size || !ids.every((i) => typeof i === 'string' && i.length <= 40) || new Set(ids).size !== ids.length) throw wrong('That order could not be read.');
  if (typeof again !== 'boolean') throw wrong('That order could not be read.');
  if (!['normal', 'force'].includes(mode)) throw wrong('That order could not be read.');
  KINDS[kind](ids);
  if (mode === 'force') throw wrong('This server can only restart the normal way so far: what is at work gets a few seconds to finish.');
  return { kind, ids, args: [kind, ...ids, ...(kind === 'deploy' && again ? ['again'] : [])] };
}
