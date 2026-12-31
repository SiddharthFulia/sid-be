// Whose saved games these are: every browser has its own, the vault has all.
import { aGame, browser, close, db, keys, logged, oldPage, vault } from './stack.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { LIMITS } from '../../services/chess/gameInput.js';

after(close);
const rowOf = (id) => db.prepare('SELECT * FROM chess_games WHERE id = ?').get(id);
const names = (answer) => answer.data.items.map((g) => g.name);

test('a browser sees the games it saved, and nobody else does', async () => {
  const [anna, boris] = [browser(), browser()];
  const { data: game } = await anna('POST', '/games', aGame({ name: "Anna's" }));
  await boris('POST', '/games', aGame({ name: "Boris's" }));
  const list = await anna('GET', '/games');
  assert.deepEqual([names(list), list.data.total, list.data.scope], [["Anna's"], 1, 'browser']);
  assert.deepEqual(names(await boris('GET', '/games')), ["Boris's"]);
  assert.equal((await anna('GET', `/games/${game.id}`)).data.name, "Anna's");
  assert.equal(list.headers.get('cache-control'), 'no-store');
});

test("somebody else's game looks like one that does not exist", async () => {
  const [anna, boris] = [browser(), browser()];
  const { data: { id } } = await anna('POST', '/games', aGame());
  const none = await boris('GET', '/games/999999');
  assert.equal(none.status, 404);
  for (const ask of [boris, oldPage]) {
    for (const [method, body] of [['GET'], ['PATCH', { name: 'Mine now', pgn: 'x' }]]) {
      const answer = await ask(method, `/games/${id}`, body);
      assert.deepEqual([answer.status, answer.text], [404, none.text], method);
    }
  }
  assert.deepEqual([(await boris('DELETE', `/games/${id}`)).status, rowOf(id).name, rowOf(id).pgn], [404, 'A game', '1. e4 e5 *']);
});

test('one can rename and delete their own games', async () => {
  const anna = browser();
  const { data: { id } } = await anna('POST', '/games', aGame());
  assert.equal((await anna('PATCH', `/games/${id}`, { name: '  A better name ' })).data.name, 'A better name');
  assert.deepEqual((await anna('DELETE', `/games/${id}`)).data, { ok: true });
  assert.deepEqual([(await anna('GET', `/games/${id}`)).status, (await anna('DELETE', `/games/${id}`)).status], [404, 404]);
});

test('a change can not set the owner, the number or the dates', async () => {
  const [anna, boris] = [browser(), browser()];
  const { data: { id } } = await anna('POST', '/games', aGame());
  const before = rowOf(id);
  for (const field of ['ownerHash', 'ownerhash', 'ownerHash = NULL --', 'id', 'createdAt', '__proto__']) {
    const answer = await anna('PATCH', `/games/${id}`, JSON.parse(`{ ${JSON.stringify(field)}: "7", "vault": 1 }`));
    assert.equal(answer.status, 200, field);
  }
  assert.deepEqual(rowOf(id), before);
  await anna('PATCH', `/games/${id}`, { name: 'Renamed', ownerHash: null, updatedAt: '1999' });
  assert.deepEqual([rowOf(id).name, rowOf(id).ownerHash, rowOf(id).updatedAt > '2000'], ['Renamed', before.ownerHash, true]);
  const { data: other } = await boris('POST', '/games', aGame({ ownerHash: before.ownerHash, id }));
  assert.notEqual(other.id, id);
  assert.notEqual(rowOf(other.id).ownerHash, before.ownerHash);
});

test('strange numbers of games', async () => {
  const anna = browser();
  const { data: { id } } = await anna('POST', '/games', aGame());
  for (const strange of [`${id} OR 1`, `${id} OR 1=1`, `${id};`, `${id}.0`, `0${id}`, `+${id}`, ` ${id}`, `${id}e0`, '0', '-1', `-${id}`, '1e9', '9'.repeat(15), '9'.repeat(40), 'NaN', 'null', '%00', "1'", '*']) {
    for (const [method, body] of [['GET'], ['PATCH', { name: 'x' }], ['DELETE']]) {
      const answer = await anna(method, `/games/${encodeURIComponent(strange)}`, body);
      assert.equal(answer.status, 404, `${method} ${strange}`);
    }
  }
  assert.equal(rowOf(id).name, 'A game');
});

test('the vault reaches every game, also the ones without an owner', async () => {
  const anna = browser();
  const { data: { id } } = await anna('POST', '/games', aGame({ name: 'With a key' }));
  const { data: { id: ownerless } } = await oldPage('POST', '/games', aGame({ name: 'Without a key' }));
  const list = await vault('GET', '/games?limit=200');
  assert.equal(list.data.scope, 'everyone');
  assert.equal(list.data.total, db.prepare('SELECT COUNT(*) AS n FROM chess_games').get().n);
  for (const name of ['With a key', 'Without a key']) assert.ok(names(list).includes(name));
  assert.equal((await vault('GET', `/games/${ownerless}`)).status, 200);
  assert.equal((await vault('PATCH', `/games/${id}`, { name: 'Renamed by the vault' })).data.name, 'Renamed by the vault');
  assert.equal((await anna('GET', `/games/${id}`)).data.name, 'Renamed by the vault');
  assert.equal((await vault('DELETE', `/games/${ownerless}`)).status, 200);
  assert.equal(rowOf(ownerless), undefined);
});

test('a page that sends no key: saving works, the list is empty, deleting asks for the vault', async () => {
  const saved = await oldPage('POST', '/games', aGame({ name: 'From an old tab' }));
  assert.deepEqual([saved.status, saved.data.name, saved.data.id > 0], [200, 'From an old tab', true]);
  assert.deepEqual((await oldPage('POST', '/games/bulk', { collection: 'Old', games: [aGame()] })).data, { saved: 1, collection: 'Old' });
  assert.deepEqual((await oldPage('GET', '/games')).data, { items: [], total: 0, scope: 'browser', saving: true });
  const gone = await oldPage('DELETE', `/games/${saved.data.id}`);
  assert.deepEqual([gone.status, gone.code], [401, 'VAULT_REQUIRED']);
  assert.ok(!names(await browser()('GET', '/games')).includes('From an old tab'));
});

test('what is no key counts as none', async () => {
  const { data: { id } } = await oldPage('POST', '/games', aGame());
  const anna = browser();
  await anna('POST', '/games', aGame());
  const stored = db.prepare('SELECT ownerHash FROM chess_games WHERE ownerHash IS NOT NULL').get().ownerHash;
  for (const key of ['', 'short', 'x'.repeat(101), `${anna.key}, ${anna.key}`, `${anna.key}'`, 'null', "' OR 1=1 --".padEnd(30)]) {
    const ask = browser(key);
    assert.equal((await ask('GET', '/games')).data.total, 0, key);
    assert.equal((await ask('GET', `/games/${id}`)).status, 404, key);
  }
  // Reading a hash somewhere is not enough to be that browser, and capitals are another key.
  for (const key of [stored, anna.key.toUpperCase().replace(/^/, 'A')]) assert.equal((await browser(key)('GET', '/games')).data.total, 0);
});

test('every game can be reached, each one once, and the total counts what the filter leaves', async () => {
  const [anna, boris] = [browser(), browser()];
  const many = (n) => Array.from({ length: n }, (_, i) => aGame({ name: `Game ${i}`, result: i % 2 ? '1-0' : '0-1' }));
  assert.deepEqual((await anna('POST', '/games/bulk', { collection: ' Club night ', games: many(230) })).data, { saved: 230, collection: 'Club night' });
  await boris('POST', '/games/bulk', { collection: 'Club night', games: many(3) });
  const seen = [];
  for (;;) {
    const { data } = await anna('GET', `/games?limit=200&offset=${seen.length}`);
    assert.equal(data.total, 230);
    if (!data.items.length) break;
    seen.push(...data.items.map((g) => g.id));
  }
  assert.deepEqual([seen.length, new Set(seen).size], [230, 230]);
  const won = (await anna('GET', '/games?result=1-0&limit=10')).data;
  assert.deepEqual([won.items.length, won.total], [10, 115]);
  for (const offset of ['-5', 'abc', '']) assert.equal((await anna('GET', `/games?limit=1&offset=${offset}`)).data.items[0].id, seen[0]);
  assert.equal((await boris('GET', '/games')).data.total, 3);
});

test('a PGN has a largest size, alone and in a file', async () => {
  const anna = browser();
  const most = 'x'.repeat(LIMITS.pgn);
  assert.equal((await anna('POST', '/games', aGame({ pgn: most }))).status, 200);
  const { data: { id } } = await anna('POST', '/games', aGame());
  for (const answer of [await anna('POST', '/games', aGame({ pgn: `${most}x` })), await anna('PATCH', `/games/${id}`, { pgn: `${most}x` })]) {
    assert.deepEqual([answer.status, answer.message], [413, 'this game is too long, 100,000 characters is the most']);
  }
  const bulk = await anna('POST', '/games/bulk', { collection: 'Long', games: [aGame(), aGame({ pgn: `${most}x` })] });
  assert.deepEqual([bulk.status, bulk.message], [413, 'game 2 is too long, 100,000 characters is the most']);
  assert.equal((await anna('GET', '/games')).data.total, 2);
});

test('a file has a largest number of games and a largest size', async () => {
  const anna = browser(undefined, null);
  const upload = (games, collection = 'A file') => anna('POST', '/games/bulk', { collection, games });
  const over = await upload(Array(LIMITS.games + 1).fill(aGame()));
  assert.deepEqual([over.status, over.message], [413, '501 games are too many, 500 at once is the most']);
  const heavy = await upload(Array(51).fill(aGame({ pgn: 'x'.repeat(LIMITS.pgn) })));
  assert.deepEqual([heavy.status, heavy.message], [413, 'the games are too long together, 5,000,000 characters is the most']);
  const moves = await upload(Array(251).fill(aGame({ movesUci: 'x'.repeat(20_000) })));
  assert.deepEqual([moves.status, moves.message], [413, heavy.message], 'the moves count too');
  assert.equal((await anna('GET', '/games')).data.total, 0);
  assert.equal((await upload(Array(LIMITS.games).fill(aGame()))).data.saved, 500);
  for (const [games, collection] of [[[]], ['x'], [[null]], [[{ name: 'no pgn' }]], [[aGame()], ' '], [[aGame()], 'x'.repeat(81)], [[aGame({ name: 'x'.repeat(81) })]]]) assert.equal((await upload(games, collection)).status, 400);
  assert.equal((await anna('GET', '/games')).data.total, 500);
});

test('other fields have a kind and a size too', async () => {
  const anna = browser();
  const wrong = { name: 'x'.repeat(81), fen: 'x'.repeat(201), movesUci: 'x'.repeat(20_001), side: {}, mode: ['play'], variant: 'x'.repeat(61), engineStrength: '1500', moveCount: 1.5, result: true };
  for (const [field, value] of Object.entries(wrong)) assert.equal((await anna('POST', '/games', aGame({ [field]: value }))).status, 400, field);
  assert.equal((await anna('GET', '/games')).data.total, 0);
  // Exactly what the page sends for a game against the engine.
  const { data } = await anna('POST', '/games', aGame({ side: 'white', mode: 'crazyhouse/human-vs-human', engineName: null, engineType: null, engineStrength: null, timeControl: 'blitz32', result: '*', variant: 'crazyhouse', startFen: null, movesUci: 'e2e4 e7e5 P@e4' }));
  assert.deepEqual([data.variant, data.movesUci, data.timeControl, data.engineStrength], ['crazyhouse', 'e2e4 e7e5 P@e4', 'blitz32', null]);
});

test('the key and its hash are in no answer, no row and no log', async () => {
  const anna = browser();
  const { data: { id }, text: saved } = await anna('POST', '/games', aGame());
  const hash = rowOf(id).ownerHash;
  assert.match(hash, /^[0-9a-f]{64}$/);
  const answers = [saved];
  for (const [method, path, body] of [['GET', '/games'], ['GET', `/games/${id}`], ['PATCH', `/games/${id}`, {}], ['PATCH', `/games/${id}`, { name: 'x' }], ['PATCH', `/games/${id}`, { pgn: 5 }]]) answers.push((await anna(method, path, body)).text);
  answers.push((await vault('GET', '/games?limit=200')).text, (await vault('GET', `/games/${id}`)).text);
  for (const text of answers) assert.ok(!text.includes(hash) && !text.includes(anna.key) && !text.includes('ownerHash'), text.slice(0, 200));
  const rows = JSON.stringify(db.prepare('SELECT * FROM chess_games').all());
  const real = keys.filter((key) => /^[0-9a-f]{48}$/.test(key));
  assert.ok(real.length > 10);
  for (const key of real) assert.ok(!rows.includes(key) && !logged.join('\n').includes(key));
});
