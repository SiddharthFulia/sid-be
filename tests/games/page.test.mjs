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
    assert.deepEqual(board.modes, here.BOARDS[game].difficulties, game);
    assert.deepEqual((board.levels ?? [{ key: '' }]).map((l) => l.key), here.BOARDS[game].levels, game);
    assert.deepEqual(page.peopleOf(board).map((p) => p.id), here.BOARDS[game].figures, game);
  }
});

test('no level of Rush Hour is held to more moves than it needs', { skip }, async () => {
  const { BOARDS, DIFFICULTIES } = await import('../../services/games/boards.js');
  const { LEVELS } = await import(pathToFileURL(path.join(site, 'src/pages/arcade/RushHour/levels.js')).href);
  for (const difficulty of DIFFICULTIES) for (const [i, level] of LEVELS[difficulty].entries()) {
    const fewest = Number(level.slice(0, 2)), list = { difficulty, level: String(i + 1) };
    assert.ok(BOARDS['rush-hour'].fits(fewest, 60, list) && !BOARDS['rush-hour'].fits(fewest - 1, 60, list), `${difficulty} ${i + 1}: ${fewest}`);
  }
});

// These two have a highest score, so the best round there can be is played here.
test('the best round of Rhythm Tap and of Whack-a-Mole still goes on the board', { skip }, async () => {
  const { BOARDS, DIFFICULTIES } = await import('../../services/games/boards.js');
  const rules = (game) => import(pathToFileURL(path.join(site, `src/pages/arcade/${game}/rules.js`)).href);
  const rhythm = await rules('rhythm');
  for (const [i, song] of rhythm.TRACKS.entries()) for (const difficulty of DIFFICULTIES) {
    const cfg = rhythm.DIFFICULTIES[difficulty], run = rhythm.newRun(rhythm.fitTrack(song, cfg), cfg), list = { difficulty, level: String(i + 1) };
    for (const note of run.notes) rhythm.tap(run, note.lane, note.t);
    assert.ok(BOARDS['rhythm-tap'].fits(run.score, 60, list), `${song.name}, ${difficulty}: ${run.score}`);
    assert.ok(!BOARDS['rhythm-tap'].fits(run.score + 1, 60, list), `${song.name}, ${difficulty}: more than ${run.score}`);
  }
  const whack = await rules('whack');
  for (const difficulty of DIFFICULTIES) for (let n = 0; n < 40; n++) {
    const run = whack.newRound(whack.DIFFICULTIES[difficulty], (what, at) => { if (what === 'up') whack.strike(run, at.i); });
    whack.pass(run, 100_000);
    assert.ok(run.over && BOARDS.whack.fits(run.score, 60, { difficulty }), `${difficulty}: ${run.score}`);
  }
});
