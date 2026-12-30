// The rules of every game that is there: shared/games/<id>.js. A game that is only in
// the list, without rules, can't be opened yet.

import fs from 'fs';
import { GAMES } from './shared/games/list.js';

export { GAMES };
const rules = new Map();      // id -> { play: the rules, url: where a worker thread finds them }

export async function addGame(id, url) { rules.set(id, { play: (await import(url)).default, url: String(url) }); }
export const rulesOf = (id) => rules.get(id);
export const hasGame = (id) => typeof id === 'string' && Object.hasOwn(GAMES, id) && rules.has(id);

export async function loadGames() {
  for (const id of Object.keys(GAMES)) {
    const url = new URL(`./shared/games/${id}.js`, import.meta.url);
    if (!rules.has(id) && fs.existsSync(url)) await addGame(id, url.href);
  }
  return [...rules.keys()];
}
