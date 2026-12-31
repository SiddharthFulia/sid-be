// Likes, plays and time, on the real routes with an own database file.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';

const GB = 1024 ** 3, HOUR = 3_600_000, DAY = 24 * HOUR;
let free = 500 * GB; fs.statfsSync = () => ({ bavail: free, bsize: 1 });
let now = Date.parse('2027-01-13T12:00:00Z');
test.mock.method(Date, 'now', () => now);
Object.assign(process.env, { VAULT_PASSWORD: 'a test password', VAULT_JWT_SECRET: 'a test session secret', NODE_ENV: 'test' });

const { default: app } = await import('../../app.js');
const { signVaultToken } = await import('../../services/auth/vault.js');
const { forgetLikes, forgetPlayer, likedBy, moveLikes, setLike, whoHash } = await import('../../services/games/likes.js');
const { ON_THE_PAGE, PLAYABLE } = await import('../../services/games/playable.js');
const { MOST } = await import('../../services/games/fair.js');
const { playTables } = await import('../../services/rooms/tables.js');
const { db } = await import('../../services/aiVideo/db.js');

const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
test.after(() => server.close());

const keyOf = (name) => name.padEnd(32, 'x');
let caller = 0;
async function call(method, path, { as, body, from, vault, raw, type = 'application/json' } = {}) {
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
    method,
    headers: { 'content-type': type, 'x-real-ip': from ?? `10.1.${caller >> 8}.${caller++ & 255}`, ...(as ? { 'x-client-key': keyOf(as) } : {}), ...(vault ? { authorization: `Bearer ${signVaultToken()}` } : {}) },
    body: raw ?? (body ? JSON.stringify(body) : undefined),
  });
  return { http: res.status, cache: res.headers.get('cache-control'), ...(await res.json()) };
}
const like = (as, game, on = true, opts = {}) => call('POST', '/games/like', { as, body: { game, on }, ...opts });
const played = (game, seconds, round = randomUUID(), opts = {}) => call('POST', '/games/played', { body: { game, seconds, round }, ...opts });
const counts = async (as) => (await call('GET', '/games/counts', { as })).data;
const lines = (game) => db.prepare('SELECT COUNT(*) FROM game_likes WHERE game = ?').pluck().get(game);
/** Every counter is what its lines and its days say. */
function fits() {
  for (const { game, likes, plays, seconds } of db.prepare('SELECT * FROM game_counts').all()) {
    assert.equal(likes, lines(game), `${game}: counter ${likes}`);
    assert.deepEqual(db.prepare('SELECT SUM(likes) AS likes, SUM(plays) AS plays, SUM(seconds) AS seconds FROM game_days WHERE game = ?').get(game), { likes, plays, seconds }, game);
  }
}

test('there are 55 games of the Codex, chess, Hand Runner and those with other people', () => {
  assert.equal(ON_THE_PAGE.size, 57);
  assert.ok(PLAYABLE.size >= 57 + 12 && [...PLAYABLE].every((g) => ON_THE_PAGE.has(g) || g.startsWith('play-')));
});

test('nothing is shown while there is nothing', async () => {
  const none = await call('GET', '/games/counts');
  assert.deepEqual([none.http, none.cache, none.data], [200, 'no-store', { games: {}, mine: [] }]);
});

test('a like, seen by the one who gave it and by others, and taken back', async () => {
  assert.deepEqual((await like('anna', 'tetris')).data, { likes: 1, mine: true });
  assert.deepEqual((await like('bea', 'tetris')).data, { likes: 2, mine: true });
  assert.deepEqual((await like('anna', 'tetris')).data, { likes: 2, mine: true }, 'once more is not one more');
  await like('anna', 'chess'); await like('anna', 'runner'); await like('anna', 'play-chess');
  const seen = await counts('anna');
  assert.deepEqual(seen.games, { tetris: { likes: 2, plays: 0, seconds: 0 }, chess: { likes: 1, plays: 0, seconds: 0 }, runner: { likes: 1, plays: 0, seconds: 0 }, 'play-chess': { likes: 1, plays: 0, seconds: 0 } });
  assert.deepEqual(seen.mine.sort(), ['chess', 'play-chess', 'runner', 'tetris']);
  assert.deepEqual((await counts()).mine, []); assert.deepEqual((await counts('nobody')).mine, []);
  assert.deepEqual((await like('anna', 'tetris', false)).data, { likes: 1, mine: false });
  assert.deepEqual((await like('anna', 'tetris', false)).data, { likes: 1, mine: false }, 'taken back once');
  for (const g of ['chess', 'runner', 'play-chess']) await like('anna', g, false);
  assert.deepEqual((await counts('anna')), { games: { tetris: { likes: 1, plays: 0, seconds: 0 } }, mine: [] }, 'a game without likes says nothing');
  fits();
});

test('what is not allowed is refused with a sentence', async () => {
  const no = async (path, body, code, http = 400, opts = { as: 'carl' }) => {
    const res = await call('POST', path, { body, ...opts });
    assert.deepEqual([res.http, res.code], [http, code], JSON.stringify(body)); assert.match(res.message, /^[A-Z].*[.?]$/);
  };
  for (const game of ['solitaire', 'hand-runner', 'play-tetris', 'toString', '', null, 7, ['tetris'], undefined]) await no('/games/like', { game, on: true }, 'GAME');
  for (const on of [1, 'true', null, undefined]) await no('/games/like', { game: 'tetris', on }, 'ON');
  await no('/games/like', { game: 'tetris', on: true }, 'CLIENT_KEY', 400, {});
  const round = randomUUID();
  for (const game of ['solitaire', 'play-chess', undefined]) await no('/games/played', { game, seconds: 60, round }, 'GAME');
  for (const seconds of [0, -5, 1.5, '60', null, 4 * 3600 + 1, 1e300]) await no('/games/played', { game: 'tetris', seconds, round }, 'SECONDS');
  for (const r of ['short', 7, null, undefined, 'x'.repeat(41), '<script>alert(1)</script>']) await no('/games/played', { game: 'tetris', seconds: 60, round: r }, 'ROUND');
  await no('/games/played', { game: 'tetris', seconds: 9, round }, 'TOO_SHORT');
  for (const path of ['/games/like', '/games/played']) {
    assert.equal((await call('POST', path, { as: 'carl', raw: '{' })).http, 400);
    assert.equal((await call('POST', path, { as: 'carl', raw: '[]' })).code, 'GAME');
    assert.equal((await call('POST', path, { as: 'carl' })).code, 'GAME');
    assert.equal((await call('POST', path, { as: 'carl', raw: `{"game":"${'x'.repeat(2000)}"}` })).http, 413);
  }
  assert.deepEqual((await counts('carl')), { games: { tetris: { likes: 1, plays: 0, seconds: 0 } }, mine: [] });
});

test('one round is one play, however often it is reported', async () => {
  const round = randomUUID();
  assert.deepEqual((await played('tetris', 60, round)).data, { plays: 1, seconds: 60 });
  assert.deepEqual((await played('tetris', 3, round)).data, { plays: 0, seconds: 3 }, 'later a few seconds are enough');
  assert.deepEqual((await played('tetris', 20, round)).data, { plays: 0, seconds: 20 });
  assert.deepEqual((await played('tetris', 10)).data, { plays: 1, seconds: 10 });
  assert.deepEqual((await played('sudoku', 30, round)).data, { plays: 1, seconds: 30 }, 'the same id in another game is another round');
  const { games } = await counts();
  assert.deepEqual([games.tetris, games.sudoku], [{ likes: 1, plays: 2, seconds: 93 }, { likes: 0, plays: 1, seconds: 30 }]);
  fits();
});

test('the plain text a closing page sends is read too', async () => {
  const sent = await call('POST', '/games/played', { type: 'text/plain;charset=UTF-8', raw: JSON.stringify({ game: 'golf', seconds: 42, round: randomUUID() }) });
  assert.deepEqual([sent.http, sent.data], [200, { plays: 1, seconds: 42 }]);
  assert.equal((await call('POST', '/games/like', { as: 'carl', type: 'text/plain', raw: JSON.stringify({ game: 'golf', on: true }) })).http, 400, 'a like only as JSON, so a foreign page can not send one');
});

test('at most 6 hours an hour from one address, and 120 reports', async () => {
  const from = '10.9.0.1', four = 4 * 3600;
  assert.equal((await played('pacman', four, undefined, { from })).data.seconds, four);
  assert.deepEqual((await played('pacman', four, undefined, { from })).data, { plays: 1, seconds: 2 * 3600 }, 'what is left of the six hours');
  assert.equal((await played('pacman', 60, undefined, { from })).code, 'RATE_LIMIT');
  assert.equal((await played('pacman', 60)).http, 200, 'nobody else is held up');
  assert.deepEqual((await counts()).games.pacman, { likes: 0, plays: 3, seconds: 6 * 3600 + 60 });
  now += HOUR;
  assert.equal((await played('pacman', 60, undefined, { from })).http, 200);
  for (let i = 0; i < 120; i++) assert.equal((await played('simon', 10, undefined, { from: '10.9.0.2' })).http, 200);
  const no = await played('simon', 10, undefined, { from: '10.9.0.2' });
  assert.deepEqual([no.http, no.code], [429, 'RATE_LIMIT']);
  assert.equal((await counts()).games.simon.plays, 120);
});

test('at most 10 new people a day like a game from one address, and 60 presses in ten minutes', async () => {
  const from = '10.9.1.1';
  for (let i = 0; i < 10; i++) assert.equal((await like(`h${i}`, 'whack', true, { from })).data.likes, i + 1);
  const no = await like('h10', 'whack', true, { from });
  assert.deepEqual([no.http, no.code], [429, 'MANY_LIKES']); assert.ok(no.retryAfterMs > 0 && no.retryAfterMs <= DAY);
  assert.deepEqual((await like('h3', 'whack', false, { from })).data, { likes: 9, mine: false });
  assert.deepEqual((await like('h3', 'whack', true, { from })).data, { likes: 10, mine: true }, 'who takes it back may give it again');
  await like('h4', 'whack', false, { from });
  assert.equal((await like('h11', 'whack', true, { from })).code, 'MANY_LIKES', 'a like taken back makes no room for a new person');
  assert.equal((await like('h10', 'simon', true, { from })).http, 200, 'another game');
  assert.equal((await like('h10', 'whack', true)).http, 200, 'another address');
  now += DAY;
  assert.equal((await like('h11', 'whack', true, { from })).http, 200, 'the next day');
  for (let i = 0; i < 60; i++) assert.equal((await like('ida', 'frogger', i % 2 === 0, { from: '10.9.1.2' })).http, 200);
  const often = await like('ida', 'frogger', true, { from: '10.9.1.2' });
  assert.deepEqual([often.http, often.code], [429, 'RATE_LIMIT']);
  assert.deepEqual([(await counts('ida')).mine, lines('frogger')], [[], 0]);
  assert.equal(MOST.newLikes, 10);
  fits();
});

test('logging in: the likes of the browser go to the account, and one that both had counts once', async () => {
  const browser = whoHash({ key: keyOf('jan') }), account = whoHash({ account: 7 });
  for (const g of ['reversi', 'checkers', 'chess']) await like('jan', g);
  now += DAY;
  for (const g of ['checkers', 'chess', 'wordle']) setLike(g, account, true);
  await like('kim', 'checkers');
  assert.equal((await counts()).games.checkers.likes, 3);
  assert.deepEqual(moveLikes(browser, account).sort(), ['checkers', 'chess', 'reversi', 'wordle']);
  const { games, mine } = await counts('jan');
  assert.deepEqual([games.reversi.likes, games.checkers.likes, games.chess.likes, games.wordle.likes, mine], [1, 2, 1, 1, []]);
  fits();
  assert.equal(moveLikes(browser, account).length, 4, 'a second time changes nothing');
  assert.equal(moveLikes(account, account).length, 4, 'nor does an account to itself');
  assert.equal(likedBy(account).length, 4);
  fits();
  assert.equal(forgetLikes(account), 4);
  assert.deepEqual([likedBy(account), lines('reversi'), (await counts()).games.checkers.likes], [[], 0, 1]);
  fits();
});

test('an account that is deleted takes its likes with it, and nobody else loses one', async () => {
  const [mine, other] = [whoHash({ account: 31 }), whoHash({ account: 32 })];
  for (const g of ['tempest', 'masyu', 'play-tin-tanks']) setLike(g, mine, true);
  setLike('tempest', other, true); await like('lea', 'tempest');
  // The deleting fails halfway: the likes are still there.
  assert.throws(() => db.transaction(() => { assert.equal(forgetPlayer(31), 3); throw new Error('halfway'); }).immediate(), /halfway/);
  assert.deepEqual([likedBy(mine).length, lines('tempest')], [3, 3]);
  fits();
  assert.equal(db.transaction(() => forgetPlayer(31)).immediate(), 3);
  const { games } = await counts();
  assert.deepEqual([likedBy(mine), likedBy(other), games.tempest.likes, games.masyu?.likes ?? 0, games['play-tin-tanks']?.likes ?? 0], [[], ['tempest'], 2, 0, 0]);
  assert.equal(forgetPlayer(31), 0, 'a second time there is nothing left');
  assert.equal(forgetPlayer(99), 0, 'nor with somebody who never liked anything');
  fits();
});

test('a match of four people is four plays, and the computer does not count', async () => {
  const t = playTables(db), player = (seat, bot = 0) => ({ seat, name: `P${seat}`, bot, place: seat + 1, score: 0 });
  const match = (more) => t.saveMatch({ game: 'wet-paint', options: {}, isOpen: true, startedAt: now, seconds: 120, winner: 0, note: '', ...more });
  match({ players: [0, 1, 2, 3].map((s) => player(s)) });
  match({ players: [player(0), player(1, 2)] });
  match({ players: [player(0, 1), player(1, 2)] });
  match({ game: 'chess', seconds: 300, players: [player(0), player(1)] });
  const { games } = await counts();
  assert.deepEqual([games['play-wet-paint'], games['play-chess']], [{ likes: 0, plays: 5, seconds: 600 }, { likes: 0, plays: 2, seconds: 600 }]);
  assert.deepEqual(db.prepare('SELECT matches, people, seconds FROM play_hours WHERE game = ?').get('wet-paint'), { matches: 3, people: 5, seconds: 360 }, "the rooms' own table is as it was");
  fits();
});

test('a match that can not be written is not counted', () => {
  const t = playTables(db), before = db.prepare("SELECT plays FROM game_counts WHERE game = 'play-wet-paint'").pluck().get();
  assert.throws(() => t.saveMatch({ game: 'wet-paint', options: {}, isOpen: true, startedAt: now, seconds: 60, winner: 0, note: '', players: [{ seat: 0, name: 'A', bot: 0, place: 1, score: 0 }, { seat: 0, name: 'B', bot: 0, place: 2, score: 0 }] }), /UNIQUE/);
  assert.equal(db.prepare("SELECT plays FROM game_counts WHERE game = 'play-wet-paint'").pluck().get(), before);
});

test('the key is kept as a hash only, no address, and nothing about anybody with the plays', () => {
  const all = JSON.stringify([db.prepare('SELECT game, hex(whoHash) AS who, createdAt FROM game_likes').all(), db.prepare('SELECT * FROM game_counts').all(), db.prepare('SELECT * FROM game_days').all(), db.prepare('SELECT * FROM swarm_rate').all()]);
  for (const secret of ['annaxx', 'beaxxx', '10.9.', '10.1.', Buffer.from(keyOf('bea')).toString('hex').toUpperCase()]) assert.ok(!all.includes(secret), secret);
  assert.deepEqual(db.prepare('SELECT DISTINCT length(whoHash) AS n FROM game_likes').all(), [{ n: 32 }]);
  assert.deepEqual(db.prepare('PRAGMA table_info(game_days)').all().map((c) => c.name), ['day', 'game', 'plays', 'seconds', 'likes']);
});

test('below 3 GB of free disk nothing new is taken, and a like can still be taken back', async () => {
  free = 3 * GB - 1;
  assert.deepEqual([(await like('lea', 'tetris')).code, (await played('tetris', 60)).code], ['DISK_FULL', 'DISK_FULL']);
  assert.equal((await like('bea', 'tetris', false)).data.mine, false);
  assert.equal((await counts()).games.tetris.plays, 2);
  free = 500 * GB;
  const round = randomUUID();
  assert.equal((await like('lea', 'tetris')).http, 200);
  free = 0; assert.equal((await played('tetris', 60, round)).http, 507); free = 500 * GB;
  assert.equal((await played('tetris', 60, round)).data.plays, 1, 'a round that was refused is still new');
});

test('the owner sees every game in all and day by day, nobody else does', async () => {
  for (const path of ['/admin/play-counts', '/admin/play-counts/tetris']) assert.equal((await call('GET', path)).code, 'VAULT_REQUIRED', path);
  const see = async (path) => (await call('GET', path, { vault: true }));
  const { games, totals, days } = (await see('/admin/play-counts?days=7')).data;
  assert.equal(games.length, PLAYABLE.size);
  assert.deepEqual(Object.keys(games[0]).sort(), ['game', 'likes', 'likesWindow', 'plays', 'playsWindow', 'seconds', 'secondsWindow']);
  assert.deepEqual(Object.keys(totals).sort(), ['likes', 'likesWindow', 'plays', 'playsWindow', 'seconds', 'secondsWindow']);
  assert.deepEqual([days.length, days.at(-1).day, Object.keys(days[0])], [7, new Date(now).toISOString().slice(0, 10), ['day', 'plays', 'seconds', 'likes']]);
  assert.ok(days.some((d) => d.plays === 0 && d.likes === 0), 'days with nothing are there too');
  for (const name of ['likes', 'plays', 'seconds']) {
    assert.equal(totals[name], games.reduce((n, g) => n + g[name], 0));
    assert.equal(totals[`${name}Window`], days.reduce((n, d) => n + d[name], 0));
    assert.equal(totals[`${name}Window`], totals[name], 'everything happened in these seven days');
  }
  assert.equal((await see('/admin/play-counts')).data.days.length, 30);
  assert.equal((await see('/admin/play-counts?days=90')).data.days.length, 90);
  assert.equal((await see('/admin/play-counts?days=5')).http, 400);
  const one = (await see('/admin/play-counts/tetris?days=7')).data, tetris = games.find((g) => g.game === 'tetris');
  assert.equal(one.game, 'tetris'); assert.equal(one.days.length, 7);
  assert.deepEqual([one.days.reduce((n, d) => n + d.plays, 0), one.days.reduce((n, d) => n + d.likes, 0)], [tetris.playsWindow, tetris.likesWindow]);
  assert.equal((await see('/admin/play-counts/play-wet-paint?days=7')).data.days.at(-1).plays, 5);
  assert.equal((await see('/admin/play-counts/solitaire')).http, 404);
  now += 20 * DAY;
  const later = (await see('/admin/play-counts?days=7')).data;
  assert.deepEqual([later.totals.plays, later.totals.playsWindow, later.totals.likesWindow], [totals.plays, 0, 0]);
});
