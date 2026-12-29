// Who is asking. The same key and rules as the agent chat (services/swarm), but
// hashed with its own prefix, so the two sets of ids can't be matched.

import crypto from 'crypto';
import { KEY_RE, ipHash } from '../swarm/workspace.js';
import { EditorError } from './errors.js';

export const workspaceIdFor = (key) => crypto.createHash('sha256').update(`editor:${key}`).digest('hex').slice(0, 40);

export function requireWorkspace(req, _res, next) {
  const key = req.headers['x-workspace-key'];
  if (typeof key !== 'string' || !KEY_RE.test(key)) {
    return next(new EditorError(400, 'WORKSPACE_KEY', 'This browser has no workspace key. Reload the page to get one.'));
  }
  req.workspaceId = workspaceIdFor(key);
  req.ipHash = ipHash(req);
  next();
}
