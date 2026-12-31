// The PC with the graphics card signs its requests with GPU_WORKER_TOKEN. It is not the
// owner: it opens the orders it has to carry out, and no list.

import crypto from 'crypto';
import { GPU_WORKER_TOKEN } from '../../helpers/constants.js';

const hash = (text) => crypto.createHash('sha256').update(text).digest();   // timingSafeEqual wants two values of one length
const KEY = GPU_WORKER_TOKEN && hash(GPU_WORKER_TOKEN);

/** Never without a token set on this server, whatever somebody sends. */
export function isWorker(req) {
  if (!KEY) return false;
  const auth = req.headers.authorization || '';
  return [auth.startsWith('Bearer ') && auth.slice(7), req.body?.token]
    .some((given) => !!given && typeof given === 'string' && crypto.timingSafeEqual(hash(given), KEY));
}
