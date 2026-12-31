// GET /api/rooms/ticket -> { ticket }    before every connection to /ws/rooms, good for a minute.
//                                        null: nginx does not say who asks (services/rooms/tickets.js)

import { error, success } from '../../helpers/res_helper.js';
import { ticketFor } from '../../services/rooms/tickets.js';
import { take } from '../../services/swarm/rateLimit.js';
import { ipHash } from '../../services/swarm/workspace.js';

const A_MINUTE = 120;       // for one address: twelve tabs that all try again after a restart

export function getTicket(req, res) {
  res.set('Cache-Control', 'no-store');
  const ticket = ticketFor(req);
  if (ticket) {
    const { ok, retryAfterMs } = take([{ name: `rooms:ip:${ipHash(req)}`, ms: 60_000, limit: A_MINUTE }]);
    if (!ok) { res.set('Retry-After', String(Math.ceil(retryAfterMs / 1000))); return error(res, 'Too many requests. Give it a moment.', 429); }
  }
  return success(res, { ticket });
}
