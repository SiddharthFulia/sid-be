// Takes in one piece of a file (PUT /runs/:id/pieces/:pass/:part): is it wanted, is there a place, is it whole,
// and does it fit the run.

import { readAway, readBody, sizeFor } from './body.js';
import { lookAtPiece } from './check.js';
import { PIECES } from './config.js';
import { enter, unused, waitNow } from './door.js';
import { MlError, invalid } from './errors.js';

const notWanted = () => new MlError(409, 'NOT_WANTED', 'This piece is not needed right now.');
const SUM = /^[0-9a-f]{1,8}$/i;
const brokeOff = () => invalid('body', 'The request broke off on its way.');

/**
 * run: its line, answer: what the model needs of y ('none', 'number', 'class'). Gives { taken } or throws.
 * counted(bytes) is asked before the piece is read, with what comes over the line, and may throw.
 */
export async function takePiece(req, { window, run, pass, part, answer, counted }) {
  let place = null, size = 0, k = null;
  try {
    const asks = window?.asks(pass, part) ?? 'no';
    if (asks === 'have') { await readAway(req); return { taken: false, have: true }; }
    if (asks !== 'want') throw notWanted();
    const sum = req.get('x-piece-sum') ?? '';
    if (!SUM.test(sum)) throw invalid('sum', 'The checksum of the piece is missing.');
    const most = sizeFor(req, window.size);
    k = window.number(pass, part);
    if (window.coming.size >= PIECES.atOnce && !window.coming.has(k)) throw new MlError(503, 'BUSY', `${PIECES.atOnce} pieces at the same time are enough.`, { retryAfterMs: 1000 });
    // Whoever isn't at work and would wait long hears when to come back instead.
    const wait = window.atWork ? 0 : waitNow();
    if (wait > PIECES.waitMs) { window.keeps(k, Date.now() + wait); throw new MlError(503, 'BUSY', 'The server is very busy. Try it again in a moment.', { retryAfterMs: Math.ceil(wait) }); }
    counted(Number(req.headers['content-length']));
    place = window.reserve(pass, part, notWanted);
    const { one } = place;
    window.keeps(k);
    await enter(req, { bytes: most, window, one }, brokeOff);
    size = most;
    window.goes(k);
    const body = await readBody(req, most, { one });
    unused(size - body.length); size = 0;
    one.alive = () => true;                                            // all of it is here, the rest is up to the server
    window.keeps(k);
    const pack = await lookAtPiece(body, { sum: parseInt(sum, 16), run, pass, part, answer });
    if (!place.put(pack)) throw notWanted();
    return { taken: true };
  } catch (err) {
    const lost = place && !place.release();  // before the rest is read away: somebody else may need the place
    unused(size - (place?.one.came ?? 0));
    if (place && !lost && err.code === 'BUSY') window.keeps(k, Date.now() + err.more.retryAfterMs);      // the thread broke down, and the page sends it again
    if (err.code !== 'TOO_SLOW') await readAway(req);
    throw err;
  }
}
