// How often one visitor may do one thing. A visitor is the address Nginx saw
// (clientIp in services/swarm/workspace.js), never what a request says about itself
// in X-Forwarded-For, and only a hash of it is kept. The counters are in the
// database, so a restart doesn't reset them. The owner is not counted where the
// route asks for the vault first, and neither is the PC with the graphics card, nor an
// order that is sent again (services/queues/keys.js has a limit of its own for those).

import { drain, refuse } from '../../helpers/refuse.js';
import { isWorker } from '../auth/workerKey.js';
import { take } from '../swarm/rateLimit.js';
import { ipHash } from '../swarm/workspace.js';

const MINUTE = 60_000;
export const HOUR = 60, DAY = 24 * HOUR;    // in minutes

/** So many minutes. */
export const inWords = (n) => (n <= 1 ? 'a minute' : n === HOUR ? 'an hour' : n === DAY ? 'a day' : n < 2 * HOUR ? `${n} minutes` : `${Math.ceil(n / HOUR)} hours`);

/** One rule for take(), where several limits are checked together. */
export const visitorRule = (name, who, limit, ms, say) => ({ name: `${name}:ip:${who}`, limit, ms, say });

/**
 * A step of a route: `most` requests in `minutes` from one visitor, then 429.
 * `what` begins the sentence they read: "At most 60 games can be saved". `all` is for
 * what costs this machine a lot: that many from everybody together. `perDay`, with a
 * `most` and a `what` of its own: from one visitor until midnight UTC, on top of the others.
 */
export const perVisitor = ({ name, most, minutes, what, all, perDay }) => async function countVisitor(req, res, next) {
  if (req.vault || isWorker(req) || req.order?.repeat) return next();
  const ms = minutes * MINUTE, who = ipHash(req), everybody = { name: `${name}:all`, limit: all, ms }, today = visitorRule(`${name}:day`, who, perDay?.most, DAY * MINUTE);
  const { ok, rule, retryAfterMs } = take([visitorRule(name, who, most, ms), ...(perDay ? [today] : []), ...(all ? [everybody] : [])]);
  if (ok) return next();
  await drain(req);
  const why = rule === everybody ? 'Many people are using this right now' : rule === today ? `${perDay.what} in a day` : `${what} in ${inWords(minutes)}`;
  return refuse(res, 429, 'RATE_LIMIT', `${why}. Try again in ${inWords(Math.ceil(retryAfterMs / MINUTE))}.`, { retryAfterMs });
};
