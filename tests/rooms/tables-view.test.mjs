// What a page is told of a table game: enough to play ahead, and nothing of what the
// computer player takes its chance from.
import '../ownFolder.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { GAMES, cleanOptions } from '../../services/rooms/shared/games/list.js';

const FIELDS = {
  chess: 'base check end fen first last sans since',
  'connect-four': 'board first last line side won',
  reversi: 'board first laid last over passed side',
  checkers: 'board calm first last side won',
  'nine-mens-morris': 'board does end first flying gone idle last lastFrom lastMove millRepeat millWeight mustRemove onBoard opened phase placed turn winner won',
  'chinese-checkers': 'board end first last moves out seats side won',
};
const tables = Object.keys(GAMES).filter((id) => GAMES[id].kind === 'turns');
const plain = (x) => JSON.parse(JSON.stringify(x));

test('every table game says which fields a page gets, and sends no others', async (t) => {
  assert.deepEqual(tables.sort(), Object.keys(FIELDS).sort());
  for (const id of tables) {
    const { default: game } = await import(`../../services/rooms/shared/games/${id}.js`);
    for (const seats of GAMES[id].seats) {
      const [a, b] = [5, 987654321].map((seed) => game.create({ options: cleanOptions(id, {}), seats, seed, first: 1 }));
      let page = plain(game.view(a, 0)), moves = 0;
      while (!game.over(a) && moves < 12) {
        for (let seat = 0; seat < seats; seat++) assert.deepEqual(Object.keys(plain(game.view(a, seat))).sort().join(' '), FIELDS[id], id);
        assert.deepEqual(plain(game.view(a, 0)), plain(game.view(b, 0)), `${id}: another seed, the same view`);
        const seat = game.turn(a), move = game.bot(plain(a), seat, 1);
        for (const s of [a, b, page]) assert.equal(game.move(s, seat, move), null);
        assert.deepEqual(plain(page), plain(game.view(a, 0)), `${id}: a page that plays ahead is where the server is`);
        page = plain(game.view(a, 0));
        moves++;
      }
      assert.ok(moves > 8, `${id}: ${moves} moves`);
    }
    t.diagnostic(id);
  }
});
