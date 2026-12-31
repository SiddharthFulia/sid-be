// How much one visitor, and everybody together, may save in the chess library.
import { GB, aGame, aPuzzle, browser, caller, close, db, disk, vault } from './stack.mjs';
import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

after(close);
const TEN = 600_000, untilNext = () => TEN - (Date.now() % TEN);
// The windows begin on the clock. A test that would run across an edge waits for it.
beforeEach(async () => {
  if (untilNext() < 15_000) await new Promise((r) => setTimeout(r, untilNext() + 50));
  db.prepare('DELETE FROM swarm_rate').run();
});

let people = 0;
const address = () => `192.0.2.${++people}`;
const file = { collection: 'A file', games: [aGame(), aGame()] };
const save = (ask) => ask('POST', '/games', aGame()), upload = (ask) => ask('POST', '/games/bulk', file);
const statuses = async (n, ask) => { const all = []; for (let i = 0; i < n; i++) all.push((await ask()).status); return all; };
const saved = () => db.prepare('SELECT count(*) AS n FROM chess_games').get().n;

test('the sixth file in ten minutes is refused with a sentence and a time, and nothing of it is saved', async () => {
  const anna = browser(undefined, address());
  assert.deepEqual(await statuses(5, () => upload(anna)), [200, 200, 200, 200, 200]);
  const before = saved(), no = await upload(anna);
  assert.equal(no.status, 429);
  assert.match(no.message, /^At most 5 files of games can be saved in 10 minutes\. Try again in (a minute|\d+ minutes)\.$/);
  const wait = Number(no.headers.get('retry-after'));
  assert.ok(wait > 0 && wait <= 600 && Math.abs(wait * 1000 - no.retryAfterMs) < 1000, String(wait));
  assert.deepEqual([no.code, no.data, saved()], ['RATE_LIMIT', null, before]);
  assert.equal((await save(anna)).status, 200, 'a single game has a limit of its own');
  assert.equal((await anna('GET', '/games')).data.total, 11, 'reading has none');
});

test('sixty games in ten minutes, and the next one is not saved', async () => {
  const anna = browser(undefined, address());
  assert.deepEqual(new Set(await statuses(60, () => save(anna))), new Set([200]));
  const before = saved(), no = await save(anna);
  assert.deepEqual([no.status, no.message.replace(/in (a minute|\d+ minutes)\.$/, '…')], [429, 'At most 60 games can be saved in 10 minutes. Try again …']);
  assert.ok(Number(no.headers.get('retry-after')) > 0);
  assert.deepEqual([saved(), (await anna('GET', '/games')).data.total], [before, 60]);
});

test('a hundred and twenty changes in ten minutes, and the next one changes nothing', async () => {
  const from = address(), anna = browser(undefined, from), { id } = (await save(anna)).data;
  const change = (name, ask = anna) => ask('PATCH', `/games/${id}`, { name, pgn: `1. d4 {${name}} *` });
  for (let i = 1; i <= 120; i++) assert.equal((await change(`Name ${i}`)).status, 200);
  for (const ask of [anna, browser(undefined, from)]) {
    const no = await change('Too late', ask);
    assert.deepEqual([no.status, no.message.replace(/in (a minute|\d+ minutes)\.$/, '…')], [429, 'At most 120 changes to saved games can be made in 10 minutes. Try again …']);
    assert.ok(Number(no.headers.get('retry-after')) > 0);
  }
  const { data } = await anna('GET', `/games/${id}`);
  assert.deepEqual([data.name, data.pgn], ['Name 120', '1. d4 {Name 120} *']);
  assert.equal((await anna('DELETE', `/games/${id}`)).status, 200, 'deleting has no limit');
});

test('a new key or a forged header makes nobody a new visitor, and nobody uses up what another one may', async () => {
  const one = address(), other = address();
  assert.deepEqual(await statuses(6, () => upload(browser(undefined, one))), [200, 200, 200, 200, 200, 429]);
  const forgers = ['8.8.8.8', `${other}, ${one}`, '127.0.0.1', '', "x' OR 1=1"].flatMap((value) => ['x-forwarded-for', 'forwarded', 'x-client-ip', 'cf-connecting-ip', 'true-client-ip'].map((name) => caller({ [name]: value }, one)));
  for (const ask of forgers) assert.equal((await upload(ask)).status, 429);
  const pretender = caller({ 'x-forwarded-for': one }, other);
  assert.deepEqual(await statuses(6, () => upload(pretender)), [200, 200, 200, 200, 200, 429]);
});

test('everybody together saves thirty files in ten minutes, and it says that others are busy here', async () => {
  assert.deepEqual(new Set(await statuses(30, () => upload(browser(undefined, address())))), new Set([200]));
  const before = saved(), anna = browser(undefined, address()), no = await upload(anna);
  assert.equal(no.status, 429);
  assert.match(no.message, /^Many people are using this right now\. Try again in (a minute|\d+ minutes)\.$/);
  assert.ok(Number(no.headers.get('retry-after')) > 0);
  assert.equal(saved(), before);
  assert.equal((await save(anna)).status, 200, 'a single game still gets in');
});

test('twenty puzzle players in ten minutes, whatever key makes them', async () => {
  const from = address(), players = () => db.prepare('SELECT count(*) AS n FROM chess_puzzle_users').get().n;
  const make = (n, at = from) => browser(undefined, at)('POST', '/puzzles/users', { name: `Player ${n}` });
  for (let i = 1; i <= 20; i++) assert.equal((await make(i)).status, 200);
  const before = players(), no = await make(21);
  assert.deepEqual([no.status, no.message.replace(/in (a minute|\d+ minutes)\.$/, '…'), players()], [429, 'At most 20 puzzle players can be made in 10 minutes. Try again …', before]);
  assert.ok(Number(no.headers.get('retry-after')) > 0);
  assert.equal((await make(21, address())).status, 200);
});

test('sixty matches in ten minutes: the next one is not opened, and the ones that are open go on', async () => {
  const from = address(), anna = browser(undefined, from), matches = () => db.prepare('SELECT count(*) AS n FROM chess_matches').get().n;
  const open = (ask = anna) => ask('POST', '/matches', { whiteName: 'Anna' });
  const first = (await open()).data; for (let i = 2; i <= 60; i++) assert.equal((await open()).status, 200);
  const before = matches(), no = await open();
  assert.deepEqual([no.status, no.code, no.message.replace(/in (a minute|\d+ minutes)\.$/, '…'), matches()], [429, 'RATE_LIMIT', 'At most 60 games with a friend can be opened in 10 minutes. Try again …', before]);
  assert.equal((await anna('POST', `/matches/${first.matchId}/join`, { blackName: 'Ben' })).status, 200);
  assert.equal((await anna('POST', `/matches/${first.matchId}/move`, { session: first.whiteSession, uci: 'e2e4' })).status, 200);
  assert.equal((await open(browser(undefined, address()))).status, 200);
});

test('three hundred puzzles in ten minutes: the next one changes no rating, and the owner has no limit', async () => {
  const from = address(), anna = browser(undefined, from), puzzleId = aPuzzle('PLIMIT', 1300);
  const { data: { id: userId } } = await anna('POST', '/puzzles/users', { name: 'Anna the quick' });
  const solve = (ask = anna) => ask('POST', '/puzzles/attempt', { userId, puzzleId, success: true, difficulty: 'easy' });
  for (let i = 1; i <= 300; i++) assert.equal((await solve()).status, 200);
  const rating = () => db.prepare('SELECT rating FROM chess_puzzle_users WHERE id = ?').get(userId).rating, before = rating(), no = await solve();
  assert.deepEqual([no.status, no.message.replace(/in (a minute|\d+ minutes)\.$/, '…'), rating()], [429, 'At most 300 puzzles can be played in 10 minutes. Try again …', before]);
  assert.equal((await solve(vault)).status, 200);
});

test('nothing is saved that would leave less than 3 GB of the disk, and what is there stays in reach', async (t) => {
  t.after(() => { disk.free = 500 * GB; });
  const anna = browser(undefined, address()), id = (await save(anna)).data.id, long = 'é'.repeat(50_000);
  const before = saved(), no = 'The server is short of room and can not save games right now.';
  const big = aGame({ pgn: long }), bigFile = { ...file, games: Array(20).fill(big) };
  disk.free = 3 * GB + 90_000;                       // room for a small game, not for 100,000 bytes
  for (const [method, path, body] of [['POST', '/games', big], ['POST', '/games/bulk', bigFile], ['PATCH', `/games/${id}`, { pgn: long }]]) {
    const r = await anna(method, path, body);
    assert.deepEqual([r.status, r.code, r.message, r.data], [507, 'DISK_FULL', no, null], `${method} ${path}`);
  }
  assert.equal(saved(), before);
  assert.equal((await save(anna)).status, 200);
  disk.free = 3 * GB - 1;
  assert.deepEqual([(await save(anna)).status, (await upload(anna)).status, saved()], [507, 507, before + 1]);
  assert.equal((await anna('PATCH', `/games/${id}`, { name: 'A new name' })).data.name, 'A new name');
  assert.equal((await anna('GET', '/games')).data.total, 2);
  assert.equal((await anna('DELETE', `/games/${id}`)).status, 200);
});

test('no address is written into the database', async () => {
  const from = address(); await upload(browser(undefined, from)); await save(browser(undefined, from));
  const names = db.prepare('SELECT bucket FROM swarm_rate').all().map((r) => r.bucket);
  assert.ok(names.some((n) => n.startsWith('chess:bulk:ip:')) && names.some((n) => n.startsWith('chess:save:ip:')));
  assert.ok(!names.some((n) => n.includes('192.0.2.')));
});
