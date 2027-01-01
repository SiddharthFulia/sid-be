// For side.test.mjs: what its thread can do.
import { pbkdf2Sync } from 'node:crypto';
import { setTimeout as pause } from 'node:timers/promises';
import { threadId } from 'node:worker_threads';

export const add = (a, b) => a + b;
export const who = () => threadId;
export const slow = async (ms, what) => { await pause(ms); return what; };
export const bytes = (n) => ({ bytes: Buffer.alloc(n, 7), more: 1 });
export const long = (given) => given.byteLength;
export const refuse = () => { throw Object.assign(new Error('No such thing.'), { status: 404, code: 'NOT_FOUND', data: { a: 1 } }); };
export const forever = () => { for (;;); };
const kept = [];
/** Buffers, outside the heap: `mb` a time, and all are kept. At 700 MB it stops by itself, so that a test that fails fills no machine. */
export const fill = (mb) => { for (let all = 0; all < 700; all += mb) { kept.push(Buffer.alloc(mb * 1024 * 1024, 1)); const on = Date.now() + 20; while (Date.now() < on); } };
export const fillHeap = () => { for (let i = 0; i < 10_000; i++) kept.push(Array.from({ length: 1000 }, (_, i) => `${i} ${kept.length}`)); };
/** Holds `mb` during one long call that isn't JavaScript, as a question to the database: nobody can ask the thread meanwhile. `long` 2: about a second. */
export const fillDeaf = (mb, long) => { const all = new Uint8Array(mb * 1024 * 1024).fill(1); pbkdf2Sync('a', 'b', long * 1_000_000, 64, 'sha512'); return all.length; };
/** Holds `mb` for so long, and can be asked. */
export const hold = async (mb, ms) => { const all = Buffer.alloc(mb * 1024 * 1024, 1); await pause(ms); return all.length; };
export const die = () => process.exit(3);
