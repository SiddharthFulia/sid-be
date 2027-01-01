// Takes in one piece of a file (PUT /runs/:id/pieces/:pass/:part): is it wanted, is there a place, is it whole,
// and does it fit the run.

import zlib from 'zlib';
import { readAway, readBody, sizeFor } from './body.js';
import { PIECES } from './config.js';
import { MlError, invalid } from './errors.js';
import { pieceIn } from './input.js';
import { checkNumbers, unpack } from './pack.js';

const notWanted = () => new MlError(409, 'NOT_WANTED', 'This piece is not needed right now.');
const SUM = /^[0-9a-f]{1,8}$/i;

/**
 * run: its line, answer: what the model needs of y ('none', 'number', 'class'). Gives { taken } or throws.
 * counted(bytes) is asked before the piece is read, with what comes over the line, and may throw.
 */
export async function takePiece(req, { window, run, pass, part, answer, counted }) {
  let place = null;
  try {
    const asks = window?.asks(pass, part) ?? 'no';
    if (asks === 'have') { await readAway(req); return { taken: false, have: true }; }
    if (asks !== 'want') throw notWanted();
    const sum = req.get('x-piece-sum') ?? '';
    if (!SUM.test(sum)) throw invalid('sum', 'The checksum of the piece is missing.');
    const size = sizeFor(req, window.size);
    if (window.coming.size >= PIECES.atOnce && !window.coming.has(window.number(pass, part))) throw new MlError(503, 'BUSY', `${PIECES.atOnce} pieces at the same time are enough.`, { retryAfterMs: 1000 });
    counted(Number(req.headers['content-length']));
    place = window.reserve(pass, part, notWanted);
    const body = await readBody(req, size, { one: place.one });
    if (zlib.crc32(body) !== parseInt(sum, 16)) throw new MlError(422, 'SUM', 'This piece was damaged on its way. Send it again.');
    const pack = unpack(body, { headBytes: PIECES.headBytes, rows: PIECES.rows, types: ['f32', 'f64'] });
    pieceIn(pack, run, pass, part, answer);
    checkNumbers(pack.X); if (pack.y) checkNumbers(pack.y);
    if (!place.put(body)) throw notWanted();
    return { taken: true };
  } catch (err) {
    place?.release();                        // before the rest is read away: somebody else may need the place
    if (err.code !== 'TOO_SLOW') await readAway(req);
    throw err;
  }
}
