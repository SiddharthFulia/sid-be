// Many people at the same moment. Every like and every play has to be in the counters
// afterwards, exactly: on one server, and on several processes that write to one file.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

process.env.NODE_ENV = 'test';
const root = fileURLToPath(new URL('../../', import.meta.url));
const mod = (file) => JSON.stringify(pathToFileURL(path.join(root, file)).href);
const { db } = await import('../../services/aiVideo/db.js');
const { counts } = await import('../../services/games/likes.js');

const PROCESSES = 4;
const children = [];
test.after(() => { for (const child of children) child.kill(); });
/** A process of its own in this folder, so on this database file. Gives back its lines, one after the other. */
function start(code, ...args) {
  const child = spawn(process.execPath, ['--input-type=module', '-e', code, ...args], { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, CRONS: 'off' } });
  children.push(child);
  const said = [], waiting = [];
  let rest = '';
  child.stdout.on('data', (chunk) => {
    const lines = (rest + chunk).split('\n'); rest = lines.pop();
    for (const line of lines) if (line.startsWith('@')) { if (waiting.length) waiting.shift()(line.slice(1)); else said.push(line.slice(1)); }
  });
  return { say: (word) => child.stdin.write(`${word}\n`), next: () => new Promise((r) => { if (said.length) r(said.shift()); else waiting.push(r); }) };
}

const SERVER = `
  const { default: app } = await import(${mod('app.js')});
  const s = app.listen(0, '127.0.0.1', () => console.log('\\n@' + s.address().port));`;
// The first one alone, for it makes the tables. Several that make them at the same moment get in each other's way, and one may not start.
const ports = [await start(SERVER).next()];
ports.push(...await Promise.all(Array.from({ length: PROCESSES - 1 }, () => start(SERVER).next())));

// Now and then some of 500 connections were refused on a busy PC although the server was running; why is
// not known. The server has not seen those, so they knock again and nothing is counted twice. Any other
// error is one, and so is a server that lets nobody in for half a minute.
const knock = async (url, options, until = Date.now() + 30_000) => {
  try { return await fetch(url, options); } catch (err) {
    if (err.cause?.code !== 'ECONNREFUSED' || Date.now() > until) throw err;
    await new Promise((r) => { setTimeout(r, 20); }); return knock(url, options, until);
  }
};
let address = 0;
const send = async (port, what, body, key) => {
  const n = address++;
  const res = await knock(`http://127.0.0.1:${port}/api/games/${what}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': `10.${n >> 16}.${(n >> 8) & 255}.${n & 255}`, ...(key ? { 'x-client-key': key } : {}) }, body: JSON.stringify(body) });
  return { http: res.status, ...(await res.json()) };
};
const key = (n) => `person-${n}`.padEnd(32, 'x');
const lines = (game) => db.prepare('SELECT COUNT(*) FROM game_likes WHERE game = ?').pluck().get(game);
const good = (answers) => assert.deepEqual([...new Set(answers.map((a) => a.http))], [200], JSON.stringify(answers.find((a) => a.http !== 200)));
const is = (game, likes) => {
  assert.deepEqual([counts()[game]?.likes ?? 0, lines(game)], [likes, likes], `${game}: counter and lines`);
  assert.equal(db.prepare('SELECT COALESCE(SUM(likes), 0) FROM game_days WHERE game = ?').pluck().get(game), likes, `${game}: its days`);
};
const mixed = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

test('500 people like the same game at the same moment: 500', async () => {
  const answers = await Promise.all(Array.from({ length: 500 }, (_, i) => send(ports[0], 'like', { game: 'tetris', on: true }, key(i))));
  good(answers); is('tetris', 500);
  assert.deepEqual(answers.map((a) => a.data.likes).sort((a, b) => a - b), Array.from({ length: 500 }, (_, i) => i + 1), 'nobody sees the number of somebody else');
});

test('two people at the same moment, 100 times over, on two processes: always two more', async () => {
  for (let i = 0; i < 100; i++) {
    good(await Promise.all([send(ports[1], 'like', { game: 'pinball', on: true }, key(2 * i)), send(ports[2], 'like', { game: 'pinball', on: true }, key(2 * i + 1))]));
    is('pinball', 2 * i + 2);
  }
});

test('the same person 50 times at once: 1', async () => {
  good(await Promise.all(Array.from({ length: 50 }, (_, i) => send(ports[i % PROCESSES], 'like', { game: 'golf', on: true }, key(1)))));
  is('golf', 1);
  good(await Promise.all(Array.from({ length: 50 }, (_, i) => send(ports[i % PROCESSES], 'like', { game: 'golf', on: false }, key(1)))));
  is('golf', 0);
});

test(`500 people at the same moment on ${PROCESSES} processes with one file: 500`, async () => {
  good(await Promise.all(Array.from({ length: 500 }, (_, i) => send(ports[i % PROCESSES], 'like', { game: 'chess', on: true }, key(i)))));
  is('chess', 500);
});

test('likes and likes taken back mixed: those that stand are counted', async () => {
  const all = Array.from({ length: 300 }, (_, i) => i);
  good(await Promise.all(all.map((i) => send(ports[i % PROCESSES], 'like', { game: 'sudoku', on: true }, key(i)))));
  // A third takes it back, a third presses again, and a hundred new ones come, all at once.
  const now = [...all.slice(0, 100).map((i) => [i, false]), ...all.slice(100, 200).map((i) => [i, true]), ...all.slice(0, 100).map((i) => [i + 1000, true])];
  good(await Promise.all(mixed(now).map(([i, on], n) => send(ports[n % PROCESSES], 'like', { game: 'sudoku', on }, key(i)))));
  is('sudoku', 300);
  // On and off by the same people without any order: whatever comes out, counter and lines agree.
  await Promise.all(Array.from({ length: 400 }, (_, n) => send(ports[n % PROCESSES], 'like', { game: 'sudoku', on: Math.random() < 0.5 }, key(n % 40))));
  is('sudoku', lines('sudoku'));
});

test('400 plays at once with three reports each: 400 plays and every second', async () => {
  // The first report of a round comes before its later ones, and they reach the same server.
  await Promise.all(Array.from({ length: 400 }, async (_, i) => {
    const round = randomUUID(), port = ports[i % PROCESSES];
    good([await send(port, 'played', { game: 'galaga', seconds: 30, round })]);
    good(await Promise.all([send(port, 'played', { game: 'galaga', seconds: 7, round }), send(port, 'played', { game: 'galaga', seconds: 5, round })]));
  }));
  const { plays, seconds } = counts().galaga;
  assert.deepEqual([plays, seconds], [400, 400 * 42]);
});

test('without a pause: likes in three processes and matches of the rooms in a fourth', async () => {
  const LIKES = `
    const { setLike, moveLikes, whoHash } = await import(${mod('services/games/likes.js')});
    const from = Number(process.argv[1]); console.log('\\n@ready');
    process.stdin.once('data', () => {
      for (let i = 0; i < 1500; i++) {
        const who = whoHash({ key: 'own-' + (from + i) }); setLike('flappy', who, true); setLike('flappy', who, true);
        if (i % 3 === 0) setLike('flappy', who, false);
        else if (i % 3 === 1) { const account = whoHash({ account: from + i }); setLike('flappy', account, true); moveLikes(who, account); }
      }
      console.log('\\n@done'); process.exit(0);
    });`;
  const ROOMS = `
    const { default: Database } = await import(${mod('node_modules/better-sqlite3/lib/index.js')});
    const { playTables } = await import(${mod('services/rooms/tables.js')});
    const db = new Database('data/sid.db'); db.pragma('synchronous = NORMAL'); db.pragma('foreign_keys = ON');
    const t = playTables(db); console.log('\\n@ready');
    process.stdin.once('data', () => {
      for (let i = 0; i < 1000; i++) t.saveMatch({ game: 'tin-tanks', options: {}, isOpen: true, startedAt: Date.now(), seconds: 60, winner: 0, note: '', players: [0, 1, 2].map((seat) => ({ seat, name: 'P' + seat, bot: seat === 2 ? 1 : 0, place: seat + 1, score: 0 })) });
      console.log('\\n@done'); process.exit(0);
    });`;
  const all = [start(LIKES, '0'), start(LIKES, '10000'), start(LIKES, '20000'), start(ROOMS)];
  assert.deepEqual(await Promise.all(all.map((c) => c.next())), Array(4).fill('ready'));
  for (const c of all) c.say('go');
  assert.deepEqual(await Promise.all(all.map((c) => c.next())), Array(4).fill('done'));
  is('flappy', 3 * 1000);
  assert.deepEqual(counts()['play-tin-tanks'], { likes: 0, plays: 2000, seconds: 120_000 });
});
