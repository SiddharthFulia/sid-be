// The catalogue of everything this server answers. One file per section, one entry
// per route, in the words of entry.js. tests/routes/catalog.test.mjs compares it with
// the running app: a route without an entry fails there, and an entry without a route.
//
// Read by
//   GET /api/admin/api-guide    all of it, for the owner (Settings, APIs)
//   GET /api/api-catalog        what every visitor may call, in the older fields
//   services/metrics            the name under which a request is counted (names.js)
//   services/agents/tools       so that the System Oracle names the right sources
//
// Addresses stand here as patterns. Never a key, never the ID of anything.

import { FLOW } from './flow.js';
import { SECTIONS } from './sections.js';
import people from './people.js';
import games from './games.js';
import chat from './chat.js';
import words from './words.js';
import pictures from './pictures.js';
import players from './players.js';
import video from './video.js';
import editor from './editor.js';
import space3d from './space3d.js';
import vision from './vision.js';
import tools from './tools.js';
import lookups from './lookups.js';
import world from './world.js';
import lab from './lab.js';
import algo from './algo.js';
import judge from './judge.js';
import ml from './ml.js';
import worker from './worker.js';
import site from './site.js';
import owner from './owner.js';

export const API_CATALOG = [people, games, players, chat, words, pictures, video, editor, space3d, vision, tools, lookups, world, lab, algo, judge, ml, worker, site, owner].flat();

/** For the owner: everything. */
export const guide = () => ({ sections: SECTIONS, entries: API_CATALOG, flow: FLOW });

// For everybody: what a visitor may call, in the fields it always had. Nothing of the
// owner, of the PC with the graphics card or of the live camera, and no lines.
const PUBLIC = API_CATALOG
  .filter((e) => e.who === 'everyone' && e.method !== 'SOCKET' && e.section !== 'owner' && e.category !== 'sentinel')
  .map(({ section, what, page, who, limit, service, ...old }) => old);
export const publicCatalog = (category = '') => ({
  entries: category ? PUBLIC.filter((e) => e.category === category) : PUBLIC,
  countByCategory: countByCategory(PUBLIC),
});

const sections = new Map(API_CATALOG.map((e) => [`${e.method} ${e.endpoint}`, e.section]));
/** The section a request is counted in. What isn't there at all belongs to the site itself. */
export const sectionOf = (endpoint, method) => sections.get(`${method} ${endpoint}`) || (endpoint.startsWith('/api/admin/') ? 'owner' : 'site');

export function countByCategory(entries = API_CATALOG) {
  const out = {};
  for (const e of entries) out[e.category] = (out[e.category] || 0) + 1;
  return out;
}
