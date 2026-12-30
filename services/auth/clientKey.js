// Whose is it, on pages without accounts: the browser makes a random key and sends
// it as X-Client-Key. Only a hash is stored, with the name of the part in it, so
// the rows of two parts can't be matched with each other.

import crypto from 'crypto';

const KEY = /^[\w-]{24,100}$/;

/** null for a missing key and for one that is no key. */
export const ownerHash = (part, key) => (typeof key === 'string' && KEY.test(key)
  ? crypto.createHash('sha256').update(`${part}:${key}`).digest('hex') : null);
