// Who comes in, with and without an nginx that says who they are; and what happens
// when all rooms are taken.
import '../ownFolder.mjs';
import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { startServer } from './server.mjs';
import { groupOf } from '../../services/rooms/doors.js';
import { GAMES, loadGames } from '../../services/rooms/games.js';
import { everySecond, heardText } from '../../services/rooms/hall.js';
import { clock } from '../../services/rooms/loop.js';
import { STATUS, ticks } from '../../services/rooms/shared/protocol.js';
import { MOST_LIVE, enter, lineGone, liveIsFull, makeWay, newRoom, rooms } from '../../services/rooms/room.js';

const S = await startServer();
after(() => S.stop());
beforeEach(() => { rooms.clear(); clock.full = false; });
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
  everySecond();
  clock.tick += minutes(4);
  makeWay(true);
  assert.equal(rooms.size, 3, 'four minutes are not long');
  first.touched = clock.tick;                  // who only keeps clicking has no more right to the place
  second.soloSince = clock.tick;               // a friend of Ben's has just left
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
  const waiting = Array.from({ length: MOST_LIVE.rooms - 2 }, (_, i) => visitor(`Waits${i}`));
  const [one, two, three] = ['One', 'Two', 'Three'].map((name) => visitor(name, 'the same browser'));
  for (const conn of [...waiting, one, two]) open(conn);
  enter(one.room, visitor('Friend'), false);
  assert.equal(rooms.size, MOST_LIVE.rooms);
  assert.equal(liveIsFull(), true);
  clock.tick += ticks(6 * 60);
  const before = [...rooms.keys()], { room } = one;
  open(three);                                 // a third room for this browser
  open(one);                                   // the friend stays, so the room would too
  assert.deepEqual([...rooms.keys()], before);
  assert.equal(one.room, room);
  assert.equal(three.room, null);
  open(visitor('New'));                        // who may open one gets the place of who waits
  assert.equal(rooms.size, MOST_LIVE.rooms);
  assert.equal(waiting[0].room, null);
  rooms.clear();
});

// A visitor without a socket, for the hall itself.
const guest = (name, { address = null, key = name } = {}) => ({ ws: { readyState: 1 }, sock: { writableLength: 0, write() {} }, name, look: {}, key, address, games: Object.fromEntries(Object.entries(GAMES).map(([id, g]) => [id, g.v])), room: null, member: null, ask: null });
const tell = (conn, m) => heardText(conn, JSON.stringify(m));
const RIBBON = { t: 'open', game: 'ribbon-arena', options: { minutes: 3 }, isOpen: true, seats: 4 };

test('two live rooms for an address, and board games besides; without an address nobody is counted together', async () => {
  await loadGames();
  const opens = (name, address, more = {}) => { const conn = guest(name, { address }); tell(conn, { ...RIBBON, ...more }); return !!conn.room; };
  assert.deepEqual(['Ada', 'Ben', 'Cleo'].map((name) => opens(name, 'one')), [true, true, false]);
  assert.equal(opens('Dan', 'one', { game: 'chess', options: {}, seats: 2 }), true);
  assert.equal(opens('Eli', 'another'), true);
  assert.deepEqual(['F', 'G', 'H', 'I', 'J'].map((name) => opens(name, null)), [true, true, true, true, true]);
  rooms.clear();
});

test('rooms that somebody has left by closing the tab make way for their next one, the oldest first', async () => {
  await loadGames();
  clock.tick = 1000;
  const opens = (address, game = RIBBON.game) => { clock.tick += 10; const conn = guest('Ada', { address }); tell(conn, { ...RIBBON, game, options: {}, seats: 2 }); return conn; };
  const [first, second] = [opens('one'), opens('one')], [old, newer] = [first.room, second.room];
  assert.equal(opens('one').room, null, 'both are in use');
  clock.tick += 10; lineGone(second);
  clock.tick += 10; lineGone(first);
  const third = opens('one');
  assert.ok(third.room);
  assert.deepEqual([!!old.closed, !!newer.closed], [false, true]);
  assert.equal(rooms.size, 2);
  // Other people's rooms from there count as before, and nothing ends for nothing.
  rooms.clear();
  const eve = opens('one');
  lineGone(eve);
  const others = ['Ben', 'Cleo'].map((name) => { const conn = guest(name, { address: 'one' }); tell(conn, RIBBON); return conn; });
  assert.deepEqual(others.map((c) => !!c.room), [true, false]);
  assert.ok(opens('one').room, 'her own empty one makes way');
  assert.equal(rooms.size, 2);
  const [left] = [...rooms.values()].filter((r) => r.opener.key === 'Ada');
  lineGone(left.members[0].conn);
  const more = guest('Dan', { address: 'one' });
  tell(more, { ...RIBBON, game: 'chess', options: {}, seats: 2 });
  assert.ok(more.room);
  assert.ok(!left.closed, 'a board game had room beside them');
  rooms.clear();
});

test('alone with computers: the room makes way after five minutes, but no match is cut off without a word before', async () => {
  await loadGames();
  const minutes = (n) => { for (let i = 0; i < n * 60; i++) { clock.tick += ticks(1); for (const r of rooms.values()) for (const m of r.members) m.active = clock.tick; everySecond(); } };
  clock.tick = 1000;
  const all = Array.from({ length: MOST_LIVE.rooms }, (_, i) => guest(`Solo${i}`));
  for (const conn of all) {
    tell(conn, RIBBON);
    for (let i = 0; i < 3; i++) tell(conn, { t: 'bot', add: 3 });
    tell(conn, { t: 'ready', on: true });
    clock.tick += 10;
  }
  const first = all[0].room, match = () => { first.status = STATUS.PLAYING; first.at = clock.tick; first.touched = clock.tick; };
  assert.equal(first.status, STATUS.COUNTDOWN);
  const comes = (name) => { const conn = guest(name); tell(conn, RIBBON); return !!conn.room; };
  match();
  minutes(4);
  assert.equal(comes('Early'), false);
  assert.equal(first.closed, undefined, 'four minutes are not long');
  // Their third match in a row began two minutes ago, and so did those of all others.
  minutes(4);
  for (const { room } of all) { room.status = STATUS.PLAYING; room.at = clock.tick; }
  minutes(2);
  assert.equal(comes('Vera'), false);
  assert.equal(rooms.size, MOST_LIVE.rooms, 'nobody is thrown out of a match that has just begun');
  // It was their last one there: once more is not possible while others wait.
  Object.assign(first, { status: STATUS.RESULT, match: null });
  tell(all[0], { t: 'ready', on: true });
  assert.equal(first.closed, true);
  assert.equal(all[0].room, null);
  assert.equal(comes('Vera'), true);
  // And a match that has lasted for more than five minutes ends for somebody.
  minutes(4);
  assert.equal(comes('Willi'), true);
  assert.equal(rooms.size, MOST_LIVE.rooms);
  // With a second person in it a room is safe.
  for (const { room } of all) if (room) enter(room, guest('Friend'), true);
  minutes(6);
  const safe = all.map((c) => c.room).filter(Boolean);
  comes('Xenia');
  assert.ok(safe.every((r) => !r.closed));
  rooms.clear();
});

test('a second person who has just come saves the room, also when it was the last match', async () => {
  await loadGames();
  clock.tick = 1000;
  const all = Array.from({ length: MOST_LIVE.rooms }, (_, i) => guest(`Solo${i}`));
  for (const conn of all) tell(conn, RIBBON);
  const { room } = all[0];
  room.last = true;
  tell(all[0], { t: 'ready', on: true });
  const friend = guest('Friend');
  tell(friend, { t: 'join', code: room.id });
  tell(friend, { t: 'ready', on: true });
  assert.ok(!room.closed);
  assert.equal(room.status, STATUS.COUNTDOWN);
});

test('a room that opens and ends within a second does not stay in anybody\'s lobby', async () => {
  await loadGames();
  const ada = guest('Ada'), look = guest('', { key: 'look' }), heard = [];
  look.sock.write = (frame) => heard.push(String(frame));
  everySecond();
  tell(ada, RIBBON);
  const { id } = ada.room;
  tell(look, { t: 'lobby', on: true });
  assert.ok(heard.at(-1).includes(`"id":"${id}"`));
  tell(ada, { t: 'leave' });
  everySecond();
  assert.match(heard.at(-1), new RegExp(`"gone":\\["${id}"\\]`));
});

test('sent away is sent away: a new browser from there does not come in, but the others of a house stay welcome', async () => {
  await loadGames();
  let n = 0;
  const comes = (room, address, more = {}) => { const conn = guest(`Guest ${String.fromCharCode(65 + n++)}`, { address, ...more }); tell(conn, { t: 'join', code: room.isOpen ? room.id : room.key }); return conn; };
  const sendAway = (host, conn) => { tell(host, { t: 'kick', who: conn.member.pid }); assert.equal(conn.room, null); };
  const host = guest('Ada', { address: 'home' });
  tell(host, RIBBON);
  const { room } = host;
  const eve = comes(room, 'far');
  sendAway(host, eve);
  assert.ok(!comes(room, 'far').room, 'the next key from the same address');
  assert.ok(comes(room, 'elsewhere').room);
  // Somebody of the host's own house: only that browser stays out.
  const brother = comes(room, 'home');
  sendAway(host, brother);
  assert.ok(!comes(room, 'home', { key: brother.key }).room);
  assert.ok(comes(room, 'home').room);
  // The one who opened the room comes back to it in any case.
  const friend = room.members.find((m) => m.conn.address === 'elsewhere').conn;
  tell(host, { t: 'hand', who: friend.member.pid });
  for (const m of room.members.filter((x) => x.conn !== host && x.conn !== friend)) tell(friend, { t: 'kick', who: m.pid });
  tell(host, { t: 'leave' });
  assert.ok(comes(room, 'home', { key: 'Ada' }).room);

  // At the door of a closed room it is the same with a no.
  const closed = guest('Cleo');
  tell(closed, { ...RIBBON, isOpen: false });
  const say = (conn, yes) => tell(closed, { t: 'answer', who: conn.ask.pid, yes });
  say(comes(closed.room, 'far'), false);
  assert.ok(!comes(closed.room, 'far').ask);
  // Nobody knows the addresses: a no is for one, not for all.
  say(comes(closed.room, null), false);
  assert.ok(comes(closed.room, null).ask);
});
