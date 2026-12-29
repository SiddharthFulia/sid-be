// Vault auth — POST /auth/vault-login + GET /auth/vault-status.
// The login endpoint accepts a shared password and returns a JWT used by
// the FE on Vault-gated UIs. Status pings just verify the token is valid.

import { Router } from 'express';
import { checkVaultPassword, signVaultToken, requireVault } from '../../services/auth/vault.js';
import { createLoginLimit } from '../../services/auth/loginLimit.js';
import { ipHash } from '../../services/swarm/workspace.js';
import { success, error } from '../../helpers/res_helper.js';
import logger from '../../helpers/logger.js';

const router = Router();
const limit = createLoginLimit();

router.post('/auth/vault-login', async (req, res) => {
  const { password } = req.body || {};
  const address = ipHash(req);
  const turn = limit.take(address);
  if (!turn.ok) {
    res.set('Retry-After', String(turn.retrySec));
    const min = Math.ceil(turn.retrySec / 60);
    return error(res, `Too many wrong tries. Please wait ${min} ${min === 1 ? 'minute' : 'minutes'}.`, 429);
  }
  if (!await limit.pause()) return error(res, 'Too many people are logging in right now. Please try again.', 503);
  if (!checkVaultPassword(password)) {
    const n = limit.wrongLately();
    if (n >= 10 && n % 10 === 0) logger.warn(`[auth] ${n} wrong vault passwords in 15 minutes`);
    return error(res, 'Invalid password', 401);
  }
  limit.clear(address);
  return success(res, { token: signVaultToken() });
});

router.get('/auth/vault-status', requireVault, (_req, res) => success(res, { ok: true }));

export default router;
