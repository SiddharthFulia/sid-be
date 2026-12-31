// The website has its own list of the games. Every one of them must have a heart that
// the server knows, and the server none that the website doesn't. Reads the website's
// code: next to this folder, or named in PORTFOLIO_DIR. Else skipped.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const site = path.resolve(process.env.PORTFOLIO_DIR || fileURLToPath(new URL('../../../portfolio', import.meta.url)));
const file = path.join(site, 'src/components/arcade/gameRegistry.js');
const skip = fs.existsSync(file) ? false : 'no website folder here';

await import('../ownFolder.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');

test('the website and the server know the same games', { skip }, async () => {
  const { ON_THE_PAGE, PLAYABLE } = await import('../../services/games/playable.js');
  const { PLAYABLE_GAMES } = await import(pathToFileURL(file).href);
  assert.deepEqual([...PLAYABLE_GAMES.map((g) => g.slug), 'chess', 'runner'].sort(), [...ON_THE_PAGE].sort());
  const { GAMES } = await import('../../services/rooms/shared/games/list.js');   // held against the website's by tests/rooms
  assert.deepEqual([...PLAYABLE].filter((g) => !ON_THE_PAGE.has(g)), Object.keys(GAMES).map((id) => `play-${id}`));
});
