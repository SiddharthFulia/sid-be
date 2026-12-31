// The owner columns wait for a good copy of the database (services/chess/owners.js). What chess
// does where copies are made and there is none yet, and what happens as soon as there is one.
import { contents, root, same, start } from '../dbCopies/stand.mjs';
import path from 'node:path';
import { changesFor } from '../../services/dbCopies/tables.js';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

process.env.COPIES = 'on';
const { aGame, aPuzzle, anOldPlayer, browser, close, db, logged, oldPage, vault } = await import('./stack.mjs');
after(close);

const F = { cwd: process.cwd() }, file = path.resolve('data/sid.db');
const deploy = (env) => start(F, 'scripts/copy-before-deploy.mjs', [], { COPIES: 'on', ...env });
const owners = () => ['chess_games', 'chess_matches', 'chess_puzzle_users'].flatMap((t) => db.prepare('SELECT name FROM pragma_table_info(?)').pluck().all(t).filter((c) => /ownerHash/i.test(c)));
const NOT_NOW = 'Saving is not possible at the moment. Please try again later.';
const now = new Date().toISOString();
for (const name of ['One', 'Two']) db.prepare("INSERT INTO chess_games (name, pgn, fen, mode, createdAt, updatedAt) VALUES (?, '1. e4 *', 'x', 'play', ?, ?)").run(name, now, now);
const player = anOldPlayer('Anna'), attempt = { userId: player, puzzleId: aPuzzle('P1', 1300), success: true, difficulty: 'easy' };

/** Every row but the counters of the limits: those count each try. */
const kept = () => { const all = contents(file); delete all.counts.swarm_rate; delete all.rows.swarm_rate; return all; };

/** Everything a visitor can do with saved games and puzzles while the columns are missing. */
async function waits() {
  const before = kept(), anna = browser();
  for (const ask of [anna, oldPage]) {
    assert.deepEqual((await ask('GET', '/games')).data, { items: [], total: 0, scope: 'browser', saving: false });
    assert.equal((await ask('GET', '/games/1')).status, 404);
    for (const [method, at, body] of [['POST', '/games', aGame()], ['POST', '/games/bulk', { collection: 'x', games: [aGame()] }], ['PATCH', '/games/1', { name: 'Mine' }]]) {
      const { status, message, data } = await ask(method, at, body);
      assert.deepEqual([status, message, data], [503, NOT_NOW, null], `${method} ${at}`);
    }
    // What is wrong with the game itself is still said.
    assert.equal((await ask('POST', '/games', aGame({ pgn: 'x'.repeat(100_001) }))).status, 413);
    assert.equal((await ask('PATCH', '/games/1', { moveCount: 'x' })).status, 400);
    const { data } = await ask('POST', '/puzzles/attempt', attempt);
    assert.deepEqual([data.counted, data.newRating, data.ratingDelta], [false, 1234, 0]);
    assert.equal((await ask('GET', `/puzzles/next?userId=${player}&difficulty=easy`)).data.puzzleId, 'P1');
    assert.equal((await ask('GET', `/puzzles/stats?userId=${player}`)).data.rating, 1234);
    assert.deepEqual((await ask('GET', '/puzzles/users')).data.items.map((p) => [p.name, p.mine]), [['Anna', false]]);
  }
  assert.equal((await anna('DELETE', '/games/1')).status, 404); assert.equal((await oldPage('DELETE', '/games/1')).status, 401);
  assert.deepEqual((({ status, message }) => [status, message])(await anna('POST', '/puzzles/users', { name: 'New' })), [503, NOT_NOW]);
  const all = (await vault('GET', '/games')).data;
  assert.deepEqual([all.items.map((g) => g.name).sort(), all.total, all.scope, all.saving], [['One', 'Two'], 2, 'everyone', false]);
  assert.equal((await vault('GET', '/games/1')).data.name, 'One');
  same(kept(), before); assert.deepEqual(owners(), []);
}

/** A match from the first to the last request. */
async function plays(white, black) {
  const { data: { matchId, whiteSession } } = await white('POST', '/matches', { whiteName: 'W' });
  assert.ok((await white('GET', '/matches/lobby/live')).data.items.some((m) => m.id === matchId));
  const { data: { blackSession } } = await black('POST', `/matches/${matchId}/join`, { blackName: 'B' });
  return async () => {
    for (const [ask, session, uci] of [[white, whiteSession, 'e2e4'], [black, blackSession, 'e7e5']]) assert.equal((await ask('POST', `/matches/${matchId}/move`, { session, uci })).status, 200);
    assert.equal((await black('POST', `/matches/${matchId}/resign`, { session: blackSession })).data.result, '1-0');
    const seen = await white('GET', `/matches/${matchId}`); assert.equal(seen.data.status, 'completed'); assert.ok(!/OwnerHash/.test(seen.text));
  };
}
const games = () => db.prepare('SELECT COUNT(*) AS n FROM chess_games').get().n;

test('without a copy: nobody gets at the old games, nothing is saved or changed, and it says so', waits);

test('without a copy an online match is played to its end, and kept for nobody', async () => {
  const goOn = await plays(browser(), browser()); await goOn();
  assert.equal(games(), 2); assert.deepEqual(owners(), []);
  assert.ok(!logged.some((l) => /chess .* failed|could not be added/.test(l)), logged.join('\n'));
});

let running;
const [white, black] = [browser(), browser()];
test('a deploy whose copy failed does not run the change', async () => {
  assert.deepEqual(changesFor(db, root).filter((what) => what.includes('chess')), ['index idx_chess_games_owner', 'column chess_games.ownerHash', 'column chess_matches.blackOwnerHash', 'column chess_matches.whiteOwnerHash', 'column chess_puzzle_users.ownerHash'], 'a deploy makes a copy because of them');
  const hook = deploy({ TEST_FREE_BYTES: '1000' }); await hook.ended; assert.match(hook.log, /NOT made: no room/);
  await waits();
  running = await plays(white, black);
});

test('a copy arrives: the next request runs the change, and every row is as it was', async () => {
  const before = contents(file); assert.ok((await start(F, 'workers/databaseCopy.js', ['start']).ended).copy);
  same(contents(file), before); assert.deepEqual(owners(), []);
  const anna = browser(), { data } = await anna('GET', '/games');
  assert.deepEqual(data, { items: [], total: 0, scope: 'browser', saving: true });
  await anna('GET', '/puzzles/users');
  assert.deepEqual(owners(), ['ownerHash', 'whiteOwnerHash', 'blackOwnerHash', 'ownerHash']);
  const after = contents(file); assert.deepEqual(after.counts, before.counts);
  for (const [table, rows] of Object.entries(after.rows)) assert.deepEqual(rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !/ownerHash$/i.test(k)))), before.rows[table], table);
  for (const t of ['chess_games', 'chess_matches', 'chess_puzzle_users']) assert.ok(after.rows[t].every((r) => Object.entries(r).every(([k, v]) => !/ownerHash$/i.test(k) || v === null)), t);

  const { data: { id } } = await anna('POST', '/games', aGame());
  assert.deepEqual([(await anna('GET', `/games/${id}`)).status, (await oldPage('GET', `/games/${id}`)).status, (await anna('GET', '/games/1')).status], [200, 404, 404]);
  assert.equal((await vault('GET', '/games')).data.total, 3);
  const { data: mine } = await anna('POST', '/puzzles/users', { name: 'New' });
  assert.equal((await anna('POST', '/puzzles/attempt', { ...attempt, userId: mine.id })).data.newRating, 1015);
});

test('a match from before the change ends without a copy for anybody, one from after it has two', async () => {
  const before = games();
  await running(); assert.equal(games(), before);
  await (await plays(white, black))(); assert.equal(games(), before + 2);
  assert.deepEqual([(await white('GET', '/games')).data.items.map((g) => g.side), (await black('GET', '/games')).data.items.map((g) => g.side)], [['white'], ['black']]);
});

test('once it is there it stays, also when a later copy fails', async () => {
  const hook = deploy({ TEST_FREE_BYTES: '1000' }); await hook.ended; assert.match(hook.log, /NOT made: no room/);
  assert.deepEqual(changesFor(db, root).filter((what) => what.includes('chess')), []);
  assert.equal((await browser()('POST', '/games', aGame())).status, 200);
});
