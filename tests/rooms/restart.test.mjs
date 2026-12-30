// The file with the running rooms: what comes out is what went in, and nothing wrong
// in it does more harm than the loss of one room.
import '../ownFolder.mjs';
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import './preload.mjs';
import { clock } from '../../services/rooms/loop.js';
import { readRooms, saveRooms, waitForThePrevious } from '../../services/rooms/restart.js';
import { cleanLook } from '../../services/rooms/shared/look.js';
import { enter, finish, maybeStart, newRoom, rooms, stepRoom } from '../../services/rooms/room.js';
import { COUNTDOWN } from '../../services/rooms/shared/protocol.js';

const FILE = 'data/rooms-running.json';
const hash = () => createHash('sha256').update(randomBytes(8)).digest('hex');
const visitor = (name) => ({ ws: { readyState: 0 }, sock: { writableLength: 0, write() {} }, name, look: cleanLook({ top: 3 }), key: hash(), room: null, member: null, ask: null });
fs.mkdirSync('data', { recursive: true });
beforeEach(() => { rooms.clear(); fs.rmSync(FILE, { force: true }); });

/** A match of two that has run for a while. */
function playing(game = 'test-live', steps = 300, more = {}) {
  const [a, b] = [visitor('Ada'), visitor('Ben')];
  const room = newRoom({ game, options: {}, isOpen: false, watch: true, seats: 2, opener: { key: a.key, address: 'x' }, ...more });
  for (const v of [a, b]) enter(room, v, false);
  for (const m of room.members) m.ready = true;
  maybeStart(room);
  assert.equal(room.status, 'countdown');
  for (const to = clock.tick + COUNTDOWN + steps; clock.tick < to;) { clock.tick++; stepRoom(room, clock.tick, false); }
  assert.equal(room.status, 'playing');
  return room;
}
const kept = () => JSON.parse(fs.readFileSync(FILE, 'utf8'));
const read = (change) => { const all = kept(); change(all, all.rooms[0]); fs.writeFileSync(FILE, JSON.stringify(all)); rooms.clear(); return readRooms(); };

test('a room comes back as it was: seats, tokens, wins, the state of the match', () => {
  for (const game of ['test-live', 'test-table']) {
    rooms.clear();
    const room = playing(game);
    room.members[1].wins = 4; room.refused.add(hash());
    const state = JSON.stringify(room.match.state), n = room.match.n;
    assert.equal(saveRooms(), 1);
    assert.deepEqual(fs.readdirSync('data').filter((f) => /tmp/.test(f)), []);
    assert.ok(!fs.readFileSync(FILE, 'utf8').includes('"address"'));
    rooms.clear();
    assert.equal(readRooms(), 1);
    assert.ok(!fs.existsSync(FILE), 'the file is used once');
    const again = rooms.get(room.id);
    assert.deepEqual(['key', 'game', 'options', 'isOpen', 'watch', 'round', 'first', 'seed', 'since', 'pids'].map((k) => again[k]), ['key', 'game', 'options', 'isOpen', 'watch', 'round', 'first', 'seed', 'since', 'pids'].map((k) => room[k]));
    assert.deepEqual(again.members.map(({ pid, name, look, key, token, seat, wins, conn }) => [pid, name, look, key, token, seat, wins, conn]), room.members.map(({ pid, name, look, key, token, seat, wins }) => [pid, name, look, key, token, seat, wins, null]));
    assert.deepEqual([again.host.pid, again.status, again.waits, again.refused.size, JSON.stringify(again.match.state)], [room.host.pid, 'countdown', true, 1, state]);
    if (game === 'test-table') assert.equal(again.match.n, n);
    assert.equal(readRooms(), 0);
  }
});

test('a computer player takes its chance from a number of its own, and keeps it over a restart', () => {
  const rand = [0, 1].map(() => {
    rooms.clear();
    const room = playing();
    room.seed = 5;
    for (const m of room.members) m.bot = 1;
    for (const to = clock.tick + 8; clock.tick < to;) { clock.tick++; stepRoom(room, clock.tick, false); }
    for (const m of room.members) m.key = null;
    const minds = structuredClone(room.match.minds);
    saveRooms(); rooms.clear(); readRooms();
    assert.deepEqual(rooms.get(room.id).match.minds, minds);
    return minds.map((m) => m.rand);
  });
  assert.equal(new Set(rand.flat()).size, 4, 'the same seed, other numbers');
});

test('a room that shows its result, and one that gathers, come back too', () => {
  const done = playing(), open = newRoom({ game: 'test-table', options: {}, isOpen: true, watch: false, seats: 2, opener: { key: hash(), address: 'x' } });
  enter(open, visitor('Cem'), false);
  finish(done, done.play.over({ ...done.match.state, n: 1e9 }));
  assert.equal(saveRooms(), 2);
  rooms.clear();
  assert.equal(readRooms(), 2);
  assert.deepEqual([rooms.get(done.id).status, rooms.get(done.id).result.places.length], ['result', 2]);
  assert.deepEqual([rooms.get(open.id).status, rooms.get(open.id).isOpen, rooms.get(open.id).watch, rooms.get(open.id).seats[0].name], ['gather', true, false, 'Cem']);
});

test('a file that is cut off, old, from the future, or of another version is left alone', () => {
  playing();
  saveRooms();
  const text = fs.readFileSync(FILE, 'utf8');
  for (const wrong of [text.slice(0, -40), '', 'null', '[]', '{}', '7', '{"p":1}', '\u0000']) { rooms.clear(); fs.writeFileSync(FILE, wrong); assert.equal(readRooms(), 0); assert.ok(!fs.existsSync(FILE)); }
  for (const change of [(f) => { f.at -= 130_000; }, (f) => { f.at += 130_000; }, (f) => { f.at = null; }, (f) => { f.p += 1; }, (f) => { f.rooms = { length: 1 }; }]) { fs.writeFileSync(FILE, text); assert.equal(read(change), 0); }
  fs.writeFileSync(FILE, text);
  assert.equal(read(() => {}), 1);
});

test('one wrong field costs one room, and the others go on', () => {
  playing(); playing('test-table');
  saveRooms();
  const text = fs.readFileSync(FILE, 'utf8');
  const wrong = {
    'an unknown game': (r) => { r.game = '__proto__'; }, 'older rules': (r) => { r.v = 0; }, 'the id of a path': (r) => { r.id = '../../'; }, 'no key': (r) => { delete r.key; },
    'an opener without a hash': (r) => { r.opener = 'me'; }, 'too many seats': (r) => { r.seats = 1e9; }, 'members that are none': (r) => { r.members = 'x'; }, 'a member that is null': (r) => { r.members[0] = null; },
    'two on one seat': (r) => { r.members[1].seat = 0; }, 'a seat that is not there': (r) => { r.members[1].seat = 7; }, 'a computer with a key': (r) => { r.members[0].bot = 1; },
    'a token of an object': (r) => { r.members[0].token = {}; }, 'no match': (r) => { delete r.match; }, 'no state': (r) => { r.match.state = 'x'; }, 'an empty state': (r) => { r.match.state = {}; },
    'no players': (r) => { r.players = null; }, 'a time that is none': (r) => { r.played = -1; }, 'a round of text': (r) => { r.round = '1'; },
  };
  for (const [what, change] of Object.entries(wrong)) {
    fs.writeFileSync(FILE, text);
    const n = read((_, r) => change(r));
    assert.deepEqual([n, rooms.size, [...rooms.values()][0].game], [1, 1, 'test-table'], what);
  }
  assert.equal({}.v, undefined);
  // Names and looks are cleaned again, options too.
  fs.writeFileSync(FILE, text);
  assert.equal(read((_, r) => { r.members[0].name = '<b>'; r.members[0].look = { top: 1, bad: { x: 1 } }; r.options = { goal: 1e9, more: 1 }; }), 2);
  const [first] = rooms.values();
  assert.deepEqual([first.members[0].name, first.members[0].look, first.options.goal], ['Player', cleanLook({ top: 1 }), 3]);
});

test('fifty rooms are written in a blink, and read as fast', () => {
  for (let i = 0; i < 50; i++) {
    const room = playing(i % 2 ? 'test-live' : 'test-table', 2);
    if (i % 2) room.match.state.more = Array.from({ length: 3000 }, (_, n) => n * 1.1);      // a large state
  }
  const from = performance.now();
  assert.equal(saveRooms(), 50);
  const written = performance.now() - from;
  rooms.clear();
  assert.equal(readRooms(), 50);
  const all = performance.now() - from;
  assert.ok(written < 1000 && all < 3000, `${written.toFixed()} ms to write, ${all.toFixed()} ms with reading`);
});

test('the next process waits for the one before, but not for ever', async () => {
  fs.writeFileSync('data/rooms.pid', String(process.ppid));
  const from = performance.now();
  await waitForThePrevious(300);
  assert.ok(performance.now() - from >= 280);
  assert.equal(fs.readFileSync('data/rooms.pid', 'utf8'), String(process.pid));
  for (const text of ['', 'x', '-1', '0', '999999999']) { fs.writeFileSync('data/rooms.pid', text); const at = performance.now(); await waitForThePrevious(3000); assert.ok(performance.now() - at < 500, text); }
});

test('one that hangs is ended after that, but only when it is sure to be the rooms', async () => {
  const worker = fileURLToPath(new URL('../../workers/rooms.js', import.meta.url));
  const old = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)']), ended = new Promise((r) => { old.once('exit', r); });
  const wait = (...words) => { fs.writeFileSync('data/rooms.pid', String(old.pid)); return waitForThePrevious(200, () => `${words.join('\0')}\0`); };
  // The same number may belong to anything else by now.
  await wait('node', '/home/somebody/other.js');
  await wait('nano', `${worker}.txt`);
  await wait('');
  assert.equal(old.exitCode ?? old.signalCode, null);
  await wait('/usr/bin/node', '--max-old-space-size=320', worker);
  const end = await Promise.race([ended.then(() => 'ended'), new Promise((r) => { setTimeout(r, 5000, 'still there'); })]);
  old.kill();
  assert.equal(end, 'ended');
  assert.equal(fs.readFileSync('data/rooms.pid', 'utf8'), String(process.pid));
});

test('a disk that takes nothing more costs the file, not the rooms; and half written files of before go', async () => {
  // A folder in the place of a file: nobody can write, read or remove it as one.
  const inTheWay = (file) => { fs.rmSync(file, { recursive: true, force: true }); fs.mkdirSync(`${file}/x`, { recursive: true }); };
  inTheWay('data/rooms.pid');
  await waitForThePrevious(200);
  fs.rmSync('data/rooms.pid', { recursive: true });
  inTheWay(FILE);
  assert.equal(readRooms(), 0);
  fs.rmSync(FILE, { recursive: true });

  for (const name of ['rooms-running.json.17.tmp', 'rooms-running.json.4711.tmp', 'rooms-running.json.tmp.keep', 'other.17.tmp']) fs.writeFileSync(`data/${name}`, '{"p":');
  playing();
  saveRooms();
  rooms.clear();
  assert.equal(readRooms(), 1);
  assert.deepEqual(fs.readdirSync('data').filter((name) => name.includes('.tmp')).sort(), ['other.17.tmp', 'rooms-running.json.tmp.keep']);
});

test('a file that can be read but not removed is not used: it might end the process again and again', () => {
  playing();
  saveRooms();
  rooms.clear();
  const { rmSync } = fs;
  fs.rmSync = () => { throw Object.assign(new Error('read-only file system'), { code: 'EROFS' }); };
  try { assert.equal(readRooms(), 0); } finally { fs.rmSync = rmSync; }
  assert.equal(rooms.size, 0);
});
