// The ceiling for all saved games together, here 1 MB instead of 500.
import '../ownFolder.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

process.env.CHESS_MOST_MB = '1';
const { aGame, browser, close, db } = await import('./stack.mjs');
const { spaceTaken } = await import('../../services/chess/gameSpace.js');
after(close);

const FULL = 'The room for saved games is full, so no more can be saved right now.';
const long = 'x'.repeat(100_000), now = new Date().toISOString();
const really = () => db.prepare('SELECT COUNT(*) * 1024 + SUM(length(CAST(pgn AS BLOB)) + COALESCE(length(CAST(movesUci AS BLOB)), 0)) FROM chess_games').pluck().get();
const games = () => db.prepare('SELECT COUNT(*) FROM chess_games').pluck().get();
db.prepare("INSERT INTO chess_games (name, pgn, fen, mode, createdAt, updatedAt) VALUES ('Old', ?, 'x', 'play', ?, ?)").run('é'.repeat(250_000), now, now);
const anna = browser(), boris = browser(), ids = [];

test('games are taken in up to the ceiling, those from before count too, and then it says why not', async () => {
  for (let i = 0; i < 5; i++) { const { status, data } = await anna('POST', '/games', aGame({ pgn: long })); assert.equal(status, 200); ids.push(data.id); }
  const small = (await anna('POST', '/games', aGame())).data.id, before = games(); ids.push(small);
  assert.equal(spaceTaken(), really());
  for (const [ask, method, path, body] of [
    [anna, 'POST', '/games', aGame({ pgn: long })], [boris, 'POST', '/games', aGame({ pgn: long })],
    [boris, 'POST', '/games/bulk', { collection: 'x', games: Array(60).fill(aGame()) }],      // short ones, but sixty of them
    [boris, 'POST', '/games/bulk', { collection: 'x', games: Array(3).fill(aGame({ movesUci: 'x'.repeat(20_000) })) }],
    [anna, 'PATCH', `/games/${small}`, { pgn: long }],
  ]) {
    const no = await ask(method, path, body);
    assert.deepEqual([no.status, no.code, no.message, no.data], [507, 'FULL', FULL, null], `${method} ${path}`);
  }
  assert.deepEqual([games(), spaceTaken()], [before, really()], 'nothing of them is stored or counted');
  assert.equal((await boris('POST', '/games', aGame())).status, 200, 'a small one still fits');
});

test('names, shorter games and deleting always work, and make room again', async () => {
  assert.equal((await anna('PATCH', `/games/${ids[0]}`, { name: 'Renamed' })).data.name, 'Renamed');
  assert.equal((await anna('PATCH', `/games/${ids[0]}`, { pgn: '1. é4 *', movesUci: 'e2e4' })).status, 200);
  assert.equal(spaceTaken(), really());
  assert.equal((await boris('POST', '/games', aGame({ pgn: long }))).status, 200, 'the place of the long one');
  assert.equal((await boris('POST', '/games', aGame({ pgn: long }))).status, 507);
  assert.equal((await boris('DELETE', `/games/${ids[1]}`)).status, 404); assert.equal(spaceTaken(), really());
  assert.equal((await anna('DELETE', `/games/${ids[1]}`)).status, 200); assert.equal(spaceTaken(), really());
  assert.equal((await anna('POST', '/games/bulk', { collection: 'x', games: [aGame({ pgn: 'é'.repeat(45_000) }), aGame()] })).status, 200);
  assert.equal(spaceTaken(), really());
});

test('an online match is played to its end when no copy of it can be kept', async () => {
  const fill = async (ask, pgn) => { let last; do last = await ask('POST', '/games', aGame({ pgn })); while (last.status === 200); return last.status; };
  assert.deepEqual([await fill(boris, 'x'.repeat(4000)), await fill(anna, 'x')], [507, 507]);
  const before = games(), { data: { matchId, whiteSession } } = await anna('POST', '/matches', { whiteName: 'W' });
  const { data: { blackSession } } = await boris('POST', `/matches/${matchId}/join`, { blackName: 'B' });
  assert.equal((await anna('POST', `/matches/${matchId}/move`, { session: whiteSession, uci: 'e2e4' })).status, 200);
  const { data: over } = await boris('POST', `/matches/${matchId}/resign`, { session: blackSession });
  assert.deepEqual([over.result, over.saved, (await anna('GET', `/matches/${matchId}?session=${whiteSession}`)).data.saved], ['1-0', false, false]);
  assert.deepEqual([games(), spaceTaken()], [before, really()]);
});
