// Who is it? nginx says so on /api/ (X-Real-IP). On /ws/ it doesn't, and hands on an
// X-Real-IP that a visitor made up. So a page asks the API for a ticket first and shows
// it when it connects, as a sub-protocol: an address would stand in logs.
//
//   ticketFor(req)     what the API gives to who asks; null when nobody says who that is
//   groupOf(headers)   whom a new connection counts for: the address in its ticket. All
//                      without a good one count together, so leaving it out gains nothing
//
// An address is shortened to what one home has, and hashed. Used for counting only. The
// secret is as old as the API, which hands it to its child; nobody writes it down.

import { createHmac, randomBytes, timingSafeEqual } from 'crypto';
import { addressGroup, clientIp, isLoopback } from '../swarm/workspace.js';

export const GOOD_FOR = 60_000;       // ms
export const STRANGERS = 'strangers';
const TICKET = /(?:^|[\s,])(([\w-]{16})\.(\d{13}))\.([\w-]{43})$/;

let secret = randomBytes(32).toString('base64url');
export const theSecret = () => secret;
export const takeSecret = (given) => { secret = given; };
let known = true;
/** Did nginx say who the last one was that asked for a ticket? */
export const addressesKnown = () => known;
const sign = (what, text) => createHmac('sha256', secret).update(`${what} ${text}`).digest('base64url');

export function ticketFor(req) {
  const ip = clientIp(req);
  known = !isLoopback(ip);
  if (!known) return null;
  const text = `${sign('address', addressGroup(ip)).slice(0, 16)}.${Date.now() + GOOD_FOR}`;
  return `${text}.${sign('ticket', text)}`;
}

export function groupOf(headers) {
  const [, text, group, end, mark] = TICKET.exec(headers['sec-websocket-protocol']) || [];
  return mark && Number(end) > Date.now() && timingSafeEqual(Buffer.from(mark), Buffer.from(sign('ticket', text))) ? group : STRANGERS;
}
