// The hash of a password: a quarter of a second at full power, on purpose. crypto.scrypt() takes one of the four threads
// that Node has for files, packing and names as well, and it runs with the same rights as the API itself. So with fifty
// logins in a row every other answer came late. Here it has two threads of its own, which stand behind everything a
// visitor waits for. How many may run at the same time, and whose turn it is, says passwords.js.

import crypto from 'node:crypto';
import { Side } from '../../helpers/side.js';

const threads = [0, 1].map(() => new Side('../services/player/hash.js', { idle: 60_000, heap: 32, nice: 10 }));

/** The job of the threads. */
export const derive = (password, salt, bytes, cost) => crypto.scryptSync(password, salt, bytes, cost);

/** Tests put something cheaper in its place. */
export const hasher = {
  async scrypt(password, salt, bytes, cost) {
    const free = threads.find((t) => !t.now) ?? threads[0];
    return Buffer.from(await free.run('derive', [password, salt, bytes, cost]));
  },
};
