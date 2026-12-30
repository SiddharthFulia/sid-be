// Who is asking. A workspace is a random key made in the browser; only its hash
// is stored. The caller's address is hashed too, and used for limits only.

import crypto from 'crypto';
import net from 'net';
import { SwarmError } from './errors.js';

export const KEY_RE = /^[A-Za-z0-9_-]{32,64}$/;
const IP_SALT = process.env.VAULT_JWT_SECRET || 'dev-only-salt';

export const workspaceIdFor = (key) => crypto.createHash('sha256').update(`swarm:${key}`).digest('hex').slice(0, 40);

export const isLoopback = (addr) => addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';

// Nginx sits on the same machine and sets X-Real-IP itself. The header is only
// believed when the connection really comes from there, so it can't be spoofed.
export function clientIp(req) {
  const peer = req.socket?.remoteAddress || 'unknown';
  if (!isLoopback(peer)) return peer;
  const real = req.headers['x-real-ip'];
  return typeof real === 'string' && real ? real.trim() : peer;
}

/**
 * What counts as one address. A home or server usually owns a whole IPv6 /56, so
 * those share one limit; an IPv4 address in IPv6 form counts as itself.
 */
export function addressGroup(raw) {
  const ip = String(raw).toLowerCase().split('%')[0];
  if (!net.isIPv6(ip)) return ip;
  // The URL parser turns every spelling, dotted ones included, into plain groups.
  const [head, tail] = new URL(`http://[${ip}]`).hostname.slice(1, -1).split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = [...left, ...Array(tail === undefined ? 0 : 8 - left.length - right.length).fill('0'), ...right].map((g) => parseInt(g, 16));
  if (groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff) return [groups[6] >> 8, groups[6] & 255, groups[7] >> 8, groups[7] & 255].join('.');
  return `${groups.slice(0, 3).map((g) => g.toString(16)).join(':')}:${(groups[3] & 0xff00).toString(16)}::/56`;
}

export const ipHash = (req) => crypto.createHmac('sha256', IP_SALT).update(addressGroup(clientIp(req))).digest('hex').slice(0, 24);

export function requireWorkspace(req, res, next) {
  const key = req.headers['x-workspace-key'];
  if (typeof key !== 'string' || !KEY_RE.test(key)) {
    return next(new SwarmError(400, 'WORKSPACE_KEY', 'This browser has no workspace key. Reload the page to get one.'));
  }
  req.workspaceId = workspaceIdFor(key);
  req.ipHash = ipHash(req);
  next();
}
