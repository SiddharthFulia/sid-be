// Reads the bytes of one request into one buffer of a size that is known before. However the body is cut up, and
// whatever a packed one grows to, it can't take more than that: no list of parts is ever kept.

import zlib from 'zlib';
import { drain } from '../../helpers/refuse.js';
import { MB, PIECES } from './config.js';
import { MlError, invalid } from './errors.js';

const tooLarge = (most) => new MlError(413, 'TOO_LARGE', `That is too much at once. ${Math.max(1, Math.round(most / MB))} MB is the most.`);
const SLOW = () => new MlError(408, 'TOO_SLOW', 'This took too long to arrive. Try it again.');
export const isPacked = (req) => /^gzip$/i.test(req.headers['content-encoding'] ?? '');

/** The size that has to be there before the first byte, or a refusal. A body without its length is none of ours: the page always says it. */
export function sizeFor(req, most) {
  const said = Number(req.headers['content-length']);
  if (!Number.isInteger(said) || said < 1) throw new MlError(411, 'VALIDATION', 'The length of the body is missing.');
  const how = req.headers['content-encoding'];
  if (how && !isPacked(req) && !/^identity$/i.test(how)) throw invalid('encoding', 'The body may be packed with gzip, and with nothing else.');
  if (said > most) throw tooLarge(most);
  return isPacked(req) ? most : said;
}

/** most: what sizeFor() gave. one (optional): gets alive(), end(error), and came of said bytes since from, for whoever gave this body a place. */
export function readBody(req, most, { one = {}, endMs = PIECES.endMs } = {}) {
  return new Promise((resolve, reject) => {
    const packed = isPacked(req), from = packed ? req.pipe(zlib.createGunzip({ chunkSize: 128 * 1024 })) : req, into = Buffer.allocUnsafeSlow(most), begun = Date.now(), said = Number(req.headers['content-length']) || Infinity;
    Object.assign(one, { said, from: begun });
    let size = 0, came = 0, over = false; const last = { bytes: 0, at: begun };
    const done = (err) => {
      if (over) return;
      over = true;
      clearInterval(timer);
      req.off('data', count); req.off('error', cut); req.off('close', cut); from.off('data', take); from.off('end', finish);
      if (packed) { req.unpipe(from); from.on('error', () => {}); from.destroy(); }
      // What was packed gets a buffer of its own size, unless it nearly fills this one.
      if (err) reject(err); else resolve(size > most * 0.9 ? into.subarray(0, size) : Buffer.from(into.subarray(0, size)));
    };
    const cut = () => { if (!req.readableEnded) done(new MlError(400, 'VALIDATION', 'The request broke off on its way.')); };      // unpacking may end after the request
    const count = (chunk) => { came += chunk.length; one.came = came; if (came > most) done(tooLarge(most)); };
    const take = (chunk) => { if (size + chunk.length > most) { done(tooLarge(most)); return; } chunk.copy(into, size); size += chunk.length; };
    const finish = () => done();
    // Somebody slow is allowed, somebody silent is not.
    const timer = setInterval(() => {
      if (came >= said) return undefined;                               // all of it is here, and only the unpacking takes its time
      const now = Date.now();
      if (now - begun > endMs) return done(SLOW());
      if (from.writableNeedDrain) { Object.assign(last, { bytes: came, at: now }); return undefined; }      // it waits for the unpacking, not the other way round
      if (now - last.at < PIECES.stillMs) return undefined;
      if (came - last.bytes < PIECES.stillBytes) return done(SLOW());
      Object.assign(last, { bytes: came, at: now });
      return undefined;
    }, Math.min(500, PIECES.stillMs / 4));
    one.alive = () => !over && (came > 0 || Date.now() - begun < PIECES.stillMs);
    one.end = (err) => done(err);
    req.on('data', count); req.once('error', cut); req.once('close', cut);
    from.on('data', take); from.once('end', finish);
    if (packed) from.once('error', () => done(invalid('body', 'The body is not packed as it says.')));
  });
}

/** The rest of a body nobody needs is read away for a moment, so that the browser sees the answer. One without a length isn't from a browser: its connection is closed (controllers/ml). */
export const readAway = (req) => (req.readableEnded || req.destroyed || !req.headers['content-length'] ? Promise.resolve()
  : Promise.race([drain(req), new Promise((r) => { setTimeout(r, 5000).unref(); })]));
