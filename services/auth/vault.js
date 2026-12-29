// Server-side auth for the vaulted creation lanes (AI Video, Image Studio,
// Music). Single password, single token, no user table.
//
// Flow:
//   FE → POST /api/auth/vault-login {password}
//   ← {token: '...'}                      (JWT signed with VAULT_JWT_SECRET)
//   FE stores token in localStorage
//   FE includes `Authorization: Bearer <token>` on protected requests
//   BE middleware `requireVault` validates the JWT before letting the
//   request through.
//
// Env (set on Oracle):
//   VAULT_PASSWORD     — the single shared password ("Siddharth" by default)
//   VAULT_JWT_SECRET   — random string used to sign tokens. Rotate to revoke
//                        all existing sessions. Generate with:
//                          node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import logger from '../../helpers/logger.js';
import { linkSecret } from './linkSecret.js';

const PUBLIC_PASSWORD = 'Siddharth';   // for local work only: this file is public
const VAULT_PASSWORD = process.env.VAULT_PASSWORD || PUBLIC_PASSWORD;
// Fallback to a derived string so dev works without explicit config. In prod
// you MUST set VAULT_JWT_SECRET to something high-entropy.
const VAULT_JWT_SECRET = process.env.VAULT_JWT_SECRET
  || `dev-fallback-${VAULT_PASSWORD}-please-set-VAULT_JWT_SECRET-in-prod`;
if (process.env.NODE_ENV === 'production' && (VAULT_PASSWORD.trim().toLowerCase() === PUBLIC_PASSWORD.toLowerCase() || !process.env.VAULT_JWT_SECRET)) {
  logger.warn('[auth] The vault password or VAULT_JWT_SECRET is one that anyone can read in the public code. Set both in .env');
}
const TOKEN_TTL = '30d';   // 30-day window — short enough that a stolen
                            // token can't sit useful forever, long enough
                            // that a regular user only re-logs once a month.
                            // The FE handles expiry silently: it lets every
                            // request fly until one comes back 401, then
                            // pops the login modal + retries the original.

export function signVaultToken() {
  return jwt.sign({ scope: 'vault' }, VAULT_JWT_SECRET, { expiresIn: TOKEN_TTL });
}

export function verifyVaultToken(token) {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, VAULT_JWT_SECRET);
    if (payload?.scope !== 'vault') return null;
    return payload;
  } catch {
    return null;
  }
}

// A video or image tag can't send the login header, so private files get a link
// that opens that one file for half a day. It is not a login: it has another
// scope and another secret (linkSecret.js).
export const signFileLink = (file) => jwt.sign({ scope: 'file', file }, linkSecret(), { expiresIn: '12h' });
// The same link for everybody who asks within half a day, good for 12 to 24 hours,
// so a page that asks twice doesn't load a picture or video twice.
export function signSteadyLink(file) {
  const half = 12 * 3600;
  const iat = Math.floor(Date.now() / 1000 / half) * half;
  return jwt.sign({ scope: 'file', file, iat, exp: iat + 2 * half }, linkSecret());
}
export function mayReadFile(req, file) {
  if (req.vault) return true;
  try {
    const p = jwt.verify(String(req.query.t || ''), linkSecret());
    return p.scope === 'file' && p.file === file;
  } catch { return false; }
}

export function checkVaultPassword(input) {
  // Hashed first: timingSafeEqual needs two values of the same length.
  const hash = (s) => crypto.createHash('sha256').update(s).digest();
  return typeof input === 'string' && crypto.timingSafeEqual(hash(input), hash(VAULT_PASSWORD));
}

// Express middleware. Mount on the routes that should require login.
// Sets req.vault = true on success so handlers can tag created rows.
// Returns 401 with a clear message if the header is missing/bad — the FE
// VaultGate listens for that status to bounce back to the login screen.
export function requireVault(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!verifyVaultToken(token)) {
    return res.status(401).json({
      status: false,
      message: 'Vault auth required',
      code: 'VAULT_REQUIRED',
    });
  }
  req.vault = true;
  next();
}

// Soft variant — same JWT check but never blocks the request. Just sets
// req.vault = true if a valid token is present. Used on read endpoints
// (list / status) so they can return vault items to authenticated users
// AND a public subset to anonymous visitors from the same handler.
export function maybeVault(req, _res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (verifyVaultToken(token)) req.vault = true;
  next();
}
