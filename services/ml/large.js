// What is large: the rows of a data set, the numbers that came with an order, what a pause keeps, a trained model. Each
// is a file of its own in data/ml, and is read and written beside the event loop. In a database file 10 MB would be
// written by the one thread that answers everybody, and on a slow disk that thread waits for them too.
//
// Nothing in here knows who may see what: a name comes from a line that was found with its owner (store.js).

import fs from 'fs/promises';
import path from 'path';
import { pipeline } from 'stream/promises';
import zlib from 'zlib';
import { DATA_DIR, MB } from './config.js';

export const KINDS = ['rows', 'inputs', 'keeps', 'states'];
const at = (kind, name) => path.join(DATA_DIR, kind, name);
// Only this says that a file isn't there. Everything else (too many open files, a disk that stutters) is thrown: whoever took it for
// "gone" would throw the work of visitors away.
const missing = (err) => { if (err.code === 'ENOENT') return null; throw err; };

/** All of it or nothing: on the disk first, and only then under its name. */
export async function write(kind, name, body) {
  const file = at(kind, name), half = `${file}.new`;
  await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  const out = await fs.open(half, 'w', 0o600);
  try { await out.writeFile(body); await out.sync(); } finally { await out.close(); }
  await fs.rename(half, file);
}
// Who reads a file while it is being wiped would get zeros and take them for numbers. So whoever works on a file holds its
// mark, and wiping changes the mark before it changes the file. Names are never used twice.
const marks = new Map();
async function holding(kind, name, work) {
  const key = `${kind}/${name}`, mark = marks.get(key) ?? { n: 0, gone: false };
  marks.set(key, mark); mark.n += 1;
  try { return await work(mark); } finally { mark.n -= 1; if (!mark.n) marks.delete(key); }
}
/** The bytes, or null. */
export const read = (kind, name) => holding(kind, name, async (mark) => { const body = await fs.readFile(at(kind, name)).catch(missing); return mark.gone ? null : body; });
export const has = (kind, name) => fs.access(at(kind, name)).then(() => true, (err) => missing(err) !== null);
/** Is there a folder for this kind? It comes with the first file, and stays. */
export const hasFolder = (kind) => has(kind, '');

/** Zeros over it, and away. In a database `secure_delete` does the same. */
export const wipe = (kind, name) => holding(kind, name, async (mark) => {
  mark.gone = true;
  const out = await fs.open(at(kind, name), 'r+').catch(missing);
  if (!out) return;
  try {
    const { size } = await out.stat(), zeros = Buffer.alloc(Math.min(size, MB));
    for (let n = 0; n < size; n += zeros.length) await out.write(zeros, 0, Math.min(zeros.length, size - n), n);
    await out.sync();
  } finally { await out.close(); }
  await fs.unlink(at(kind, name)).catch(missing);
});
/** Every name of a kind, when it was written and its bytes, a few at a time: [{ name, at, size }]. */
export async function* names(kind) {
  const list = await fs.readdir(path.join(DATA_DIR, kind)).catch(missing) ?? [];
  for (let i = 0; i < list.length; i += 200) yield (await Promise.all(list.slice(i, i + 200).map(async (name) => { const s = await fs.stat(at(kind, name)).catch(missing); return s && { name, at: s.mtimeMs, size: s.size }; }))).filter(Boolean);
}

/** How many bytes a packed file has when it is unpacked: gzip says so at its end. */
async function unpacked(file) {
  const { size } = await file.stat(), end = Buffer.alloc(4);
  await file.read(end, 0, 4, size - 4);
  return end.readUInt32LE(0);
}
/**
 * Sends a file between two other parts, a little at a time, so neither the event loop nor the memory notices how large it is.
 * parts(size): [before, after]. packed: the file goes out unpacked. False when there is no such file, and then nothing was sent.
 * When it is deleted meanwhile the answer is cut off, and nobody waits for a slow reader.
 */
export const send = (res, kind, name, { packed = true, parts = () => [] } = {}) => holding(kind, name, async (mark) => {
  const file = await fs.open(at(kind, name)).catch(missing);
  if (!file) return false;
  try {
    const size = packed ? await unpacked(file) : 0;
    if (mark.gone) return false;
    const [before, after] = parts(size);
    await pipeline(async function* all() {
      if (before) yield before;
      const stream = file.createReadStream({ start: 0, autoClose: false, highWaterMark: 256 * 1024 });
      const from = (async function* still() { for await (const part of stream) { if (mark.gone) throw Object.assign(new Error('deleted while it was read'), { code: 'ABORT_ERR' }); yield part; } })();
      if (packed) { const out = zlib.createGunzip({ chunkSize: 256 * 1024 }), over = pipeline(from, out); over.catch(() => {}); yield* out; await over; } else yield* from;
      if (after) yield after;
    }, res);
  } catch (err) { res.destroy(); if (!['ERR_STREAM_PREMATURE_CLOSE', 'ERR_STREAM_DESTROYED', 'ABORT_ERR', 'ECONNRESET', 'EPIPE'].includes(err.code)) throw err; } finally { await file.close(); }
  return true;
});
