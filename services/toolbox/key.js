// Who is asking: a key made in the browser, which is also the visitor's restore
// code. Only a hash of it is kept, with a prefix of its own, so it can't be matched
// with the workspaces of the editor or the agent chat. The key comes in a header
// only, because addresses end up in logs.

import crypto from 'crypto';
import { ipHash } from '../swarm/workspace.js';
import { EditorError } from '../editor/errors.js';

const KEY = /^[0-9A-HJKMNP-TV-Z]{32}$/;       // Crockford base32
export const ownerIdFor = (key) => crypto.createHash('sha256').update(`toolbox:${key}`).digest('hex').slice(0, 40);

export function requireKey(req, res, next) {
  const key = String(req.headers['x-toolbox-key'] || '').replaceAll('-', '').toUpperCase();
  if (!KEY.test(key)) return next(new EditorError(400, 'TOOLBOX_KEY', 'This browser has no key for saved work yet, or the code is not complete.'));
  req.who = { ownerId: ownerIdFor(key), ipHash: ipHash(req) };
  res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  next();
}
