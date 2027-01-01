// Looking through the numbers of one piece of a file takes 1 to 8 ms (on GitHub's ARM machine), and meanwhile the API
// would answer nobody. With many people sending that adds up, so it happens in a thread. The bytes are handed over and back without a copy, and come back as they were.

import zlib from 'zlib';
import logger from '../../helpers/logger.js';
import { Side } from '../../helpers/side.js';
import { PIECES } from './config.js';
import { MlError } from './errors.js';
import { pieceIn } from './input.js';
import { checkNumbers, unpack } from './pack.js';

export const checking = new Side('../services/ml/check.js', { idle: 60_000, heap: 64, nice: 5 });
const SMALL = 128 * 1024;                                              // is looked through before a thread has heard of it
const sums = new WeakMap();

// ── In the thread, or here when it is small ─────────────────────

const LOOKS = {
  /** A piece: is it whole, and does it fit the run? */
  piece(body, { sum, run, pass, part, answer }) {
    if (zlib.crc32(body) !== sum) throw new MlError(422, 'SUM', 'This piece was damaged on its way. Send it again.');
    const pack = unpack(body, { headBytes: PIECES.headBytes, rows: PIECES.rows, types: ['f32', 'f64'] });
    pieceIn(pack, run, pass, part, answer);
    checkNumbers(pack.X); if (pack.y) checkNumbers(pack.y);
  },
  /** A whole table. Only its numbers: a pack that can't be read is refused by whoever takes it apart afterwards. */
  table(body, { missing }) {
    let pack;
    try { pack = unpack(body); } catch { return; }
    checkNumbers(pack.X, { missing }); if (pack.y && !missing) checkNumbers(pack.y);
  },
};
/** The job of the thread: { body, wrong }. What is wrong is no error there, because an error loses its class on the way. */
export function look(what, sent, more) {
  const body = Buffer.from(sent.buffer, sent.byteOffset, sent.byteLength);      // what was a Buffer arrives as plain bytes
  let wrong = null;
  try { LOOKS[what](body, more); } catch (err) { if (!(err instanceof MlError)) throw err; wrong = [err.status, err.code, err.message, err.more]; }
  return { body: body.byteLength === body.buffer.byteLength ? body : Uint8Array.prototype.slice.call(body), wrong };
}

// ── Here ────────────────────────────────────────────────────────

/** Gives the same bytes again. Whoever calls this has to go on with those: the ones that were given are gone. */
async function looked(what, body, more) {
  if (body.length < SMALL) { LOOKS[what](body, more); return body; }
  const mine = body.buffer.byteLength - body.length < body.length ? body : Buffer.from(body);      // never the buffer of somebody else
  let back;
  try { back = await checking.run('look', [what, mine, more], { give: [mine.buffer], longest: PIECES.lookMs }); } catch (err) {
    logger.error(`Machine learning: the numbers could not be looked at, ${err.code ?? err.name}`);
    throw new MlError(503, 'BUSY', 'The server is very busy. Try it again in a moment.', { retryAfterMs: 2000 });
  }
  if (back.wrong) throw new MlError(...back.wrong);
  return Buffer.from(back.body.buffer, back.body.byteOffset, back.body.byteLength);
}
export async function lookAtPiece(body, { sum, run, pass, part, answer }) {
  const { parts, columns, rows, classes } = run, same = await looked('piece', body, { sum, run: { parts, columns, rows, classes }, pass, part, answer });
  sums.set(same, sum.toString(16).padStart(8, '0'));
  return same;
}
export const lookAtTable = (body, { missing = false } = {}) => looked('table', body, { missing });
/** The checksum of a piece. Known since it came, and its bytes never change. */
export const sumOf = (pack) => sums.get(pack) ?? zlib.crc32(pack).toString(16).padStart(8, '0');
