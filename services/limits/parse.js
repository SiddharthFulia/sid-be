// The thread behind readLarge.js.
import { isTangled } from '../../helpers/jsonShape.js';

const LONG = 512 * 1024, REST = 2 * 1024 * 1024;
const wrong = (message, type, status) => Object.assign(new Error(message), { status, data: { type } });
/** In a buffer of its own, so that it is handed over and not copied. */
const own = (buf) => (buf.byteLength === buf.buffer.byteLength ? buf : Buffer.from(Uint8Array.from(buf).buffer));

/** As fileOf() in readLarge.js reads it, except that what is wrong is said later, by who needs the file. */
function file(text) {
  const chars = text.length, comma = text.indexOf(',');
  const header = text.slice(5, comma < 0 ? 200 : comma);
  if (!text.startsWith('data:')) return { chars, header: '', wrong: 'Expected a data: URL' };
  if (comma < 6 || comma === chars - 1 || /[\n\r\u2028\u2029]/.test(text.slice(comma))) return { chars, header, wrong: 'Malformed data: URL' };
  try { return { chars, header, bytes: own(/;\s*base64/i.test(header) ? Buffer.from(text.slice(comma + 1), 'base64') : Buffer.from(decodeURIComponent(text.slice(comma + 1)))) }; } catch (err) { return { chars, header, wrong: err.message }; }
}

export function parse(pieces, { shape, files }) {
  const bytes = Buffer.concat(pieces);
  if (shape && isTangled(bytes, shape)) throw wrong('not a body any page sends', 'entity.parse.failed', 400);
  let json;
  // As body-parser: nothing at all is an empty object, and what isn't an object or a list is refused.
  try { json = bytes.length ? JSON.parse(bytes.toString().replace(/^\uFEFF/, '')) : {}; } catch (err) { throw wrong(err.message, 'entity.parse.failed', 400); }
  if (json === null || typeof json !== 'object') throw wrong('neither an object nor a list', 'entity.parse.failed', 400);
  const found = [];
  if (files) {
    let taken = 0;
    (function look(value, at) {
      for (const key of Object.keys(value)) {
        const v = value[key];
        if (typeof v === 'string' && v.length > LONG) { found.push({ at: [...at, key], file: file(v) }); taken += v.length; value[key] = null; }
        else if (v && typeof v === 'object') look(v, [...at, key]);
      }
    }(json, []));
    if (bytes.length - taken > REST) throw wrong('more than the files of this route', 'entity.too.large', 413);
  }
  // The bytes stand in the first row of the answer, where workers/side.js looks for what it can hand over.
  return { json, found: found.map(({ at, file: { bytes: _, ...rest } }) => ({ at, file: rest })), ...found.map((f) => f.file.bytes) };
}
