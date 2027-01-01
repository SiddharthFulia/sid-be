// Large bodies. To read 50 MB of JSON takes a fifth of a second, and nobody else is answered meanwhile. So only the
// pieces are gathered here, as they come, and a thread puts them together, looks at the brackets and reads the JSON.
//
// Files that came as a data address (base64) are unpacked there too. Where a route says `files`, its controller gets a
// SentFile for every long text and hands it on to services/aiVideo/cloudinaryStore.js, which takes either.

import zlib from 'node:zlib';
import { Side } from '../../helpers/side.js';

export const reading = new Side('../services/limits/parse.js', { idle: 15_000, heap: 512 });

/** From here on a thread reads it. Below that it takes 2 ms. */
export const LARGE_FROM = 512 * 1024;
const PIECE = 1024 * 1024;
const wrong = (status, type, message = type) => Object.assign(new Error(message), { status, type });

/** What lay in a data address. `chars`: how long the text was. `bytes` is missing when it was none: then `wrong` says why. */
export class SentFile {
  constructor({ header, bytes, chars, wrong: why }) { Object.assign(this, { header, chars, wrong: why, bytes: bytes && Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength) }); }
}
/** A file in either form, and of such a kind: isFile(dataUrl, 'data:image/'). */
export const isFile = (value, start = 'data:') => (value instanceof SentFile ? `data:${value.header}`.startsWith(start) && !value.wrong?.startsWith('Expected') : typeof value === 'string' && value.startsWith(start));

/** { header, bytes }: what both forms hold. */
export function fileOf(value) {
  if (value instanceof SentFile) { if (value.wrong) throw new Error(value.wrong); return value; }
  if (!value || typeof value !== 'string' || !value.startsWith('data:')) throw new Error('Expected a data: URL');
  const m = value.match(/^data:([^,]+),(.+)$/);
  if (!m) throw new Error('Malformed data: URL');
  return { header: m[1], bytes: /;\s*base64/i.test(m[1]) ? Buffer.from(m[2], 'base64') : Buffer.from(decodeURIComponent(m[2]), 'utf8') };
}

const UNPACK = { gzip: zlib.createGunzip, deflate: zlib.createInflate, br: zlib.createBrotliDecompress };

/** The body in pieces of 1 MB, each in a buffer of its own, or in one piece when its length is known. */
function gather(req, limit, length = 0) {
  return new Promise((done, fail) => {
    const packed = (req.headers['content-encoding'] || 'identity').toLowerCase(), from = UNPACK[packed]?.() ?? req;
    let size = length || PIECE, piece = null, at = 0, all = 0;
    const pieces = [];
    const stop = (err) => {
      from.off('data', take); from.off('end', end);
      if (from !== req) { req.unpipe(from); from.on('error', () => {}); from.destroy(); }
      req.off('aborted', left);
      if (!err) return done(pieces);
      // What still comes is thrown away first, so that the visitor hears the answer.
      if (req.readableEnded || req.destroyed) return fail(err);
      req.once('close', () => fail(err)); req.once('end', () => fail(err)); req.resume();
      return undefined;
    };
    const take = (chunk) => {
      all += chunk.length;
      if (all > limit) return stop(wrong(413, 'entity.too.large'));
      for (let i = 0; i < chunk.length;) {
        if (!piece) { piece = new Uint8Array(size); at = 0; }
        const n = Math.min(chunk.length - i, size - at);
        piece.set(chunk.subarray(i, i + n), at); at += n; i += n;
        if (at === size) { pieces.push(piece); piece = null; size = PIECE; }
      }
      return undefined;
    };
    const end = () => { if (piece) pieces.push(piece.subarray(0, at)); stop(); };
    const left = () => stop(wrong(400, 'request.aborted'));
    req.on('aborted', left);
    from.on('data', take); from.on('end', end);
    if (from !== req) { from.on('error', (err) => stop(wrong(400, 'entity.parse.failed', err.message))); req.pipe(from); }
  });
}

/** Puts the files back where their texts stood. */
const whole = ({ json, found, ...bytes }) => {
  found.forEach(({ at, file }, i) => { let o = json; for (const key of at.slice(0, -1)) o = o[key]; o[at.at(-1)] = new SentFile({ ...file, bytes: bytes[i] }); });
  return json;
};

/**
 * A step that reads large JSON as `small` (express.json) would, or leaves it to that one.
 * `shape`: how many brackets and things it may have. `files`: long texts are files.
 */
export const readLarge = (small, { limit, shape, files }) => async function readBody(req, res, next) {
  const length = Number(req.headers['content-length']), packed = (req.headers['content-encoding'] || 'identity').toLowerCase();
  const known = packed === 'identity' && Number.isFinite(length);
  if ((known && (length <= LARGE_FROM || length > limit)) || (packed !== 'identity' && !UNPACK[packed]) || req.readableEnded || !req.is('application/json')) return small(req, res, next);
  if (!/^utf-?8$/i.test(/charset\s*=\s*"?([^\s;"]+)/i.exec(req.headers['content-type'])?.[1] ?? 'utf-8')) return small(req, res, next);
  try {
    const pieces = await gather(req, limit, known ? length : 0);
    req.body = whole(await reading.run('parse', [pieces, { shape, files }], { give: pieces.map((p) => p.buffer) }));
  } catch (err) {
    if (err.code === 'TOO_MUCH') Object.assign(err, { status: 413, type: 'entity.too.large' });
    return next(Object.assign(err, { type: err.type ?? err.data?.type }));
  }
  return next();
};
