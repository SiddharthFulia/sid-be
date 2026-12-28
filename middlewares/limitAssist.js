// The site's small AI helpers (prompt coach, captions, scene and shot planners…)
// share one free model allowance with the agent chat. This keeps a single
// address from using all of it. The site owner (vault) is not limited.

import { verifyVaultToken } from '../services/auth/vault.js';
import { ipHash } from '../services/swarm/workspace.js';
import { takeAssist } from '../services/swarm/rateLimit.js';

export function limitAssist(req, res, next) {
  const token = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1];
  if (token && verifyVaultToken(token)) return next();
  try { takeAssist(ipHash(req)); } catch (err) {
    if (!err.retryAfterMs) return next(err);
    res.set('Retry-After', String(Math.ceil(err.retryAfterMs / 1000)));
    return res.status(429).json({ status: false, message: err.message, error: err.message });
  }
  next();
}
