// A finished online game goes to the browsers of its two players, and to nobody else.
import { browser, close, db, keys, logged, oldPage, vault } from './stack.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

after(close);
const games = async (ask) => (await ask('GET', '/games')).data.items;
const move = (ask, id, session, uci) => ask('POST', `/matches/${id}/move`, { session, uci });

async function start(white, black, body = {}) {
  const { data: { matchId: id, whiteSession } } = await white('POST', '/matches', body);
  const { data: { blackSession } } = await black('POST', `/matches/${id}/join`, { blackName: 'Friend' });
  return { id, whiteSession, blackSession };
}
const silent = (id) => db.prepare('UPDATE chess_matches SET whiteLastSeenAt = @then, blackLastSeenAt = @then WHERE id = @id').run({ id, then: new Date(Date.now() - 61_000).toISOString() });

test('checkmate: each player has a copy of their own', async () => {
  const [anna, boris, carol] = [browser(), browser(), browser()];
  const { id, whiteSession: w, blackSession: b } = await start(anna, boris, { timeControlId: 'blitz32', baseMs: 180_000, incMs: 2000 });
  for (const [ask, session, uci] of [[anna, w, 'f2f3'], [boris, b, 'e7e5'], [anna, w, 'g2g4']]) assert.equal((await move(ask, id, session, uci)).data.status, 'active');
  assert.deepEqual([(await games(anna)).length, (await games(boris)).length], [0, 0]);
  assert.equal((await move(boris, id, b, 'd8h4')).data.result, '0-1');
  const [[hers, ...more], [his, ...others]] = [await games(anna), await games(boris)];
  assert.deepEqual([more, others], [[], []]);
  assert.deepEqual([hers.side, his.side], ['white', 'black']);
  for (const g of [hers, his]) assert.deepEqual([g.pgn, g.result, g.moveCount, g.collection, g.mode, g.timeControl], ['f3 e5 g4 Qh4#', '0-1', 4, 'Live Matches', 'live', 'blitz32']);
  assert.notEqual(hers.id, his.id);
  assert.deepEqual([await games(carol), await games(oldPage)], [[], []]);
  assert.equal((await carol('GET', `/games/${hers.id}`)).status, 404);
  assert.equal((await vault('GET', '/games')).data.total, 2);

  // Deleting one leaves the other.
  await anna('DELETE', `/games/${hers.id}`);
  assert.deepEqual([(await games(anna)).length, (await games(boris))[0].id], [0, his.id]);
});

test('resigned', async () => {
  const [anna, boris] = [browser(), browser()];
  const { id, whiteSession, blackSession } = await start(anna, boris);
  await move(anna, id, whiteSession, 'e2e4');
  await boris('POST', `/matches/${id}/resign`, { session: blackSession });
  assert.equal((await anna('POST', `/matches/${id}/resign`, { session: whiteSession })).status, 400);
  for (const ask of [anna, boris]) assert.deepEqual((await games(ask)).map((g) => [g.result, g.pgn]), [['1-0', 'e4']]);
});

test('both left: the game is closed and kept once for each', async () => {
  const [anna, boris] = [browser(), browser()];
  const { id, whiteSession } = await start(anna, boris);
  await move(anna, id, whiteSession, 'd2d4');
  silent(id);
  // Anybody with the link may be the one who notices.
  assert.equal((await browser()('GET', `/matches/${id}`)).data.status, 'aborted');
  await anna('GET', `/matches/${id}?session=${whiteSession}`);
  assert.equal((await anna('POST', `/matches/${id}/resign`, { session: whiteSession })).status, 400);
  for (const ask of [anna, boris]) {
    const [game, ...more] = await games(ask);
    assert.deepEqual([more, game.result], [[], '*']);
    assert.match(game.name, / · aborted · /);
  }
});

test('out of time', async () => {
  const [anna, boris] = [browser(), browser()];
  const { id, whiteSession } = await start(anna, boris, { baseMs: 60_000, incMs: 0 });
  await move(anna, id, whiteSession, 'd2d4');
  db.prepare('UPDATE chess_matches SET lastMoveAt = ? WHERE id = ?').run(new Date(Date.now() - 61_000).toISOString(), id);
  for (let i = 0; i < 3; i++) assert.equal((await boris('GET', `/matches/${id}`)).data.result, '1-0');
  for (const ask of [anna, boris]) assert.equal((await games(ask)).length, 1);
});

test('once a match is over, each player reads whether it is among their games', async () => {
  const [anna, boris] = [browser(), browser()], state = async (ask, id, session) => (await ask('GET', `/matches/${id}${session ? `?session=${session}` : ''}`)).data;
  const { id, whiteSession: w, blackSession: b } = await start(anna, boris);
  assert.ok(!('saved' in (await move(anna, id, w, 'e2e4')).data)); assert.ok(!('saved' in await state(boris, id, b)));
  assert.equal((await boris('POST', `/matches/${id}/resign`, { session: b })).data.saved, true);
  assert.deepEqual([(await state(anna, id, w)).saved, (await state(boris, id, b)).saved, 'saved' in await state(anna, id), 'saved' in await state(anna, id, 'nonsense')], [true, true, false, false]);
  // Who deletes the copy, or came with a page that sends no key, has none.
  await anna('DELETE', `/games/${(await games(anna))[0].id}`);
  assert.deepEqual([(await state(anna, id, w)).saved, (await state(boris, id, b)).saved], [false, true]);
  const old = await start(oldPage, boris); await move(oldPage, old.id, old.whiteSession, 'e2e4');
  assert.equal((await oldPage('POST', `/matches/${old.id}/resign`, { session: old.whiteSession })).data.saved, false);
  assert.equal((await state(boris, old.id, old.blackSession)).saved, true);
  // The same moves played before are another match.
  const again = await start(anna, boris); await move(anna, again.id, again.whiteSession, 'd2d4'); silent(again.id);
  assert.deepEqual([(await state(anna, again.id)).status, (await state(anna, again.id, again.whiteSession)).saved], ['aborted', true]);
});

test('nothing is kept of a match without a move', async () => {
  const [anna, boris] = [browser(), browser()];
  const { id, blackSession } = await start(anna, boris);
  await boris('POST', `/matches/${id}/resign`, { session: blackSession });
  assert.deepEqual([await games(anna), await games(boris)], [[], []]);
});

test('an older page on one side, or on both', async () => {
  const anna = browser();
  const before = db.prepare('SELECT COUNT(*) AS n FROM chess_games').get().n;
  const added = () => db.prepare('SELECT COUNT(*) AS n FROM chess_games').get().n - before;
  for (const [white, black, side, copies] of [[anna, oldPage, 'white', 1], [oldPage, anna, 'black', 2], [oldPage, oldPage, null, 2]]) {
    const { id, whiteSession, blackSession } = await start(white, black);
    await move(white, id, whiteSession, 'e2e4');
    assert.equal((await black('POST', `/matches/${id}/resign`, { session: blackSession })).data.status, 'completed');
    if (side) assert.equal((await games(anna))[0].side, side);
    assert.equal(added(), copies);
  }
  assert.deepEqual(await games(oldPage), []);
});

test('two tabs of one browser: one copy', async () => {
  const anna = browser();
  const { id, whiteSession } = await start(anna, anna);
  await move(anna, id, whiteSession, 'e2e4');
  await anna('POST', `/matches/${id}/resign`, { session: whiteSession });
  assert.deepEqual((await games(anna)).map((g) => g.side), ['both']);
});

test('names from the other side stay short, and are only text', async () => {
  const [anna, boris] = [browser(), browser()];
  const { id, whiteSession } = await start(anna, boris, { whiteName: `<img src=x> ${'x'.repeat(5000)}`, timeControlId: { a: 1 } });
  await move(anna, id, whiteSession, 'e2e4');
  await anna('POST', `/matches/${id}/resign`, { session: whiteSession });
  const [game] = await games(boris);
  assert.ok(game.name.length < 100 && game.name.startsWith('Live · <img src=x> xxx'), game.name);
  assert.equal(game.timeControl, null);
});

test('keys and their hashes are in no answer about a match and in no log', async () => {
  const [anna, boris] = [browser(), browser()];
  const seen = [];
  const ask = async (who, ...what) => { const answer = await who(...what); seen.push(answer.text); return answer; };
  const { data: { matchId: id, whiteSession } } = await ask(anna, 'POST', '/matches', { whiteName: 'Anna' });
  await ask(boris, 'GET', '/matches/lobby/live');
  const { data: { blackSession } } = await ask(boris, 'POST', `/matches/${id}/join`, {});
  await ask(anna, 'POST', `/matches/${id}/move`, { session: whiteSession, uci: 'e2e4' });
  await ask(boris, 'GET', `/matches/${id}?session=${blackSession}`);
  await ask(anna, 'POST', `/matches/${id}/takeback/request`, { session: whiteSession });
  await ask(boris, 'POST', `/matches/${id}/takeback/decline`, { session: blackSession });
  await ask(anna, 'POST', `/matches/${id}/takeback/request`, { session: whiteSession });
  await ask(boris, 'POST', `/matches/${id}/takeback/accept`, { session: blackSession });
  await ask(boris, 'POST', `/matches/${id}/resign`, { session: blackSession });
  const { whiteOwnerHash, blackOwnerHash } = db.prepare('SELECT * FROM chess_matches WHERE id = ?').get(id);
  assert.ok(whiteOwnerHash && blackOwnerHash && whiteOwnerHash !== blackOwnerHash);
  const all = [...seen, ...logged].join('\n');
  for (const secret of ['OwnerHash', 'ownerHash', whiteOwnerHash, blackOwnerHash, ...keys]) assert.ok(!all.includes(secret), secret);
});
