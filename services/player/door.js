// The door of /api/player, /api/ml and /api/judge, the parts of the site with a cookie. So they have
// rules of their own about which pages may come in:
//
//   - Only our own page may read an answer with the cookie. The general list of the
//     site also allows http://localhost:3000, which could be anything on the computer
//     of a visitor, so in production that one is not in here.
//   - Every request needs an Origin from the list, also one that only reads. Our page is
//     on another address than this server, so its requests always carry one. A page on the
//     address of the server itself, where files of visitors are served, sends none.
//   - Whatever changes something also needs X-Player: 1 and JSON, or bytes where a part takes
//     them. A form or a picture on a foreign page can send neither, and a script there would
//     have to ask first and is told no.
//
// Mounted in app.js before the CORS rules of the site, which leave these routes alone.

import { FRONTEND_URL, NODE_ENV } from '../../helpers/constants.js';
import { refuse } from '../../helpers/refuse.js';

const live = NODE_ENV === 'production';
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/;
const origins = new Set(['https://www.siddharthfulia.com']);
try { const { protocol, origin } = new URL(FRONTEND_URL); if (protocol === 'https:') origins.add(origin); } catch { /* no address of the page in .env */ }

export const isOurs = (origin) => typeof origin === 'string' && (origins.has(origin) || (!live && LOCAL.test(origin)));

const NO = 'This can only be done on the page itself.';

const JSON_ONLY = /^application\/json\s*(;|$)/i;
/** `types`: the kinds of bodies, `headers`: what a page may send besides. */
export const door = ({ types = JSON_ONLY, headers = '' } = {}) => function playerDoor(req, res, next) {
  const { origin } = req.headers, ours = isOurs(origin);
  res.locals.ownCors = true;
  res.set({ Vary: 'Origin', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-site' });
  if (ours) res.set({ 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Expose-Headers': 'Retry-After' });
  if (req.method === 'OPTIONS') {
    if (ours) res.set({ 'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE', 'Access-Control-Allow-Headers': `Content-Type, X-Player, X-Client-Key${headers}`, 'Access-Control-Max-Age': '600' });
    return res.status(204).end();
  }
  const reads = req.method === 'GET' || req.method === 'HEAD';
  const fine = ours && (reads || (req.get('x-player') === '1' && types.test(req.get('content-type') ?? '')));
  if (!fine) return refuse(res, 403, 'FORBIDDEN', NO, { error: { code: 'FORBIDDEN' } });
  res.locals.playerDoor = true;
  return next();
};
export const playerDoor = door();

// ── The cookie ──────────────────────────────────────────────────

const COOKIE = 'sid_player';
const FOUND = new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9_-]{43})(?=;|$)`);
const RULES = `Path=/api; HttpOnly; SameSite=Strict${live ? '; Secure' : ''}`;

export const readCookie = (req) => FOUND.exec(req.headers.cookie ?? '')?.[1] ?? null;
export const setCookie = (res, token, days) => res.setHeader('Set-Cookie', `${COOKIE}=${token}; Max-Age=${days * 86_400}; ${RULES}`);
export const clearCookie = (res) => res.setHeader('Set-Cookie', `${COOKIE}=; Max-Age=0; ${RULES}`);
