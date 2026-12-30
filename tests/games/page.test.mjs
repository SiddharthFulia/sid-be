// The website has its own list of the games with a scoreboard. It must be the
// same as the one here, or a game offers something that is refused. Reads the
// website's code: next to this folder, or named in PORTFOLIO_DIR. Else skipped.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const site = path.resolve(process.env.PORTFOLIO_DIR || fileURLToPath(new URL('../../../portfolio', import.meta.url)));
const file = path.join(site, 'src/components/arcade/scoreboard/boards.js');
const skip = fs.existsSync(file) ? false : 'no website folder with scoreboards here';

await import('../ownFolder.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');

test('the website and the server know the same scoreboards', { skip }, async () => {
  const page = await import(pathToFileURL(file).href);
  const here = await import('../../services/games/boards.js');
  assert.deepEqual(Object.keys(page.BOARDS).sort(), Object.keys(here.BOARDS).sort());
  assert.deepEqual([...page.MODES], here.DIFFICULTIES);
  assert.deepEqual(page.PEOPLE.map((p) => p.id), here.FIGURES);
  for (const [game, board] of Object.entries(page.BOARDS)) {
    assert.equal(board.kind, here.BOARDS[game].kind, game);
    assert.deepEqual(page.peopleOf(board).map((p) => p.id), here.BOARDS[game].figures, game);
  }
});
