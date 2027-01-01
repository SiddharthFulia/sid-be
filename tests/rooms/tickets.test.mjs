// Who a connection counts for: the address in its ticket, or everybody without a good
// one together.
import '../ownFolder.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { ticketFrom } from './client.mjs';
import { sleep, startServer, twoIn } from './server.mjs';
import { STRANGERS, addressesKnown, groupOf, takeSecret, theSecret, ticketFor } from '../../services/rooms/tickets.js';

const S = await startServer();
after(() => S.stop());
const STRANGER = { ip: null };
const crowd = (many, options) => Promise.all(Array.from({ length: many }, (_, i) => S.player(typeof options === 'function' ? options(i) : options).catch((err) => err)));
const inside = (p) => p.welcome?.t === 'welcome';
const cameIn = (all) => all.filter(inside).length;
const leave = async (...all) => { for (const p of all.flat()) p.kill?.(); await sleep(300); };
const owner = async () => (await (await fetch(`${S.root}/api/admin/rooms`, { headers: { authorization: `Bearer ${jwt.sign({ scope: 'vault' }, 'test-secret')}` } })).json()).data;

const asks = (ip, peer = '127.0.0.1') => ({ headers: ip === undefined ? {} : { 'x-real-ip': ip }, socket: { remoteAddress: peer } });
const shows = (ticket, more = {}) => groupOf({ 'sec-websocket-protocol': `rooms, ${ticket}`, ...more });

test('a ticket says one address, and nobody can write one', (t) => {
  const mine = ticketFor(asks('203.0.113.9')), group = shows(mine);
  assert.notEqual(group, STRANGERS);
  assert.ok(![mine, Buffer.from(mine, 'base64url').toString('latin1')].some((s) => s.includes('203.0') || s.includes('.113')));      // three digits alone can be there by chance
  assert.equal(shows(ticketFor(asks('203.0.113.9'))), group);
  assert.equal(shows(ticketFor(asks('2001:db8:1:200::1'))), shows(ticketFor(asks('2001:db8:1:2ff::9'))), 'one home');
  assert.notEqual(shows(ticketFor(asks('203.0.113.10'))), group);
  // Who comes to the API straight from outside can't claim to be somebody else.
  assert.equal(shows(ticketFor(asks('198.51.100.1', '203.0.113.9'))), group);

  const [who, end, mark] = mine.split('.'), other = ticketFor(asks('203.0.113.10')).split('.');
  for (const wrong of [`${other[0]}.${end}.${mark}`, `${who}.${Number(end) + 1}.${mark}`, `${who}.${end}.${randomBytes(32).toString('base64url')}`, `${who}.${end}.`, `${who}.${end}`, mark, '', `${mine}.`, `${mine}x`]) assert.equal(shows(wrong), STRANGERS, wrong);
  assert.equal(groupOf({}), STRANGERS);
  // On /ws/ nginx hands on what a visitor says about themselves.
  assert.equal(groupOf({ 'x-real-ip': '203.0.113.9' }), STRANGERS);
  assert.equal(shows(mine, { 'x-real-ip': '198.51.100.1' }), group);

  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const fresh = ticketFor(asks('203.0.113.9'));
  t.mock.timers.tick(59_000);
  assert.equal(shows(fresh), group);
  t.mock.timers.tick(1000);
  assert.equal(shows(fresh), STRANGERS, 'a minute later');
  t.mock.timers.reset();

  const secret = theSecret();
  takeSecret('of another server');
  assert.equal(shows(ticketFor(asks('203.0.113.9')).replace(/^[^.]+/, who)), STRANGERS);
  const foreign = ticketFor(asks('203.0.113.9'));
  takeSecret(secret);
  assert.equal(shows(foreign), STRANGERS);
  assert.equal(shows(ticketFor(asks('203.0.113.9'))), group);
});

test('no ticket when nobody says who asks', () => {
  for (const req of [asks(), asks(''), asks('127.0.0.1', '::1'), asks(undefined, '::ffff:127.0.0.1')]) { assert.equal(ticketFor(req), null); assert.equal(addressesKnown(), false); }
  assert.ok(ticketFor(asks('203.0.113.9')) && addressesKnown());
});

test('the route: fresh every time, not kept anywhere, limited, and the owner sees whether nginx says who asks', async () => {
  const ask = (headers) => fetch(`${S.root}/api/rooms/ticket`, { headers });
  const nobody = await ask({});
  assert.deepEqual([nobody.status, (await nobody.json()).data], [200, { ticket: null }]);
  assert.equal((await owner()).addresses, false);
  const one = await ask({ 'x-real-ip': '203.0.113.50' });
  assert.equal(one.headers.get('cache-control'), 'no-store');
  assert.match((await one.json()).data.ticket, /^[\w-]{16}\.\d{13}\.[\w-]{43}$/);
  assert.equal((await owner()).addresses, true);
  const many = []; for (let i = 0; i < 125; i++) many.push((await ask({ 'x-real-ip': '203.0.113.51' })).status);
  // The minute of the clock may turn over once in between.
  assert.ok(many.slice(0, 100).every((s) => s === 200));
  const late = await ask({ 'x-real-ip': '203.0.113.51' });
  if (many.includes(429)) assert.ok(late.status === 200 || Number(late.headers.get('retry-after')) > 0);
  assert.equal((await ask({ 'x-real-ip': '203.0.113.52' })).status, 200);
});

test('everybody without a good ticket together gets what one address gets, and keeps nobody else out', async () => {
  const mine = await ticketFrom(S.ws, '203.0.113.60'), [who, end, mark] = mine.split('.');
  const ways = [
    () => STRANGER,
    (i) => ({ ...STRANGER, headers: { 'x-real-ip': `203.0.114.${i}` } }),
    (i) => ({ ...STRANGER, ticket: `${randomBytes(12).toString('base64url')}.${end}.${mark}`, name: `Eve ${i}` }),
    () => ({ ...STRANGER, ticket: `${who}.${Date.now() - 1000}.${mark}` }),
    () => ({ ...STRANGER, ticket: ticketFor(asks('203.0.113.60')) }),        // from this process, which has another secret
  ];
  const all = await crowd(30, (i) => ways[i % ways.length](i));
  assert.equal(cameIn(all), 12);
  assert.ok(all.filter((p) => !inside(p)).every((p) => p.status === 429 || p.last('no').code === 'MANY'));
  const friends = await crowd(5, {});
  assert.equal(cameIn(friends), 5);
  // Two rooms for live games for all of them, however many browsers they are.
  const [a, b, c] = all.filter(inside);
  for (const p of [a, b]) { p.send('open', { game: 'test-live', isOpen: true }); await p.until(() => p.room, 8000, 'a room'); }
  c.send('open', { game: 'test-live', isOpen: true });
  assert.equal((await c.next('no')).code, 'MANY');
  friends[0].send('open', { game: 'test-live', isOpen: true });
  await friends[0].until(() => friends[0].room, 8000, 'a room of their own');
  await leave(all, friends);
});

test('thirty from one address, each with a ticket of their own: twelve come in', async () => {
  const all = await crowd(30, { ip: '203.0.113.61' });
  assert.equal(cameIn(all), 12);
  await leave(all);
  // One ticket for all of them is no way round it.
  const ticket = await ticketFrom(S.ws, '203.0.113.62'), shared = await crowd(20, { ticket });
  assert.equal(cameIn(shared), 12);
  await leave(shared);
});

test('whose line breaks comes back with a new ticket to the same seat', async () => {
  const { a, b } = await (await twoIn(S)).begun(), seat = a.seat, code = a.room.key || a.room.id;
  a.kill();
  await b.until(() => b.room.seats[seat]?.here === false, 8000, 'the line is gone');
  const again = await S.player({ name: 'Ada', key: a.key });
  again.send('join', { code, seat: a.token });
  await again.until(() => again.seat === seat && again.playing, 8000, 'back');
  await leave(again, b);
});

test('a new rooms process knows the secret as well, a new API has another one', async () => {
  const old = await ticketFrom(S.ws, '203.0.113.70');
  S.endRooms();
  await S.ready(2);
  // Without the secret all twenty would be strangers, and only twelve of those come in.
  const two = [...await crowd(10, { ip: '203.0.113.70' }), ...await crowd(10, { ticket: await ticketFrom(S.ws, '203.0.113.71') })];
  assert.equal(cameIn(two), 20);
  await leave(two);
  S.api.signal();
  await S.api.ended;
  await S.start();
  await S.ready(3);
  assert.equal(cameIn(await crowd(1, { ticket: old })), 1, 'as a stranger');
  const fresh = [...await crowd(8, { ip: '203.0.113.70' }), ...await crowd(8, { ip: '203.0.113.71' })];
  assert.equal(cameIn(fresh), 16);
  await leave(fresh);
  assert.ok(!S.log.includes(old) && !S.log.includes(old.split('.')[2]));
});
