// Who may connect. The API asks here before it hands a socket over, and the rooms
// process asks again, because one day nginx may send people to its port directly.
//
//   allowed(headers)   the page they come from is ours
//   groupOf(...)       their address, shortened to what one home has, and hashed with
//                      a salt that lives as long as the process. Used for counting only.
//                      null when nobody says who is behind nginx: then nothing is counted
//                      for an address. Such an nginx also hands on an X-Real-IP that a
//                      visitor made up, so no other limit may count on this one.

import { createHmac, randomBytes } from 'crypto';
import { FRONTEND_URL, NODE_ENV } from '../../helpers/constants.js';
import { addressGroup, clientIp, isLoopback } from '../swarm/workspace.js';

export const PATH = '/ws/rooms';
/** A whole number from .env. */
export const number = (text, or) => (/^\d{1,4}$/.test(text) ? Number(text) : or);
// Each connection costs nginx two of its own, and all sites on the machine share those
// (worker_connections, 768 as Ubuntu sets it up).
export const MOST = { all: number(process.env.ROOMS_CONNECTIONS, 200), ofAddress: 12, header: 8 * 1024 };

const origins = new Set();
try {
  const { protocol, host } = new URL(FRONTEND_URL);
  const bare = host.replace(/^www\./, '');
  origins.add(`${protocol}//${bare}`).add(`${protocol}//www.${bare}`);
} catch { /* no address of the website: nobody but localhost */ }
const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

export const allowed = ({ origin }) => typeof origin === 'string' && (origins.has(origin) || (NODE_ENV !== 'production' && LOCAL.test(origin)));

const salt = randomBytes(16);
/** `address` is the other end of the socket: nginx on this machine, which says in a header who is behind it. */
export function groupOf(address, headers) {
  const ip = clientIp({ headers, socket: { remoteAddress: address } });
  return isLoopback(ip) ? null : createHmac('sha256', salt).update(addressGroup(ip)).digest('base64url').slice(0, 16);
}

export const isRooms = (url) => typeof url === 'string' && url.split('?', 1)[0] === PATH;
export function turnAway(socket, status, text) {
  socket.on('error', () => {});
  socket.end(`HTTP/1.1 ${status} ${text}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`, () => socket.destroy());
}
