// Numbers as bytes, both ways. The form is in README.md under "The pack". Nothing in here believes
// what it reads: a length is held against the bytes that are really there before anything is made of it.

import { promisify } from 'util';
import zlib from 'zlib';
import { LIMITS } from './config.js';
import { MlError, invalid } from './errors.js';

const MAGIC = 0x31504c4d;                                       // 'MLP1', read as a little-endian number
const KINDS = { f64: Float64Array, f32: Float32Array, u8: Uint8Array };
export const TYPES = Object.keys(KINDS);
const broken = (why) => invalid('pack', `The data could not be read: ${why}.`);
const whole = (v, low, high) => Number.isInteger(v) && v >= low && v <= high;

/**
 * A pack → { head, X, y, n, d, type }. X and y are views of these bytes where that is possible, so the bytes must not change.
 * `columns(head)` says how many columns there are when the head has no d.
 */
export function unpack(buf, { headBytes = LIMITS.headBytes, rows = LIMITS.rows, types = TYPES } = {}) {
  if (buf.length < 8 || buf.readUInt32LE(0) !== MAGIC) throw broken('it is not a pack');
  const length = buf.readUInt32LE(4);
  if (length > headBytes) throw broken('its head is too long');
  const at = (8 + length + 7) & ~7;
  if (at > buf.length) throw broken('it ends too early');
  let head;
  try { head = JSON.parse(buf.toString('utf8', 8, 8 + length)); } catch { throw broken('its head is not JSON'); }
  if (!head || typeof head !== 'object' || Array.isArray(head)) throw broken('its head is not an object');
  const { n, type } = head, d = head.d ?? head.columns?.length;
  if (!whole(n, 1, rows)) throw invalid('n', `A table can have 1 to ${rows.toLocaleString('en-US')} rows.`);
  if (!whole(d, 0, LIMITS.columns)) throw invalid('d', `A table can have up to ${LIMITS.columns.toLocaleString('en-US')} columns.`);
  if (!types.includes(type)) throw invalid('type', `The numbers can be of the kinds ${types.join(', ')}.`);
  const Kind = KINDS[type], size = Kind.BYTES_PER_ELEMENT, values = n * d + (head.y === true ? n : 0);
  if (buf.length !== at + values * size) throw broken(`there should be ${values} numbers`);
  const all = viewOf(buf, at, values, Kind);
  return { head, n, d, type, X: all.subarray(0, n * d), y: head.y === true ? all.subarray(n * d) : null };
}
/** A view where the bytes stand on a fitting address, else a copy. */
function viewOf(buf, at, length, Kind) {
  const from = buf.byteOffset + at;
  if (from % Kind.BYTES_PER_ELEMENT === 0) return new Kind(buf.buffer, from, length);
  const copy = new Uint8Array(length * Kind.BYTES_PER_ELEMENT);
  copy.set(buf.subarray(at, at + copy.length));
  return new Kind(copy.buffer);
}

const typeOf = (X) => TYPES.find((t) => X instanceof KINDS[t]);
/** What stands before the numbers, for a head of `length` bytes of which `text` is the whole or the first part. more: free bytes behind it. */
export function startOf(text, { length = text.length, more = 0 } = {}) {
  const out = Buffer.alloc(length === text.length ? ((8 + length + 7) & ~7) + more : 8 + text.length);
  out.writeUInt32LE(MAGIC, 0);
  out.writeUInt32LE(length, 4);
  text.copy(out, 8);
  return out;
}
export const headOf = (head, type, y) => Buffer.from(JSON.stringify({ ...head, type, y: !!y }), 'utf8');
export function pack(head, X, y = null) {
  const more = X.byteLength + (y?.byteLength ?? 0), out = startOf(headOf(head, typeOf(X), y), { more }), at = out.length - more;
  out.set(new Uint8Array(X.buffer, X.byteOffset, X.byteLength), at);
  if (y) out.set(new Uint8Array(y.buffer, y.byteOffset, y.byteLength), at + X.byteLength);
  return out;
}
/** What the PC sends when one part of it is large: { head, rest }. The rest is packed already and isn't looked into. */
export function headAndRest(buf, most) {
  if (buf.length < 8 || buf.readUInt32LE(0) !== MAGIC) throw broken('it is not a pack');
  const length = buf.readUInt32LE(4), at = (8 + length + 7) & ~7;
  if (length > most || 8 + length > buf.length) throw broken('its head is too long');
  let head;
  try { head = JSON.parse(buf.toString('utf8', 8, 8 + length)); } catch { throw broken('its head is not JSON'); }
  if (!head || typeof head !== 'object' || Array.isArray(head)) throw broken('its head is not an object');
  return { head, rest: buf.subarray(Math.min(at, buf.length)) };
}
/** Is this one gzip, and how many bytes does it have unpacked? 0 when it is none. */
export const unpackedSize = (buf) => (buf.length >= 20 && buf.readUInt16LE(0) === 0x8b1f ? buf.readUInt32LE(buf.length - 4) : 0);

/** Every number finite and not larger than 1e15. NaN is a missing value where `missing` is true. */
export function checkNumbers(values, { missing = false } = {}) {
  if (values instanceof Uint8Array) return;                       // whole and small, whatever the bytes are
  const most = LIMITS.largest;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v <= most && v >= -most) continue;
    if (missing && v !== v) continue;
    throw invalid('values', 'One of the numbers is missing, infinite or larger than 1e15.');
  }
}

export const gzip = promisify(zlib.gzip);
