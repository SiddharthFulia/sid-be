// Whose something is, as the owner of the site sees it: the name of an account, or "guest".
//
// A person has a number for the addresses of the owner's routes. For an account it is the number of the account. A guest
// has none: theirs is a 'g' and the first 16 signs of the hash of their key. The hash is no way in, and the whole of it
// stays here all the same.

import { byNumber } from '../player/store.js';
import { MlError } from './errors.js';
import { ask } from './ownerTables.js';

const SIGNS = 16, END = '~';                                             // behind every sign of a hash
export const WHOSE = { from: 'SELECT owner FROM ml_room WHERE owner >= @from AND owner < @to LIMIT 2' };

export const numberOf = (owner) => (owner.startsWith('a:') ? owner.slice(2) : `g${owner.slice(2, 2 + SIGNS)}`);
/** { no, kind, name }, with the ID and the figure of an account. An account whose line is gone keeps its number. */
export function personOf(owner) {
  const no = numberOf(owner);
  if (!owner.startsWith('a:')) return { no, kind: 'guest', name: `Guest ${no.slice(1, 7)}` };
  let account = null;
  try { account = byNumber(Number(no)); } catch { /* the accounts are off right now: the number has to do */ }
  return { no, kind: 'account', name: account?.name ?? `Account ${no}`, id: account?.handle ?? null, figure: account?.figure ?? '' };
}
/** Puts the person into every line of a list, and takes the owner out. */
export function withPeople(rows, show) {
  const known = new Map();
  return rows.map(({ owner, ...row }) => {
    if (!known.has(owner)) known.set(owner, personOf(owner));
    return { ...show(row), person: known.get(owner) };
  });
}

const nobody = () => new MlError(404, 'NOT_FOUND', 'This person has nothing here any more.');
/** From a number to the owner as it stands in the tables. Only somebody who has something. */
export function ownerOf(no) {
  const text = String(no ?? '');
  const from = /^[1-9]\d{0,14}$/.test(text) ? `a:${text}` : /^g[0-9a-f]{16}$/.test(text) ? `k:${text.slice(1)}` : null;
  if (!from) throw nobody();
  const found = ask(WHOSE.from).all({ from, to: from + (text.startsWith('g') ? END : ' ') });
  if (found.length !== 1) throw nobody();                                // two with the same 16 signs: then rather nobody
  return found[0].owner;
}
/** Where the next page of the people goes on, without the whole hash in it. down: the order of the page. */
export const ownerAfter = (no, down) => (no.startsWith('g') ? `k:${no.slice(1)}${down ? '' : END}` : `a:${no}`);
