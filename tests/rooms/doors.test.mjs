// Who comes in, with and without an nginx that says who they are; and what happens
// when all rooms are taken.
import '../ownFolder.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { startServer } from './server.mjs';
import { groupOf } from '../../services/rooms/doors.js';
import { GAMES, loadGames } from '../../services/rooms/games.js';
import { heardText } from '../../services/rooms/hall.js';
import { clock } from '../../services/rooms/loop.js';
import { ticks } from '../../services/rooms/shared/protocol.js';
import { enter, liveIsFull, makeWay, newRoom, rooms } from '../../services/rooms/room.js';

const S = await startServer();
after(() => S.stop());
const NOBODY = { ip: null };     // no X-Real-IP: the way nginx sends everybody whose block doesn't set it
const crowd = (many, options) => Promise.all(Array.from({ length: many }, () => S.player(options).catch((err) => err)));
const inside = (p) => p.welcome?.t === 'welcome';
const owner = async () => (await (await fetch(`${S.root}/api/admin/rooms`, { headers: { authorization: `Bearer ${jwt.sign({ scope: 'vault' }, 'test-secret')}` } })).json()).data;

test('thirty people behind an nginx that does not say who they are come in, and open more than six rooms', async () => {
  const all = await crowd(30, NOBODY);
  assert.equal(all.filter(inside).length, 30);
  for (const p of all.slice(0, 9)) { p.send('open', { game: 'test-table', isOpen: true }); await p.until(() => p.room, 8000, 'a room'); }
  // The limit for a browser does not need an address.
  const { key } = all[0], tabs = await crowd(2, { ...NOBODY, key });
  tabs[0].send('open', { game: 'test-table', isOpen: true });
  await tabs[0].until(() => tabs[0].room);
  tabs[1].send('open', { game: 'test-table', isOpen: true });
  assert.equal((await tabs[1].next('no')).code, 'MANY');
  await S.until('the owner sees it', async () => (await owner()).addresses === false);
  assert.equal(S.log.split('nginx does not say who comes').length, 2, 'said once');
  for (const p of [...all, ...tabs]) p.kill();
});

test('thirty from one address: twelve come in, and a made-up header does not lock anybody out', async () => {
  const all = await crowd(30, { ip: '203.0.113.9' });
  assert.equal(all.filter(inside).length, 12);
  assert.ok(all.filter((p) => !inside(p)).every((p) => p.status === 429 || p.last('no').code === 'MANY'));
  await S.until('the owner sees it', async () => (await owner()).addresses === true);
  const others = await crowd(3, NOBODY);
  assert.equal(others.filter(inside).length, 3);
  for (const p of [...all, ...others]) p.kill?.();
});

test('an address is known only when somebody says it', () => {
  assert.equal(groupOf('127.0.0.1', {}), null);
  assert.equal(groupOf('::ffff:127.0.0.1', { 'x-real-ip': '' }), null);
  assert.equal(groupOf('::1', { 'x-real-ip': '127.0.0.1' }), null);
  const one = groupOf('127.0.0.1', { 'x-real-ip': '203.0.113.9' });
  assert.ok(one && one === groupOf('203.0.113.9', {}) && one !== groupOf('127.0.0.1', { 'x-real-ip': '203.0.113.10' }));
  // Who comes straight from outside can't claim to be somebody else.
  assert.equal(groupOf('203.0.113.9', { 'x-real-ip': '198.51.100.1' }), one);
});

test('when all are taken, the room in which somebody has waited alone for longest gives way, and no other', async () => {
  await loadGames();
  const minutes = (n) => ticks(n * 60);
  const visitor = (name) => ({ ws: { readyState: 0 }, sock: { writableLength: 0, write() {} }, name, look: {}, key: name, room: null, member: null, ask: null });
  const open = (name) => { const room = newRoom({ game: 'ribbon-arena', options: { minutes: 3 }, isOpen: true, watch: true, seats: 4, opener: { key: name, address: null } }); enter(room, visitor(name), false); return room; };
  clock.tick = 1000;
  const first = open('Ada'), second = open('Ben'), two = open('Cleo');
  enter(two, visitor('Dan'), false);
  clock.tick += minutes(4);
  makeWay(true);
  assert.equal(rooms.size, 3, 'four minutes are not long');
  second.touched = clock.tick;                 // Ben has just changed something
  clock.tick += minutes(2);
  clock.full = true;
  makeWay(true);
  assert.equal(rooms.size, 3, 'a busy loop has nothing from it');
  clock.full = false;
  first.asks.push({ pid: 9, conn: visitor('Eli') });
  makeWay(true);
  assert.equal(rooms.size, 3, 'somebody is at the door of the first');
  first.asks.length = 0;
  const { conn } = first.members[0];
  first.members[0].conn = null;
  makeWay(true);
  assert.equal(rooms.size, 3, 'nobody is there just now, so it does not count as taken anyway');
  first.members[0].conn = conn;
  makeWay(true);
  assert.deepEqual([first.closed, !!second.closed, !!two.closed], [true, false, false]);
  makeWay(true);
  assert.equal(rooms.size, 2);
  assert.equal(liveIsFull(), false);
  rooms.clear();
});

test('who may not open another room ends nobody else\'s by asking, and keeps the one they are in', async () => {
  await loadGames();
  const visitor = (name, key = name) => ({ ws: { readyState: 1 }, sock: { writableLength: 0, write() {} }, name, look: {}, key, address: null, games: { 'ribbon-arena': GAMES['ribbon-arena'].v }, room: null, member: null, ask: null });
  const open = (conn) => heardText(conn, JSON.stringify({ t: 'open', game: 'ribbon-arena', options: { minutes: 3 }, isOpen: true, watch: true, seats: 4 }));
  clock.tick = 1000;
  const waiting = Array.from({ length: 6 }, (_, i) => visitor(`Waits${i}`));
  const [one, two, three] = ['One', 'Two', 'Three'].map((name) => visitor(name, 'the same browser'));
  for (const conn of [...waiting, one, two]) open(conn);
  enter(one.room, visitor('Friend'), false);
  assert.equal(rooms.size, 8);
  assert.equal(liveIsFull(), true);
  clock.tick += ticks(6 * 60);
  const before = [...rooms.keys()], { room } = one;
  open(three);                                 // a third room for this browser
  open(one);                                   // the friend stays, so the room would too
  assert.deepEqual([...rooms.keys()], before);
  assert.equal(one.room, room);
  assert.equal(three.room, null);
  open(visitor('New'));                        // who may open one gets the place of who waits
  assert.equal(rooms.size, 8);
  assert.equal(waiting[0].room, null);
  rooms.clear();
});
