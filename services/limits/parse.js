// The thread behind readLarge.js.
import { randomUUID } from 'node:crypto';
import { endOfText, isTangled } from '../../helpers/jsonShape.js';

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

const QUOTE = 34, COMMA = 44, COLON = 58, EQUALS = 61, STEP = 3 * 1024 * 1024;
/**
 * The same as file(), straight from the bytes, a little at a time: as a text it would be in memory four times over. Only for
 * what a page sends, base64 without anything else in between. Then four signs are three bytes, and if one doesn't belong
 * there, fewer come out. null: file() has to look at it.
 */
function plainFile(bytes, from, to) {
  const comma = bytes.subarray(from, from + 200).indexOf(COMMA) + from, header = bytes.latin1Slice(from + 5, Math.max(from + 5, comma)), chars = to - comma - 1;
  if (comma < from + 6 || bytes.latin1Slice(from, from + 5) !== 'data:' || !/^[ !#-[\]-~]+$/.test(header) || !/;\s*base64/i.test(header) || chars < 4 || chars % 4) return null;
  const out = Buffer.allocUnsafeSlow((chars / 4) * 3 - (bytes[to - 1] === EQUALS) - (bytes[to - 2] === EQUALS));
  let at = 0;
  for (let i = comma + 1; i < to; i += STEP) at += out.write(bytes.latin1Slice(i, Math.min(to, i + STEP)), at, 'base64');
  return at === out.length ? { chars: to - from, header, bytes: out } : null;
}
/** The JSON as a text with a sign in place of each such file: { text, signs: sign → file }. */
function cutOut(bytes) {
  const signs = new Map(), mark = randomUUID();
  let text = '', last = 0, rest = 0;
  for (let i = 0; i < bytes.length && rest <= REST; i += 1, rest += 1) {
    if (bytes[i] !== QUOTE) continue;
    const end = endOfText(bytes, i);
    if (end < 0) break;
    if (end - i > LONG) {
      let next = end + 1;
      while (bytes[next] === 32 || (bytes[next] >= 9 && bytes[next] <= 13)) next += 1;
      const one = bytes[next] === COLON ? null : plainFile(bytes, i + 1, end);
      if (one) { const sign = `${mark} ${signs.size}`; signs.set(sign, one); text += `${bytes.toString('utf8', last, i)}"${sign}"`; last = end + 1; }
    }
    i = end;
  }
  return { text: text + bytes.toString('utf8', last), signs };
}

export function parse(pieces, { shape, files, keeps }) {
  const bytes = pieces.length === 1 ? Buffer.from(pieces[0].buffer, pieces[0].byteOffset, pieces[0].byteLength) : Buffer.concat(pieces);
  pieces.length = 0;
  if (shape && isTangled(bytes, shape)) throw wrong('not a body any page sends', 'entity.parse.failed', 400);
  let json, signs = null;
  if (files) try { const cut = cutOut(bytes); if (cut.signs.size) { json = JSON.parse(cut.text.replace(/^\uFEFF/, '')); signs = cut.signs; } } catch { /* below it is said what is wrong with it */ }
  // As body-parser: nothing at all is an empty object, and what isn't an object or a list is refused.
  if (!signs) try { json = bytes.length ? JSON.parse(bytes.toString().replace(/^\uFEFF/, '')) : {}; } catch (err) { throw wrong(err.message, 'entity.parse.failed', 400); }
  if (json === null || typeof json !== 'object') throw wrong('neither an object nor a list', 'entity.parse.failed', 400);
  if (keeps && !Array.isArray(json)) for (const key of Object.keys(json)) if (!keeps.includes(key)) delete json[key];
  const found = [];
  if (files) {
    let taken = 0;
    (function look(value, at) {
      for (const key of Object.keys(value)) {
        const v = value[key];
        if (signs?.has(v)) { const one = signs.get(v); found.push({ at: [...at, key], file: one }); taken += one.chars; value[key] = null; }
        else if (typeof v === 'string' && v.length > LONG) { found.push({ at: [...at, key], file: file(v) }); taken += v.length; value[key] = null; }
        else if (v && typeof v === 'object') look(v, [...at, key]);
      }
    }(json, []));
    if (bytes.length - taken > REST) throw wrong('more than the files of this route', 'entity.too.large', 413);
  }
  // The bytes stand in the first row of the answer, where workers/side.js looks for what it can hand over.
  return { json, found: found.map(({ at, file: { bytes: _, ...rest } }) => ({ at, file: rest })), ...found.map((f) => f.file.bytes) };
}
