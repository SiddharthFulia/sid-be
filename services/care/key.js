// The second key: whoever wants to change something on the server types the password of the vault once
// more and gets a key for 15 minutes. It only works together with the login that opened it, so in this
// browser, and it ends with the process. Only its hash is kept.

import crypto from 'crypto';
import logger from '../../helpers/logger.js';
import { refuse } from '../../helpers/refuse.js';
import { createLoginLimit } from '../auth/loginLimit.js';
import { checkVaultPassword } from '../auth/vault.js';
import { ipHash } from '../swarm/workspace.js';

const GOOD_MS = 15 * 60_000, MOST = 50;
const hash = (text) => crypto.createHash('sha256').update(String(text)).digest('base64url');

export function makeKeys({ now = Date.now, limit = createLoginLimit({ tries: 5, quietUntil: 10 }) } = {}) {
  const keys = new Map();                                  // hash of the key -> { login, until }
  const loginOf = (req) => hash(req.headers.authorization ?? '');

  /** Until when the key of this request is good, as a time, or null. */
  function until(req) {
    const said = req.headers['x-care-key'];
    const key = typeof said === 'string' && said ? keys.get(hash(said)) : null;
    return key && key.login === loginOf(req) && key.until > now() ? new Date(key.until).toISOString() : null;
  }

  async function postOpen(req, res) {
    const who = ipHash(req), turn = limit.take(who);
    if (!turn.ok) {
      const min = Math.ceil(turn.retrySec / 60);
      return refuse(res, 429, 'TOO_MANY', `Too many wrong tries. Please wait ${min} ${min === 1 ? 'minute' : 'minutes'}.`, { retryAfterMs: turn.retrySec * 1000 });
    }
    if (!await limit.pause()) return refuse(res, 503, 'BUSY_LOGIN', 'Too many people are trying a password right now. Please try again.', { retryAfterMs: 5000 });
    if (!checkVaultPassword(req.body?.password)) {
      logger.warn('[care] a wrong password for the second key');
      return refuse(res, 403, 'WRONG_PASSWORD', 'That is not the password of the vault.');
    }
    limit.clear(who);
    for (const [name, key] of keys) if (key.until <= now() || keys.size >= MOST) keys.delete(name);
    const key = crypto.randomBytes(32).toString('base64url'), end = now() + GOOD_MS;
    keys.set(hash(key), { login: loginOf(req), until: end });
    return res.status(200).json({ status: true, message: 'OK', data: { key, until: new Date(end).toISOString() } });
  }

  /** A step behind requireVault. */
  function requireCareKey(req, res, next) {
    if (until(req)) return next();
    return refuse(res, 403, 'CARE_KEY', 'Please enter the password of the vault once more.');
  }
  return { until, postOpen, requireCareKey };
}

export const { until, postOpen, requireCareKey } = makeKeys();
