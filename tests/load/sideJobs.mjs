// For side.test.mjs: what its thread can do.
import { setTimeout as pause } from 'node:timers/promises';
import { threadId } from 'node:worker_threads';

export const add = (a, b) => a + b;
export const who = () => threadId;
export const slow = async (ms, what) => { await pause(ms); return what; };
export const bytes = (n) => ({ bytes: Buffer.alloc(n, 7), more: 1 });
export const long = (given) => given.byteLength;
export const refuse = () => { throw Object.assign(new Error('No such thing.'), { status: 404, code: 'NOT_FOUND', data: { a: 1 } }); };
export const forever = () => { for (;;); };
export const die = () => process.exit(3);
