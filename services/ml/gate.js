// Large bodies: an order with its numbers, a data set. A hundred people can send one in the same second, 8 MB each, and
// every one of them is there twice while it is looked at. So only a few are read at the same time. The others wait here,
// first come, first served, before their first byte is read: waiting costs a connection and no memory. One address never
// has all the places, or somebody who sends very slowly could hold up everybody.

import { LIMITS } from './config.js';
import { MlError } from './errors.js';

const MOST = LIMITS.bodiesAtOnce, FROM_ONE = Math.max(1, Math.ceil(MOST * 0.75));
const waiting = new Set(), from = new Map();
let now = 0;
const busy = () => new MlError(503, 'BUSY', 'Many people are sending their data right now. Try again in a moment.', { retryAfterMs: 5000 });
const fits = (ip) => now < MOST && (from.get(ip) ?? 0) < FROM_ONE;

function begin({ ip, res, timer, gone, resolve }) {
  clearTimeout(timer);
  res.off('close', gone);
  now += 1;
  from.set(ip, (from.get(ip) ?? 0) + 1);
  res.once('close', () => {
    now -= 1;
    const left = from.get(ip) - 1;
    if (left) from.set(ip, left); else from.delete(ip);
    for (const one of waiting) { if (now >= MOST) return; if (fits(one.ip)) { waiting.delete(one); begin(one); } }
  });
  resolve();
}
/** Resolves when this request may read its body. Its place is free again when it is answered or gone. */
export const turnFor = (ip, res) => new Promise((resolve, reject) => {
  const one = { ip, res, resolve, timer: null, gone: () => { clearTimeout(one.timer); waiting.delete(one); } };
  if (fits(ip)) { begin(one); return; }
  if (waiting.size >= LIMITS.bodiesWaiting) { reject(busy()); return; }
  one.timer = setTimeout(() => { waiting.delete(one); res.off('close', one.gone); reject(busy()); }, LIMITS.bodyWaitMs);
  waiting.add(one);
  res.once('close', one.gone);
});
export const gateNow = () => ({ now, waiting: waiting.size });
