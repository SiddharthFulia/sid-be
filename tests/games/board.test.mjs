// The scoreboards of the games, on the real routes with an own database file.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const GB = 1024 ** 3;
let free = 500 * GB; fs.statfsSync = () => ({ bavail: free, bsize: 1 });
let now = Date.parse('2027-01-13T12:00:00Z');   // a Wednesday
test.mock.method(Date, 'now', () => now);
Object.assign(process.env, { VAULT_PASSWORD: 'a test password', VAULT_JWT_SECRET: 'a test session secret', SCOREBOARD_MOST_LINES: '25', NODE_ENV: 'test' });

const { default: express } = await import('express');
const { readBody } = await import('../../controllers/games/board.js');
const { default: games } = await import('../../routes/games/index.js');
const { default: admin } = await import('../../routes/admin/index.js');
const { signVaultToken } = await import('../../services/auth/vault.js');
const { BOARDS, FIGURES } = await import('../../services/games/boards.js');
const { weekOf } = await import('../../services/games/boardStore.js');
const { db } = await import('../../services/aiVideo/db.js');

const app = express();
app.use('/games/board', readBody); app.use(express.json()); app.use('/', games); app.use('/', admin);
const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
test.after(() => server.close());

const keyOf = (name) => name.padEnd(32, 'x');
let caller = 0;
async function call(method, path, { as, body, from, vault, raw } = {}) {
  const res = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
    method,
    headers: { 'content-type': 'application/json', 'x-real-ip': from ?? `10.1.${caller >> 8}.${caller++ & 255}`, ...(as ? { 'x-client-key': keyOf(as) } : {}), ...(vault ? { authorization: `Bearer ${signVaultToken()}` } : {}) },
    body: raw ?? (body ? JSON.stringify(body) : undefined),
  });
  return { http: res.status, cache: res.headers.get('cache-control'), retry: Number(res.headers.get('retry-after')), ...(await res.json()) };
}
const FLAPPY = { game: 'flappy', difficulty: 'Easy', figure: 'kwame', value: 20, seconds: 40 };
const send = (as, more = {}, opts = {}) => call('POST', '/games/board', { as, body: { ...FLAPPY, ...more }, ...opts });
const read = (as, query = {}) => call('GET', `/games/board?${new URLSearchParams({ game: 'flappy', difficulty: 'Easy', span: 'week', ...query })}`, { as });
const values = (answer) => answer.data.lines.map((l) => l.value);

test('an empty list, and a first line on it', async () => {
  const empty = await read();
  assert.equal(empty.http, 200); assert.equal(empty.cache, 'no-store');
  assert.deepEqual(empty.data, { game: 'flappy', difficulty: 'Easy', level: '', kind: 'points', span: 'week', week: '2027-01-11', total: 0, lines: [], mine: null });
  const sent = await send('anna');
  assert.equal(sent.http, 200);
  assert.deepEqual(sent.data.better, { all: true, week: true });
  assert.ok(sent.data.number >= 10 && sent.data.number <= 99);
  assert.deepEqual([sent.data.thisWeek.place, sent.data.thisWeek.total, sent.data.allTime.place], [1, 1, 1]);
  const list = (await read('anna')).data;
  assert.deepEqual(list.lines, [{ place: 1, figure: 'kwame', number: sent.data.number, value: 20, seconds: 40, at: '2027-01-13T12:00:00.000Z', mine: true }]);
  assert.equal(list.mine.place, 1);
  assert.equal((await read()).data.lines[0].mine, false, 'nobody else sees whose it is');
});

test('one line for each browser: its best', async () => {
  const worse = await send('anna', { value: 7 });
  assert.deepEqual([worse.http, worse.data.better.all, worse.data.better.week], [200, false, false]);
  assert.deepEqual(values(await read()), [20]);
  await send('anna', { value: 25, figure: 'lin' });
  const list = (await read()).data;
  assert.deepEqual(list.lines.map((l) => [l.figure, l.value]), [['lin', 25]]);
  assert.equal(list.total, 1);
});

test('two browsers with the same figure have different numbers, and the first of two equals stands higher', async () => {
  now += 1000;
  const bea = await send('bea', { value: 25, figure: 'lin' });
  assert.equal(bea.data.thisWeek.place, 2);
  const { lines } = (await read('bea')).data;
  assert.deepEqual(lines.map((l) => l.mine), [false, true]);
  assert.notEqual(lines[0].number, lines[1].number);
});

test('difficulties and games have lists of their own', async () => {
  await send('anna', { difficulty: 'Hard', value: 3 });
  await send('anna', { game: 'galaga', value: 900 });
  assert.deepEqual(values(await read(null, { difficulty: 'Hard' })), [3]);
  assert.deepEqual(values(await read(null, { game: 'galaga' })), [900]);
  assert.equal((await read()).data.total, 2);
});

test('what is not allowed is refused with a sentence', async () => {
  const no = async (more, code, opts) => {
    const res = await send('carl', more, opts);
    assert.deepEqual([res.http, res.code], [400, code], JSON.stringify(more));
    assert.match(res.message, /^[A-Z].*\.$/);
  };
  await no({ game: 'chess' }, 'GAME'); await no({ game: undefined }, 'GAME'); await no({ game: 'toString' }, 'GAME'); await no({ game: ['flappy'] }, 'GAME');
  for (const difficulty of ['Custom', 'easy', '', null, 7]) await no({ difficulty }, 'DIFFICULTY');
  await no({ level: '3' }, 'LEVEL');
  for (const figure of ['Siddharth', '<b>', '', null, { id: 'kwame' }]) await no({ figure }, 'FIGURE');
  await no({ game: 'subway-runner', figure: 'kwame', value: 2300, seconds: 20 }, 'FIGURE');
  await no({ game: 'temple-runner', figure: 'ines', value: 3400, seconds: 20 }, 'FIGURE');
  for (const value of [0, -1, 1.5, '20', null, NaN, 1e300]) await no({ value }, 'SCORE');
  for (const seconds of [-1, 2.5, '40', null, 86_401]) await no({ seconds }, 'SCORE');
  await no({ seconds: 1, value: 1 }, 'TOO_SHORT');
  await no({ value: 200, seconds: 40 }, 'TOO_GOOD');
  await no({ game: 'tetris', value: 60_000, seconds: 20 }, 'TOO_GOOD');
  assert.equal((await send('carl', { game: 'tetris', value: 8_000_000, seconds: 600 })).http, 200, 'an endless Tetris pays more and more');
  assert.equal((await call('POST', '/games/board', { body: FLAPPY })).code, 'CLIENT_KEY');
  assert.equal((await call('POST', '/games/board', { as: 'carl', raw: '{' })).http, 400);
  assert.equal((await call('POST', '/games/board', { as: 'carl', raw: `{"game":"${'x'.repeat(3000)}"}` })).http, 413);
  assert.equal((await read(null, { game: 'nothing' })).code, 'GAME');
  assert.equal((await read(null, { difficulty: 'Custom' })).code, 'DIFFICULTY');
  assert.equal(db.prepare("SELECT COUNT(*) FROM scoreboard_lines WHERE game = 'flappy'").pluck().get(), 3, 'nothing refused was kept');
});

test('every game takes a good round of a real player', async () => {
  const good = { flappy: 60, 'icy-tower': 60, 'tower-defense': 12, simon: 550, golf: 31, reaction: 243 };
  const usual = { points: 5000, time: 95_000, moves: 130 };
  for (const [game, { kind, figures, difficulties, levels }] of Object.entries(BOARDS)) {
    assert.ok(figures.length >= 5 && figures.every((f) => FIGURES.includes(f)));
    for (const difficulty of difficulties) for (const level of levels.length > 3 ? levels.filter((l) => l % 7 === 1) : levels) {
      const res = await send(`good-${game}`, { game, difficulty, level, figure: figures[0], value: good[game] ?? usual[kind], seconds: 60 });
      assert.equal(res.http, 200, `${game} ${difficulty} ${level}: ${res.message}`);
    }
  }
  assert.equal(Object.keys(BOARDS).length, 40);
});

test('times: the shortest first, and nobody is faster than possible', async () => {
  const t = (as, value, more) => send(as, { game: 'minesweeper', value, seconds: Math.floor(value / 1000), ...more });
  await t('tim', 41_000); await t('tom', 12_000); await t('tim', 9000);
  assert.deepEqual((await t('tim', 30_000)).data.better, { all: false, week: false });
  const { lines, kind } = (await read('tim', { game: 'minesweeper' })).data;
  assert.deepEqual([kind, lines.map((l) => l.value), lines[0].mine], ['time', [9000, 12_000, 95_000], true]);
  for (const [value, code] of [[900, 'TOO_GOOD'], [0, 'TOO_GOOD'], [86_400_001, 'SCORE'], [-5, 'SCORE']]) assert.equal((await t('tim', value, { seconds: 5 })).code, code, String(value));
  assert.match((await t('tim', 900, { seconds: 5 })).message, /^Nobody can be that fast/);
  assert.equal((await t('tim', 4000, { difficulty: 'Hard' })).code, 'TOO_GOOD');
  assert.equal((await t('tim', 60_000, { game: 'sudoku', difficulty: 'Hard' })).code, 'DIFFICULTY');
  assert.equal((await t('tim', 99, { game: 'reaction', level: 'single' })).code, 'TOO_GOOD');
});

test('moves: the fewest first, then the quickest, and each level has its list', async () => {
  const s = (as, value, seconds, more) => send(as, { game: 'sokoban', difficulty: '', level: '2', value, seconds, ...more });
  await s('ada', 20, 50); await s('bob', 20, 30); await s('cem', 14, 200);
  assert.equal((await s('ada', 20, 60)).data.better.all, false);
  assert.equal((await s('ada', 20, 29)).data.better.all, true);
  const two = (await read('ada', { game: 'sokoban', difficulty: '', level: '2' })).data;
  assert.deepEqual(two.lines.map((l) => [l.value, l.seconds]), [[14, 200], [20, 29], [20, 30]]);
  assert.equal(two.mine.place, 2);
  assert.equal((await read('ada', { game: 'sokoban', difficulty: '', level: '3' })).data.total, 0);
  assert.equal((await call('GET', '/games/board?game=sokoban&level=2')).data.total, 3, 'a list without a difficulty');
  assert.deepEqual((await call('GET', '/admin/scoreboards/lines?game=sokoban&level=2', { vault: true })).data.lines.map((l) => l.best), [14, 20, 20]);
  assert.equal((await s('ada', 12, 60)).code, 'TOO_GOOD', 'thirteen is the shortest way');
  assert.equal((await s('ada', 60, 60, { level: '21' })).code, 'LEVEL');
  assert.equal((await s('ada', 60, 60, { level: undefined })).code, 'LEVEL');
  assert.equal((await s('ada', 60, 60, { difficulty: 'Easy' })).code, 'DIFFICULTY');
  assert.equal((await s('ada', 8, 60, { game: 'golf', difficulty: 'Easy', level: '' })).code, 'TOO_GOOD');
  assert.equal((await s('ada', 0, 12, { game: 'lights-out', difficulty: 'Easy', level: '' })).http, 200, 'none more than the fewest');
});

test('week and all time', async () => {
  assert.deepEqual(['2027-01-10T23:59:59Z', '2027-01-11T00:00:00Z', '2027-01-17T23:59:59Z', '2027-01-18T00:00:00Z', '2027-01-01T08:00:00Z'].map((t) => weekOf(Date.parse(t))), ['2027-01-04', '2027-01-11', '2027-01-11', '2027-01-18', '2026-12-28']);
  now = Date.parse('2027-01-18T00:00:01Z');
  assert.deepEqual((await read('anna')).data, { ...(await read('anna')).data, total: 0, lines: [], mine: null });
  const back = await send('anna', { value: 9 });
  assert.deepEqual([back.data.better, back.data.thisWeek.value, back.data.allTime.value], [{ all: false, week: true }, 9, 25]);
  assert.deepEqual(values(await read()), [9]);
  const ever = (await read('anna', { span: 'all' })).data;
  assert.equal(ever.lines[0].value, 60); assert.ok(ever.lines.some((l) => l.value === 25 && l.mine));
});

test('twenty lines at most, and the own one wherever it stands', async () => {
  const list = { game: 'pacman', difficulty: 'Easy' };
  const { saveScore, readBoard } = await import('../../services/games/boardStore.js');
  const here = { ...list, level: '', kind: 'points' };
  for (let i = 0; i < 22; i++) saveScore(here, { key: keyOf(`p${i}`), figure: 'teo', value: 1000 + i * 10, seconds: 60, rank: -(1000 + i * 10) });
  const { lines, mine, total } = readBoard(here, 'all', keyOf('p0'));
  assert.deepEqual([lines.length, total, mine.place, mine.value, mine.mine], [20, 23, 23, 1000, true]);
  assert.deepEqual(lines.map((l) => l.place), Array.from({ length: 20 }, (_, i) => i + 1));
  assert.ok(lines.every((l, i) => !l.mine && (i === 0 || l.value <= lines[i - 1].value)));
});

test('a full list takes a newcomer in the place of one far down who has not played this week', async () => {
  const count = () => db.prepare("SELECT COUNT(*) FROM scoreboard_lines WHERE game = 'pacman' AND difficulty = 'Easy'").pluck().get();
  const p = (name, value) => send(name, { game: 'pacman', value, seconds: 60 });
  for (let i = 0; count() < 25; i++) assert.equal((await p(`q${i}`, 500 + i)).http, 200);
  assert.equal((await p('late', 900)).code, 'FULL', 'only the best of all time is from before this week');
  now += 7 * 86_400_000;
  for (let i = 0; i < 5; i++) assert.equal((await p(`late${i}`, 400 + i)).http, 200);
  assert.equal(count(), 25);
  assert.equal((await p('late9', 400)).code, 'FULL', 'the twenty best of all time stay');
  assert.deepEqual([values(await read(null, { game: 'pacman', span: 'all' })).length, values(await read(null, { game: 'pacman', span: 'all' }))[0]], [20, 5000]);
  assert.equal(db.prepare('SELECT COUNT(*) FROM scoreboard_players WHERE NOT EXISTS (SELECT 1 FROM scoreboard_lines WHERE playerId = scoreboard_players.id)').pluck().get(), 0, 'nobody is kept without a line');
});

test('too many are held up, for a key and for an address', async () => {
  for (let i = 0; i < 60; i++) assert.equal((await send('dora', { value: 5 })).http, 200);
  const no = await send('dora', { value: 6 });
  assert.deepEqual([no.http, no.code], [429, 'RATE_LIMIT']); assert.match(no.message, /^At most 60 scores can be sent in an hour\. Try again in /); assert.ok(no.retry > 0 && no.retry <= 3600);
  assert.equal((await send('bea', { value: 5 })).http, 200, 'nobody else is held up');
  now += 3_600_000;
  assert.equal((await send('dora', { value: 6 })).http, 200);
  // New players from one address.
  let held = null; let made = 0;
  while (!held && made < 60) { const res = await send(`new${made}`, { game: 'defender', difficulty: ['Easy', 'Medium', 'Hard'][made % 3], value: 500 }, { from: '10.9.9.9' }); if (res.http === 200) made++; else if (res.code === 'FULL') made++; else held = res; }
  assert.equal(held.code, 'RATE_LIMIT'); assert.match(held.message, /new players/);
  let reads = 0; let last;
  for (; reads < 320; reads++) { last = await call('GET', '/games/board?game=flappy&difficulty=Easy', { from: '10.9.9.8' }); if (last.http !== 200) break; }
  assert.deepEqual([reads, last.code], [300, 'RATE_LIMIT']);
});

test('a visitor takes their lines away, and only theirs', async () => {
  const before = db.prepare('SELECT COUNT(*) FROM scoreboard_lines').pluck().get();
  assert.equal((await call('DELETE', '/games/board', {})).code, 'CLIENT_KEY');
  assert.deepEqual((await call('DELETE', '/games/board', { as: 'nobody' })).data, { removed: 0 });
  const gone = await call('DELETE', '/games/board', { as: 'anna' });
  assert.equal(gone.data.removed, 3);
  assert.equal(db.prepare('SELECT COUNT(*) FROM scoreboard_lines').pluck().get(), before - 3);
  assert.equal((await read('anna', { span: 'all' })).data.mine, null);
  assert.equal((await send('anna')).http, 200, 'they may come back');
});

test('the key is kept as a hash only, and no address at all', async () => {
  const all = JSON.stringify([db.prepare('SELECT * FROM scoreboard_players').all(), db.prepare('SELECT * FROM scoreboard_lines').all(), db.prepare('SELECT * FROM swarm_rate').all()]);
  for (const secret of ['annaxx', 'doraxx', '10.9.9.9', '10.1.']) assert.ok(!all.includes(secret), secret);
  assert.equal(db.prepare('SELECT DISTINCT length(keyHash) FROM scoreboard_players').pluck().get(), 32);
});

test('below 3 GB of free disk nothing new is taken, and the lists can still be read', async () => {
  free = 3 * GB - 1;
  const no = await send('emil');
  assert.deepEqual([no.http, no.code], [507, 'DISK_FULL']); assert.match(no.message, /scoreboard takes no new scores/);
  assert.equal((await read()).http, 200);
  free = 500 * GB;
  assert.equal((await send('emil')).http, 200);
});

test('Hand Runner keeps its own list', async () => {
  const saved = await call('POST', '/games/scores', { body: { playerName: 'Test', score: 10, distance: 20, difficulty: 'easy' } });
  assert.equal(saved.data.playerName, 'Test');
  assert.equal((await call('GET', '/games/scores?difficulty=easy')).data.items[0].score, 10);
});

test('the owner sees every list and takes a line away, nobody else does', async () => {
  for (const [method, path] of [['GET', '/admin/scoreboards'], ['GET', '/admin/scoreboards/lines'], ['DELETE', '/admin/scoreboards/lines/1']]) assert.equal((await call(method, path)).code, 'VAULT_REQUIRED', path);
  const all = (await call('GET', '/admin/scoreboards', { vault: true })).data;
  assert.equal(all.games.length, 40);
  const flappy = all.lists.find((l) => l.game === 'flappy' && l.difficulty === 'Easy');
  assert.equal(flappy.best.best, 60); assert.ok(flappy.lines > flappy.thisWeek);
  const list = (await call('GET', '/admin/scoreboards/lines?game=flappy&difficulty=Easy', { vault: true })).data;
  assert.deepEqual(list.lines.map((l) => l.best), [...list.lines.map((l) => l.best)].sort((a, b) => b - a));
  const newest = (await call('GET', '/admin/scoreboards/lines', { vault: true })).data;
  assert.equal(newest.lines.length, 50); assert.equal(newest.more, true);
  assert.deepEqual(newest.lines.map((l) => l.updatedAt), newest.lines.map((l) => l.updatedAt).sort().reverse());
  assert.ok(!('keyHash' in newest.lines[0]) && !('playerId' in newest.lines[0]));
  const { id } = list.lines[0];
  assert.equal((await call('DELETE', `/admin/scoreboards/lines/${id}`, { vault: true })).data.removed, 1);
  assert.equal((await call('DELETE', `/admin/scoreboards/lines/${id}`, { vault: true })).http, 404);
  assert.equal((await call('DELETE', '/admin/scoreboards/lines/abc', { vault: true })).http, 404);
  assert.equal((await call('GET', '/admin/scoreboards/lines?game=nothing', { vault: true })).http, 400);
});
