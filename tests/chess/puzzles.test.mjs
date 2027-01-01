// Whose puzzle players are: everybody sees all of them, the rating changes in the browser that made one.
import { aPuzzle, anOldPlayer, browser, close, db, keys, logged, oldPage, vault } from './stack.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

after(close);
const rowOf = (id) => db.prepare('SELECT * FROM chess_puzzle_users WHERE id = ?').get(id);
const tries = () => db.prepare('SELECT COUNT(*) AS n FROM chess_puzzle_attempts').get().n;
const puzzleId = aPuzzle(), harder = aPuzzle('P0002', 1300);
const attempt = (userId, more) => ({ userId, puzzleId, success: true, attemptsUsed: 1, viewedSolution: false, difficulty: 'easy', ...more });
const make = async (ask, name) => (await ask('POST', '/puzzles/users', { name })).data;

test('the browser that made a player plays for its rating', async () => {
  const anna = browser(), player = await make(anna, 'Anna');
  assert.deepEqual([player.name, player.rating, player.mine], ['Anna', 1000, true]);
  const won = await anna('POST', '/puzzles/attempt', attempt(player.id));
  assert.deepEqual([won.data.counted, won.data.newRating, won.data.ratingDelta, won.data.solvedCount], [true, 1015, 15, 1]);
  const lost = await anna('POST', '/puzzles/attempt', attempt(player.id, { success: false, attemptsUsed: 3 }));
  assert.deepEqual([lost.data.newRating, lost.data.ratingDelta], [1005, -10]);
  assert.ok(![won, lost].some((a) => /belong/.test(a.data.message)));
  assert.equal((await anna('GET', `/puzzles/stats?userId=${player.id}`)).data.lastAttempts.length, 2);
});

test('others can play with it, and nothing of it changes, whichever number they send', async () => {
  const [anna, boris] = [browser(), browser()], player = await make(anna, 'Anna 2'), old = anOldPlayer('From before');
  await make(boris, 'Boris');
  const before = db.prepare('SELECT * FROM chess_puzzle_users ORDER BY id').all(), written = tries();
  for (const ask of [boris, oldPage, browser('short'), browser(rowOf(player.id).ownerHash)]) {
    for (const id of [player.id, String(player.id), `${player.id} OR 1=1`, `${player.id}.5`, old]) {
      for (const how of [{}, { success: false }, { success: true, attemptsUsed: 3, difficulty: 'hard' }, { ownerHash: rowOf(player.id).ownerHash, vault: true }]) {
        const { status, data } = await ask('POST', '/puzzles/attempt', attempt(id, how)), { rating, solved_count } = rowOf(parseInt(id, 10));
        assert.deepEqual([status, data.counted, data.newRating, data.ratingDelta, data.solvedCount], [200, false, rating, 0, solved_count]);
        assert.match(data.message, /This player does not belong to this browser, so the rating stays as it is\.$/);
      }
      assert.equal((await ask('GET', `/puzzles/stats?userId=${parseInt(id, 10)}`)).status, 200);
      assert.equal((await ask('GET', `/puzzles/next?userId=${parseInt(id, 10)}&difficulty=easy`)).data.puzzleId, parseInt(id, 10) === old ? harder : puzzleId);
    }
  }
  assert.deepEqual(db.prepare('SELECT * FROM chess_puzzle_users ORDER BY id').all(), before, 'also not when it was active last');
  assert.equal(tries(), written);
  assert.equal((await anna('POST', '/puzzles/attempt', attempt(player.id))).data.newRating, 1015);
});

test('the list has every player in the order it always had, and says which are one\'s own', async () => {
  const [anna, boris] = [browser(), browser()], [one, two] = [await make(anna, 'Anna 3'), await make(boris, 'Boris 3')], old = anOldPlayer('Older');
  const all = db.prepare('SELECT id, name, rating, solved_count, created_at, last_active_at FROM chess_puzzle_users ORDER BY last_active_at DESC NULLS LAST, created_at DESC').all();
  const list = async (ask) => (await ask('GET', '/puzzles/users')).data.items;
  for (const [ask, mine] of [[anna, [one.id]], [boris, [two.id]], [oldPage, []], [vault, []]]) {
    const items = await list(ask);
    assert.deepEqual(items.map(({ mine: _, ...player }) => player), all);
    assert.deepEqual(items.filter((p) => p.mine).map((p) => p.id), mine);
  }
  assert.ok(all.some((p) => p.id === old));
});

test('the vault changes every rating and removes a player, nobody else does', async () => {
  const anna = browser(), player = await make(anna, 'Anna 4'), old = anOldPlayer('Oldest');
  assert.equal((await vault('POST', '/puzzles/attempt', attempt(player.id))).data.newRating, 1015);
  assert.deepEqual((({ counted, newRating }) => [counted, newRating])((await vault('POST', '/puzzles/attempt', attempt(old))).data), [true, 1249]);
  for (const ask of [anna, oldPage]) assert.equal((await ask('DELETE', `/puzzles/users/${player.id}`)).status, 401);
  assert.equal((await vault('DELETE', `/puzzles/users/${player.id}`)).status, 200); assert.equal(rowOf(player.id), undefined);
});

test('a player can not be made without a key, twice, or for somebody else', async () => {
  const [anna, boris] = [browser(), browser()], count = () => db.prepare('SELECT COUNT(*) AS n FROM chess_puzzle_users').get().n;
  const player = await make(anna, 'Anna 5'), before = count();
  for (const ask of [oldPage, browser('short'), vault]) assert.deepEqual((({ status, message }) => [status, message])(await ask('POST', '/puzzles/users', { name: 'Nobody' })), [400, 'This page is from before an update. Please load it again, then make a player.']);
  assert.equal((await boris('POST', '/puzzles/users', { name: 'Anna 5' })).status, 409);
  for (const name of ['x', 'x'.repeat(25), '<b>', 5, null]) assert.equal((await anna('POST', '/puzzles/users', { name })).status, 400);
  assert.equal(count(), before);
  const other = (await boris('POST', '/puzzles/users', { name: 'Boris 5', ownerHash: rowOf(player.id).ownerHash, rating: 3000 })).data;
  assert.notEqual(rowOf(other.id).ownerHash, rowOf(player.id).ownerHash); assert.equal(rowOf(other.id).rating, 1000);
});

test('the key and its hash are in no answer and no log', async () => {
  const anna = browser(), saved = await anna('POST', '/puzzles/users', { name: 'Secret' }), { id } = saved.data, hash = rowOf(id).ownerHash;
  assert.match(hash, /^[0-9a-f]{64}$/);
  const answers = [saved, await anna('GET', '/puzzles/users'), await vault('GET', '/puzzles/users'), await anna('POST', '/puzzles/attempt', attempt(id)), await browser()('POST', '/puzzles/attempt', attempt(id)), await anna('GET', `/puzzles/stats?userId=${id}`), await anna('GET', `/puzzles/next?userId=${id}`)];
  for (const { text } of answers) assert.ok(!text.includes(hash) && !text.includes(anna.key) && !text.includes('ownerHash'), text.slice(0, 200));
  for (const key of keys.filter((k) => /^[0-9a-f]{48}$/.test(k))) assert.ok(!logged.join('\n').includes(key));
});

test('the library as a whole is counted, and anew when a puzzle has come', async () => {
  const ask = browser(), of = async () => (await ask('GET', '/puzzles/stats/global')).data, was = await of(), [{ c }] = db.prepare('SELECT COUNT(*) AS c FROM chess_puzzles').all();
  assert.deepEqual([was.totalPuzzles, was.totalUsers, was.totalAttempts, was.ratingBuckets.master], [c, db.prepare('SELECT COUNT(*) AS n FROM chess_puzzle_users').get().n, tries(), 0]);
  assert.deepEqual(await of(), was);
  aPuzzle('P0003', 2500); db.prepare("UPDATE chess_puzzles SET themes = 'fork short' WHERE puzzle_id = 'P0003'").run();
  const now = await of(); assert.deepEqual([now.totalPuzzles, now.ratingBuckets.master], [c + 1, 1]);
  assert.deepEqual(now.topThemes.sort((a, b) => (a.theme < b.theme ? -1 : 1)), [{ theme: 'fork', count: 1 }, { theme: 'short', count: 1 }]);
});

test('the next puzzle is one of the right strength that was not solved yet', async () => {
  const ask = browser(), player = await make(ask, 'Carla'), next = (difficulty) => ask('GET', `/puzzles/next?userId=${player.id}&difficulty=${difficulty}`);
  const first = await next('easy'); assert.equal(first.status, 200); assert.ok(first.data.puzzleId && first.data.userRating === 1000);
  await ask('POST', '/puzzles/attempt', attempt(player.id, { puzzleId: first.data.puzzleId }));
  for (let i = 0; i < 5; i += 1) { const again = await next('easy'); assert.notEqual(again.data?.puzzleId, first.data.puzzleId); }
  assert.equal((await ask('GET', '/puzzles/next?userId=999999')).status, 404);
});
