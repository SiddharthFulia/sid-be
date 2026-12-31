// How much of what visitors send may be in memory at one moment. The limits per visitor count
// requests in an hour. Sixty recordings of 50 MB in the same second are within them, and
// took 2.6 GB. So a large body asks here before it is read, and gives back when it is answered.
// Small ones pass uncounted: nobody's camera or chat waits for the films of others.

import { refuse, drain } from '../../helpers/refuse.js';
import { ipHash } from '../swarm/workspace.js';

const MB = 1024 * 1024;
export const AT_ONCE = { visitor: 100 * MB, all: 200 * MB, uncounted: MB / 2 };

const held = new Map();                     // address -> bytes
let total = 0;
export const heldNow = () => total;

function give(who, bytes) {
  const left = held.get(who) - bytes;
  if (left > 0) held.set(who, left); else held.delete(who);
  total -= bytes;
}

/** What this body can grow to. Only a length that was announced and isn't packed says so; anything else counts in full. */
const sizeOf = (req, limit) => {
  const said = req.headers['content-encoding'] ? NaN : Number(req.headers['content-length']);
  return Number.isFinite(said) ? said : limit;
};

/** A step before a parser with this `limit`. */
export const holdMemory = (limit) => async function countMemory(req, res, next) {
  const bytes = sizeOf(req, limit);
  if (bytes <= AT_ONCE.uncounted) return next();
  if (bytes > limit) return next();         // the parser refuses it unread, in its own words
  const who = ipHash(req), mine = (held.get(who) ?? 0) + bytes;
  if (mine > AT_ONCE.visitor || total + bytes > AT_ONCE.all) {
    await drain(req);
    const why = mine > AT_ONCE.visitor ? 'Too many large files at the same time' : 'Many large files are arriving right now';
    return refuse(res, 429, 'BUSY', `${why}. Try again in a minute.`, { retryAfterMs: 60_000 });
  }
  held.set(who, mine);
  total += bytes;
  res.once('close', () => give(who, bytes));
  return next();
};
