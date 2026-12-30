// Room on the server's disk for everything visitors send or have made. Below the
// floor nothing new is taken in. What is there already is never touched.
//
//   const room = holdRoom(bytes)   throws NoRoom when that many don't fit
//   room.wrote(n)                  with every part, before it is written: throws NoRoom when the disk ran low meanwhile
//   room.release()                 at the end, in any case

import { LIMITS, MB, int } from './editor/config.js';
import { freeBytes } from './editor/storage.js';

export const FLOOR = LIMITS.minFreeBytes;
export const WORKER_FLOOR = int('WORKER_MIN_FREE_MB', 1024) * MB;   // lower, so that a finished job is not lost
const STEP = 4 * MB;                                                // written between two looks at the disk

export class NoRoom extends Error {
  constructor(message = 'The server has no room for new videos right now. Your file was not saved.') {
    super(message);
    Object.assign(this, { name: 'NoRoom', status: 507, code: 'DISK_FULL', expose: true });
  }
}

const holds = new Set();
// Bytes that were announced but are not on the disk yet: free, but promised.
const coming = [() => { let n = 0; for (const hold of holds) n += hold.left; return n; }];
/** For parts of the server that keep count of their own uploads. */
export const countComing = (bytes) => { coming.push(bytes); };
export const diskLeft = () => coming.reduce((left, bytes) => left - bytes(), freeBytes());

export function holdRoom(bytes = 0, { floor = FLOOR, message } = {}) {
  const hold = { left: Math.max(0, bytes) };
  if (diskLeft() - hold.left < floor) throw new NoRoom(message);
  holds.add(hold);
  const full = () => diskLeft() + hold.left < floor;
  let unseen = 0; let timer = null;
  const room = {
    low: null,
    wrote(n) {
      hold.left = Math.max(0, hold.left - n);
      unseen += n;
      if (unseen < STEP) return;
      unseen = 0;
      if (full()) throw new NoRoom(message);
    },
    /** For a program that writes the file itself. It is stopped when the disk runs low, and room.low then says why. */
    watch(child) {
      clearInterval(timer);
      timer = setInterval(() => { if (full()) { room.low = new NoRoom(message); child.kill('SIGKILL'); } }, 500);
      child.once('close', () => clearInterval(timer));
    },
    release() { clearInterval(timer); holds.delete(hold); },
  };
  return room;
}

/** Only asks. */
export const assertRoom = (bytes, options) => holdRoom(bytes, options).release();
