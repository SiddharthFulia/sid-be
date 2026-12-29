import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { bulkCreateGames, deleteGame, listGames } from '../../services/chess/gameStore.js';
import { getGames } from '../../controllers/chess/index.js';

// A variant name of its own keeps these rows apart from whatever is in the local database.
const variant = `test-${Date.now().toString(36)}`;
const ids = bulkCreateGames(Array.from({ length: 230 }, (_, i) => ({ name: `Game ${i}`, variant, result: i % 2 ? '1-0' : '0-1' })), null);
after(() => ids.forEach((id) => deleteGame(id)));

const ask = (query) => {
  let body;
  const res = { status() { return this; }, json(b) { body = b; return this; } };
  getGames({ query }, res);
  return body.data;
};

test('every saved game can be reached, each one once', () => {
  const seen = [];
  for (let offset = 0; ; ) {
    const page = ask({ variant, limit: '200', offset: String(offset) });
    assert.equal(page.total, 230);
    if (!page.items.length) break;
    seen.push(...page.items.map((g) => g.id));
    offset += page.items.length;
  }
  assert.equal(seen.length, 230);
  assert.equal(new Set(seen).size, 230);
});

test('the total counts what the filter leaves', () => {
  const page = ask({ variant, result: '1-0', limit: '10' });
  assert.equal(page.items.length, 10);
  assert.equal(page.total, 115);
});

test('a strange offset counts as none', () => {
  const first = listGames({ variant, limit: 1 }).items[0].id;
  for (const offset of ['-5', 'abc', '', undefined, ['x']]) assert.equal(listGames({ variant, limit: 1, offset }).items[0].id, first);
});
