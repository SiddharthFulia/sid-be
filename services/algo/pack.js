// Codes and errors as they lie in the table: one byte that says how, then the text. A solution of 700 bytes takes about
// 280. What the same person sent before is not kept twice, so each has a print.

import crypto from 'crypto';
import zlib from 'zlib';

const PLAIN = 0, DEFLATED = 1;

export function pack(text) {
  const raw = Buffer.from(text), small = raw.length > 60 ? zlib.deflateRawSync(raw, { level: 9 }) : raw;
  return small.length < raw.length ? Buffer.concat([Buffer.of(DEFLATED), small]) : Buffer.concat([Buffer.of(PLAIN), raw]);
}
/** The text, or null when it can't be read. */
export function unpack(body) {
  if (!body?.length) return null;
  try { return (body[0] === DEFLATED ? zlib.inflateRawSync(body.subarray(1), { maxOutputLength: 1024 * 1024 }) : body.subarray(1)).toString('utf8'); } catch { return null; }
}
/** 48 bits of a hash: it only has to tell the texts of one person apart. */
export const printOf = (text) => crypto.createHash('sha256').update(text).digest().readUIntBE(0, 6);
