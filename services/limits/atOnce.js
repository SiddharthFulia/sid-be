// How much of what visitors send may be in memory at one moment. The limits per visitor count
// requests in an hour. Sixty recordings of 50 MB in the same second are within them, and
// took 2.6 GB. So a large body asks here before it is read, and gives back when it is answered.
// Small ones pass uncounted: nobody's camera or chat waits for the films of others.
//
// Of the really large ones that come as JSON, two are under way at a time and one of each visitor. While one is read and passed on it is
// in memory about three times over, and PM2 restarts the API at 1 GB. The others wait unread, in line, but only for a
// moment: somebody with a slow connection can't keep the next one waiting for longer than that. Nobody reads from those
// in line, so that one of them has left is only noticed when the turn comes, and until then counts.

import { refuse, drain } from '../../helpers/refuse.js';
import { ipHash } from '../swarm/workspace.js';

const MB = 1024 * 1024;
export const AT_ONCE = { visitor: 100 * MB, all: 200 * MB, uncounted: MB / 2, large: 8 * MB, together: 2, waitMs: 10_000 };

const held = new Map();                     // address -> bytes
let total = 0;
export const heldNow = () => total;

function give(who, bytes) {
  const left = held.get(who) - bytes;
  if (left > 0) held.set(who, left); else held.delete(who);
  total -= bytes;
}

const line = [];                            // { who, go }, whoever came first in front
const underWay = new Map();                 // address -> how many
let many = 0;
export const inLine = () => line.length;

function next() {
  for (const one of [...line]) if (many < AT_ONCE.together && !underWay.has(one.who)) one.go();
}
/** Until this one may go on: true. False when its visitor has left. */
const turn = (who, res) => new Promise((done) => {
  let begun = false;
  const leave = () => { clearTimeout(timer); const at = line.indexOf(one); if (at >= 0) line.splice(at, 1); };
  const one = { who, go() { leave(); begun = true; many += 1; underWay.set(who, (underWay.get(who) ?? 0) + 1); done(true); } };
  const timer = setTimeout(one.go, AT_ONCE.waitMs);
  res.once('close', () => {
    leave();
    if (begun) { many -= 1; if (underWay.get(who) > 1) underWay.set(who, underWay.get(who) - 1); else underWay.delete(who); }
    done(false);
    next();
  });
  line.push(one);
  next();
});

/** What this body can grow to. Only a length that was announced and isn't packed says so; anything else counts in full. */
const sizeOf = (req, limit) => {
  const said = req.headers['content-encoding'] ? NaN : Number(req.headers['content-length']);
  return Number.isFinite(said) ? said : limit;
};

/** A step before a parser with this `limit`. `line`: the really large ones go two at a time. */
export const holdMemory = (limit, { line: waits = false } = {}) => async function countMemory(req, res, next) {
  const bytes = sizeOf(req, limit);
  if (bytes <= AT_ONCE.uncounted) return next();
  if (bytes > limit) return next();         // the parser refuses it unread, in its own words
  if (req.socket.destroyed) return undefined;     // nobody is there any more, and nobody would give back
  const who = ipHash(req), mine = (held.get(who) ?? 0) + bytes;
  if (mine > AT_ONCE.visitor || total + bytes > AT_ONCE.all) {
    await drain(req);
    const why = mine > AT_ONCE.visitor ? 'Too many large files at the same time' : 'Many large files are arriving right now';
    return refuse(res, 429, 'BUSY', `${why}. Try again in a minute.`, { retryAfterMs: 60_000 });
  }
  held.set(who, mine);
  total += bytes;
  res.once('close', () => give(who, bytes));
  if (waits && bytes > AT_ONCE.large && !await turn(who, res)) return undefined;
  return next();
};
