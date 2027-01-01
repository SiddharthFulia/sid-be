// Who is asking: an account by its cookie, or a browser by its key, as in services/ml/who.js. Only a hash is kept.

import { guestOwner, person } from '../ml/who.js';
import { KEY_RE } from '../swarm/workspace.js';
import { JudgeError } from './errors.js';

/** Whose runs this request may see: its own, and after signing in also those this browser pressed as a guest. */
function ownersOf(req, who) {
  const key = req.get('x-client-key');
  return new Set([who.owner, ...(typeof key === 'string' && KEY_RE.test(key) ? [guestOwner(key)] : [])]);
}
export function whoOf(req, res) {
  const who = person(req, res);
  return who && { owner: who.owner, ip: who.ip, signedIn: who.signedIn, owners: ownersOf(req, who) };
}
export function mustBe(req, res) {
  const who = whoOf(req, res);
  if (!who) throw new JudgeError(400, 'CLIENT_KEY', 'This browser sent no key. Reload the page to get one.');
  return who;
}
