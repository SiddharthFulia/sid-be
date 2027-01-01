// The pieces of everybody together come in no faster than PIECES.perSecond, so that they never take more than a part of
// the processor from the rest of the API. A piece that is too early waits here before its first byte is read, and nothing
// of it is in memory until then. Runs at work go first, because their slot stands still without a piece. But one time in
// four it is whoever waits longest, or the next ones in line would never get theirs.
//
// What a piece waits here is the server's own doing: window.js counts it, and nobody is late or slow because of it.

import { PIECES } from './config.js';

const SPARE = 50;                                                      // ms. A timer that comes late costs nothing
const line = [];
let free = 0, timer = null, turns = 0;                                 // free: when everything that was let in so far is through
const msFor = (bytes) => (bytes / PIECES.perSecond) * 1000;

function open() {
  clearTimeout(timer); timer = null;
  for (let now; line.length; ) {
    now = Date.now();
    if (free > now) { timer = setTimeout(open, free - now); return; }
    turns += 1;
    const at = turns % 4 ? line.findIndex((one) => one.window.atWork) : 0, [one] = line.splice(Math.max(0, at), 1);
    free = Math.max(free, now - SPARE) + msFor(one.bytes);
    one.go();
  }
}

/** How long somebody would wait who came now, in ms. */
export const waitNow = () => Math.max(0, free - Date.now()) + msFor(line.reduce((n, one) => n + one.bytes, 0));

/** Resolves when this piece may come in. place: the one of window.reserve(). When it is lost meanwhile, or the connection, this rejects. */
export function enter(req, { bytes, window, one }, brokeOff) {
  return new Promise((resolve, reject) => {
    const done = () => { req.off('close', cut); one.end = () => {}; };
    const it = { bytes, window, go() { done(); resolve(); } }, leave = (err) => { const at = line.indexOf(it); if (at < 0) return; line.splice(at, 1); done(); reject(err); };
    const cut = () => leave(brokeOff());
    if (req.destroyed) { reject(brokeOff()); return; }
    one.end = leave;
    req.once('close', cut);
    line.push(it);
    open();
  });
}
/** So much of what was let in didn't come after all. */
export function unused(bytes) { if (bytes > 0) { free -= msFor(bytes); open(); } }
