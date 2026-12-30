// How often one visitor may do one thing. A visitor is the address Nginx saw
// (clientIp in services/swarm/workspace.js), never what a request says about itself
// in X-Forwarded-For, and only a hash of it is kept. The counters are in the
// database, so a restart doesn't reset them.

import { refuse } from '../../helpers/refuse.js';
import { take } from '../swarm/rateLimit.js';
import { ipHash } from '../swarm/workspace.js';

const MINUTE = 60_000;

/** One rule for take(), where several limits are checked together. */
export const visitorRule = (name, who, limit, ms, say) => ({ name: `${name}:ip:${who}`, limit, ms, say });

/**
 * A step of a route: `most` requests in `minutes` from one visitor, then 429.
 * `what` begins the sentence they read: "At most 60 games can be saved".
 */
export const perVisitor = ({ name, most, minutes, what }) => (req, res, next) => {
  const { ok, retryAfterMs } = take([visitorRule(name, ipHash(req), most, minutes * MINUTE)]);
  if (ok) return next();
  const wait = Math.ceil(retryAfterMs / MINUTE);
  return refuse(res, 429, 'RATE_LIMIT', `${what} in ${minutes} minutes. Try again in ${wait === 1 ? 'a minute' : `${wait} minutes`}.`, { retryAfterMs });
};
