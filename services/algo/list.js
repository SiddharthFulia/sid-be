// Which questions there are, and in which topics and level. scripts/copy-algo.mjs takes that from the website. It changes
// only with a new version of the server, so it is read once.

import fs from 'fs';
import { fileURLToPath } from 'url';
import { levelId } from './words.js';

const FILE = process.env.ALGO_LIST || fileURLToPath(new URL('../judge/shared/list.json', import.meta.url));

let list = null;
/** slug -> { section, level, sections }. `sections`: every topic it stands in, its own first. Empty when there is no list. */
export function questions() {
  if (list) return list;
  let slugs = {};
  try { ({ slugs } = JSON.parse(fs.readFileSync(FILE, 'utf8'))); } catch { /* then nobody can star anything, and the routes say that */ }
  list = new Map(Object.entries(slugs).map(([slug, q]) => [slug, { section: q.section, level: levelId(q.level), sections: [...new Set([q.section, ...(q.sections ?? [])])] }]));
  return list;
}
