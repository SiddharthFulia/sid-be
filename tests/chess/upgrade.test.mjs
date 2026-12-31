// The first start of this version on a database of the version before it.
import '../ownFolder.mjs';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';

fs.mkdirSync('data');
const old = new Database('data/sid.db');
old.exec(`
  CREATE TABLE chess_games (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, pgn TEXT NOT NULL, fen TEXT NOT NULL, side TEXT, mode TEXT NOT NULL,
    engineName TEXT, engineType TEXT, engineStrength INTEGER, timeControl TEXT, result TEXT NOT NULL DEFAULT '*', moveCount INTEGER NOT NULL DEFAULT 0,
    createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL, collection TEXT, variant TEXT NOT NULL DEFAULT 'standard', startFen TEXT, movesUci TEXT);
  CREATE TABLE chess_matches (id TEXT PRIMARY KEY, status TEXT NOT NULL DEFAULT 'waiting', whiteSession TEXT NOT NULL, blackSession TEXT, whiteName TEXT, blackName TEXT,
    fen TEXT NOT NULL, pgn TEXT NOT NULL DEFAULT '', sideToMove TEXT NOT NULL DEFAULT 'w', moveCount INTEGER NOT NULL DEFAULT 0, result TEXT NOT NULL DEFAULT '*',
    timeControlId TEXT, baseMs INTEGER, incMs INTEGER, whiteMs INTEGER, blackMs INTEGER, createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL, lastMoveAt TEXT, completedAt TEXT,
    whiteLastSeenAt TEXT, blackLastSeenAt TEXT, takebackRequest TEXT);
  CREATE TABLE chess_puzzle_users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, rating INTEGER NOT NULL DEFAULT 1000, solved_count INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL, last_active_at INTEGER);
  INSERT INTO chess_puzzle_users (name, rating, solved_count, created_at, last_active_at) VALUES ('Anna', 1450, 30, 1, 9), ('Boris', 1000, 0, 2, NULL);
`);
const now = new Date().toISOString();
const oldInsert = "INSERT INTO chess_games (name, pgn, fen, mode, createdAt, updatedAt) VALUES (?, '1. e4 *', '8/8/8/8/8/8/8/8 w - - 0 1', 'play', ?, ?)";
for (const name of ['The old row', 'Another']) old.prepare(oldInsert).run(name, now, now);
old.prepare("INSERT INTO chess_matches (id, status, whiteSession, blackSession, fen, pgn, sideToMove, moveCount, createdAt, updatedAt) VALUES ('abc23', 'active', 'w', 'b', 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', 'e4', 'b', 1, ?, ?)").run(now, now);
const before = old.prepare('SELECT * FROM chess_games ORDER BY id').all();
const players = old.prepare('SELECT * FROM chess_puzzle_users ORDER BY id').all();
old.close();

const { aPuzzle, browser, close, db, oldPage, vault } = await import('./stack.mjs');
test.after(close);
const columns = (table) => db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);

test('the columns are added once, also when it starts again', () => {
  const store = new URL('../../routes/chess/index.js', import.meta.url).href;
  const again = execFileSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(store)}); process.exit(0)`], { encoding: 'utf8' });
  assert.ok(!/chess_|belong to a browser/.test(again), again);
  assert.equal(columns('chess_games').filter((c) => c === 'ownerHash').length, 1);
  assert.deepEqual(columns('chess_matches').filter((c) => c.endsWith('OwnerHash')), ['whiteOwnerHash', 'blackOwnerHash']);
  assert.equal(columns('chess_puzzle_users').filter((c) => c === 'ownerHash').length, 1);
});

test('old rows stay as they were, and only the vault sees them', async () => {
  assert.deepEqual(db.prepare('SELECT * FROM chess_games ORDER BY id').all(), before.map((row) => ({ ...row, ownerHash: null })));
  for (const ask of [browser(), oldPage]) {
    assert.deepEqual((await ask('GET', '/games')).data.items, []);
    assert.deepEqual([(await ask('GET', '/games/1')).status, (await ask('PATCH', '/games/1', { name: 'x' })).status], [404, 404]);
  }
  assert.deepEqual((await vault('GET', '/games')).data.items.map((g) => g.name).sort(), ['Another', 'The old row']);
});

test('old puzzle players stay in the list as they were, and only the vault changes their rating', async () => {
  const anna = browser(), puzzleId = aPuzzle(), attempt = { userId: 1, puzzleId, success: true, attemptsUsed: 1, difficulty: 'hard' };
  assert.deepEqual((await anna('GET', '/puzzles/users')).data.items, players.map((p) => ({ ...p, mine: false })));
  for (const ask of [anna, oldPage]) assert.equal((await ask('POST', '/puzzles/attempt', attempt)).data.newRating, 1450);
  assert.deepEqual(db.prepare('SELECT * FROM chess_puzzle_users ORDER BY id').all(), players.map((p) => ({ ...p, ownerHash: null })));
  assert.equal((await vault('POST', '/puzzles/attempt', attempt)).data.newRating, 1490);
});

test('a match that was running goes on, and is given to nobody at its end', async () => {
  assert.equal((await oldPage('POST', '/matches/abc23/move', { session: 'b', uci: 'e7e5' })).data.moveCount, 2);
  assert.equal((await browser()('POST', '/matches/abc23/resign', { session: 'w' })).data.result, '0-1');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM chess_games').get().n, before.length);
});

test('the version before still writes into the new table', () => {
  assert.equal(db.prepare(oldInsert).run('After going back', now, now).changes, 1);
});

test('the list of a browser uses its index', () => {
  const plan = db.prepare('EXPLAIN QUERY PLAN SELECT * FROM chess_games WHERE ownerHash = ? ORDER BY updatedAt DESC, id DESC LIMIT 50').all('x').map((s) => s.detail).join();
  assert.match(plan, /idx_chess_games_owner/);
});
