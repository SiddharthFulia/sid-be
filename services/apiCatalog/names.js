// The name under which a request is counted: always an address with its places for
// IDs left open (/api/chess/games/:id), never the address somebody really asked for.
// That one may hold an ID or a key, and there would be no end of different ones.

import { API_CATALOG } from './index.js';

export const UNKNOWN = '/api/*';      // whatever isn't there, all together

// The lookups take one to four words behind their name; for the guide that is one address.
const SAME = new Map(['/:a', '/:a/:b', '/:a/:b/:c', '/:a/:b/:c/:d'].map((more) => [`/api/osint/tool/:name${more}`, '/api/osint/tool/:name']));
export const theOne = (endpoint) => SAME.get(endpoint) || endpoint;

const whole = new Set(), open = new Map();      // open: '/api/chess' -> [{ test, endpoint }]
const start = (path) => path.split('/', 3).join('/');
for (const [address, endpoint] of [...new Set(API_CATALOG.map((e) => e.endpoint))].map((e) => [e, e]).concat([...SAME])) {
  whole.add(endpoint);
  if (!/[:*]/.test(address)) continue;
  const test = new RegExp(`^${address.replace(/[.]/g, '\\.').replace(/\*$/, '.+').replace(/:\w+/g, '[^/]+')}/?$`, 'i');
  if (!open.has(start(endpoint))) open.set(start(endpoint), []);
  open.get(start(endpoint)).push({ test, endpoint });
}
// What is open to its end comes last, so that the ones named in full go first.
for (const list of open.values()) list.sort((a, b) => a.endpoint.includes('*') - b.endpoint.includes('*'));

/** The entry that this address belongs to, or null. */
export function entryFor(path) {
  if (whole.has(path) && !path.includes(':')) return path;
  return open.get(start(path))?.find((e) => e.test.test(path))?.endpoint ?? null;
}

const pathOf = (req) => String(req.originalUrl || '').split('?', 1)[0];

/**
 * Asked when the answer is out. Express knows the route by then, unless the request was
 * turned away before one was looked for: no key, or an address that isn't there. A route
 * that is open at its end (/proxy/*) is counted by its source, if the catalogue names it.
 */
export function endpointOf(req) {
  const route = [req.route?.path].flat()[0];
  const endpoint = typeof route === 'string' ? theOne(`${req.baseUrl || ''}${route}`.replace(/\/+$/, '')) : '';
  if (whole.has(endpoint) && !endpoint.includes('*')) return endpoint;
  // After an error that no route handled itself, baseUrl is empty again and the name is only half of it.
  return entryFor(pathOf(req)) || (endpoint.startsWith('/api/') ? endpoint : UNKNOWN);
}
