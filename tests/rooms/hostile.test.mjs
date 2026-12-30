// Players who do not play by the rules: rubbish, floods, borrowed seats, a clock of
// their own, a line that is never read.
import '../ownFolder.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import live from './games/test-live.js';
import { newKey } from './client.mjs';
import { sleep, startServer, twoIn } from './server.mjs';
import { Writer } from '../../services/rooms/shared/codec.js';
import { cleanLook } from '../../services/rooms/shared/look.js';
import { BIN, EARLY, REWIND, mostSeen } from '../../services/rooms/shared/protocol.js';

const S = await startServer();
after(() => S.stop());
/** Two honest players beside every attack; afterwards their match must have gone on evenly. */
async function beside(attack) {
  const { a, b } = await (await twoIn(S)).begun();
  let gap = 0, last = performance.now();
  a.onPicture = () => { const now = performance.now(); gap = Math.max(gap, now - last); last = now; };
  const from = a.tick, at = performance.now();
  await attack(a);
  const steps = a.tick - from, due = (performance.now() - at) / 7.8125;
  assert.ok(steps > due * 0.85 - 40, `${steps} steps of ${Math.round(due)}`);
  assert.ok(gap < 1000, `a hole of ${Math.round(gap)} ms`);
  a.input(live, { dir: 1 });
  await b.until(() => b.state(live).x[0] > 0.2);
  a.kill(); b.kill();
}

test('rubbish as text: five times in a minute, then the line is closed', () => beside(async () => {
  const deep = '['.repeat(500) + ']'.repeat(500);
  const wrong = ['', '{', 'null', '7', '"x"', '[]', '{}', '{"t":7}', '{"t":"constructor"}', '{"t":"__proto__"}', '{"t":"toString"}', deep, '\u0000', '{"t":"nothing"}'];
  for (let i = 0; i < wrong.length; i += 5) {
    const p = await S.player();
    for (const text of [...wrong.slice(i, i + 5), ...wrong].slice(0, 5)) p.raw(text);
    assert.equal((await p.gone()).code, 1008);
  }
  // Before hello nothing else counts, and who never says it is sent away.
  const mute = await S.player({ hello: false });
  mute.send('open', { game: 'test-live' });
  assert.equal((await mute.gone(9000)).code, 1008);
}));

test('fields that are no fields: names of prototypes, huge numbers, wrong kinds', () => beside(async () => {
  const p = await S.player({ name: 'Eve' });
  const said = async (text) => { await sleep(130); const next = p.next('no', 3000).catch(() => null); p.raw(text); return next; };
  assert.equal((await said('{"t":"open","game":"__proto__"}')).code, 'GONE');
  assert.equal((await said('{"t":"open","game":"constructor"}')).code, 'GONE');
  assert.equal((await said('{"t":"open","game":{"toString":1}}')).code, 'GONE');
  p.raw('{"t":"open","game":"test-live","isOpen":"yes","watch":0,"seats":1e308,"options":{"__proto__":{"goal":200},"goal":1e999,"seconds":"600","constructor":1}}');
  await p.until(() => p.room);
  assert.deepEqual([p.room.options, p.room.seats.length, p.room.isOpen, p.room.watch], [{ goal: 3, seconds: 600, trouble: 'no' }, 2, false, true]);
  const { id, key } = p.room;
  await sleep(1000);
  p.raw('{"t":"set","options":{"goal":null},"seats":2.5}');
  p.raw('{"t":"me","name":"Eve","look":{"__proto__":{"admin":1},"who":"<script>","hat":1e99,"top":3}}');
  await p.until(() => p.room?.seats[0].look.top === 3);
  assert.deepEqual(p.room.seats[0].look, cleanLook({ top: 3 }));
  p.raw('{"t":"kick","who":"1"}'); p.raw('{"t":"hand","who":null}'); p.raw('{"t":"answer","who":{"pid":1},"yes":true}');
  await sleep(300);
  assert.equal(p.closed, null);
  assert.deepEqual([p.room.id, p.room.key], [id, key]);
  assert.equal({}.goal, undefined);
  // Wrong seats and reactions are no proper messages.
  for (const text of ['{"t":"sit","to":-7}', '{"t":"sit","to":1.5}', '{"t":"say","n":-1}', '{"t":"say","n":1e9}', '{"t":"bot","add":9}']) p.raw(text);
  assert.equal((await p.gone()).code, 1008);
}));

test('a player can not act for another seat, in another room, or after the match', () => beside(async (a) => {
  const { a: x, b: y } = await (await twoIn(S)).begun();
  const eve = await S.player({ name: 'Eve' });
  eve.send('join', { code: x.room.id });
  await eve.until(() => eve.picture);
  assert.equal(eve.seat, -1);
  for (let i = 0; i < 20; i++) eve.input(live, { dir: 1, b: i % 2 });
  eve.send('ready', { on: true }); eve.send('resign'); eve.send('set', { seats: 3 }); eve.send('kick', { who: x.room.you });
  await sleep(300);
  assert.deepEqual([x.state(live).x, x.state(live).points, x.room.seats.length], [[0, 0], [0, 0], 2]);
  // The token of another player with the own key, and the own token in another room.
  const thief = await S.player({ name: 'Eve' });
  thief.send('join', { code: x.room.id, seat: y.token });
  await thief.until(() => thief.room);
  assert.deepEqual([thief.seat, y.room.seats[1].here], [-1, true]);
  eve.send('join', { code: a.room.id, seat: x.token });
  await eve.until(() => eve.room?.id === a.room.id);
  assert.equal(eve.seat, -1);
  for (const p of [x, y, eve, thief]) p.kill();
}));

test('inputs: long ago, far ahead, too many, cut off, and numbers that are none', () => beside(async () => {
  const { a, b } = await (await twoIn(S, 'test-live', { options: { goal: 200 } })).begun();
  const now = () => Math.ceil(a.now());
  a.input(live, { dir: 1, b: 1 }, { tick: now() + EARLY + 60 });         // refused
  await sleep(700);
  assert.deepEqual([b.state(live).x[0], b.state(live).points[0]], [0, 0]);
  a.input(live, { dir: 0, b: 1 }, { tick: now() - 5000 });               // used now, not then
  await b.until(() => b.state(live).points[0] === 1);
  a.input(live, { dir: 0, b: 0 }, { tick: now() + 20 });
  a.input(live, { dir: 0, b: 1 }, { tick: now() + 5 });                  // for a step before one it already spoke about
  await sleep(300);
  assert.equal(b.state(live).points[0], 1);
  // A thousand presses at once: no more than two seconds' worth are heard.
  const before = b.state(live).points[0];
  const flood = await (await twoIn(S, 'test-live', { options: { goal: 200 } })).begun();
  for (let i = 0; i < 390; i++) flood.a.input(live, { b: i % 2 }, { tick: Math.ceil(flood.a.now()) + 2 });
  await sleep(500);
  assert.ok(flood.b.state(live).points[0] <= 61, `${flood.b.state(live).points[0]} presses`);
  for (let i = 0; i < 1000; i++) flood.a.input(live, { b: i % 2 });
  await flood.a.gone();
  assert.equal(b.state(live).points[0], before);
  for (const bytes of [[1], [1, 0], [1, 0, 0, 0], [1, 0, 0, 0, 1], [1, 0, 0, 0, 127, 0]]) a.raw(Uint8Array.from(bytes));
  assert.equal((await a.gone()).code, 1008);
  const c = await S.player();
  for (let i = 0; i < 5; i++) c.raw(randomBytes(40).fill(0x99, 0, 1));
  assert.equal((await c.gone()).code, 1008);
  for (const p of [b, flood.b]) p.kill();
}));

test('how far a hit looks back is what the server measured, not what the page says', async () => {
  const { a, b } = await (await twoIn(S, 'test-live', { options: { goal: 200 } })).begun();
  // The way inside this machine is short. Two pictures lie 2, 4 or 8 steps apart, as busy as it is.
  const most = mostSeen(30, 8);
  const press = async (p, seat, seen) => { const from = b.state(live).points[seat]; p.input(live, { b: 0 }); p.input(live, { b: 1 }, { tick: Math.ceil(p.now()) + 9, seen }); await b.until(() => b.state(live).points[seat] === from + 1); return b.state(live).seen[seat]; };
  const seen = await press(a, 0, 255);
  assert.ok(seen <= most && seen < REWIND, `255 became ${seen}`);
  assert.equal(await press(a, 0, 3), 3);
  // Pongs held back for 200 ms look like a long way: the ceiling, and no more.
  const socket = b.ws, answer = socket.pong.bind(socket);
  socket._autoPong = false;
  socket.on('ping', (data) => setTimeout(() => { if (socket.readyState === 1) answer(data); }, 200));
  await sleep(6500);
  assert.equal(await press(b, 1, 255), REWIND);
  // The others see it, and the lobby too: a multiple of ten, not more often than it is worth.
  await a.until(() => a.room.seats[1].ms >= 200);
  assert.ok(a.room.seats[1].ms % 10 === 0 && a.room.seats[1].ms < 700 && a.room.seats[0].ms < 200, JSON.stringify(a.room.seats.map((x) => x.ms)));
  a.send('lobby', { on: true });
  await a.until(() => a.lobby);
  assert.equal(a.lobby.find((r) => r.id === a.room.id).seats[1].ms, a.room.seats[1].ms);
  a.send('lobby', { on: false });
  // Pongs nobody asked for, with a clock of their own, change nothing.
  for (let i = 0; i < 12; i++) a.ws.pong(Buffer.from([0, 0, 0, 0]));
  a.ws.pong(Buffer.alloc(100)); a.ws.pong();
  await sleep(200);
  assert.ok(await press(a, 0, 255) <= most);
  a.kill(); b.kill();
});

test('a player who never answers a ping is gone after a while, however much they send', async () => {
  const { a, b } = await (await twoIn(S)).begun();
  a.ws._autoPong = false;
  const busy = setInterval(() => { if (a.ws.readyState === 1) a.input(live, { dir: Math.random() < 0.5 ? 1 : -1 }); }, 200);
  await a.gone(25_000);
  clearInterval(busy);
  await b.until(() => b.room.seats[0].here === false);
  b.kill();
});

test('messages that are too large or come in crumbs', () => beside(async () => {
  const big = await S.player();
  big.raw(JSON.stringify({ t: 'me', name: 'x'.repeat(1100) }));
  assert.equal((await big.gone()).code, 1009);
  // Split into frames it is still one message, and has the same limit.
  const p = await S.player();
  const text = JSON.stringify({ t: 'lobby', on: true });
  p.ws.send(text.slice(0, 6), { fin: false }); p.ws.send(text.slice(6), { fin: true });
  await p.until(() => p.lobby);
  for (let i = 0; i < 12; i++) p.ws.send('x'.repeat(100), { fin: false });
  assert.ok([1008, 1009].includes((await p.gone()).code));
  const crumbs = await S.player();
  for (let i = 0; i < 40; i++) crumbs.ws.send('', { fin: false });
  assert.ok([1006, 1008].includes((await crumbs.gone()).code));
  // Byte by byte over the socket itself: slow, but allowed until it is a flood of frames.
  const flood = await S.player();
  for (let i = 0; i < 3000; i++) flood.ws.ping('');
  await flood.gone();
}));

test('someone who never reads loses pictures, then the line; the server keeps nothing for them', () => beside(async (a) => {
  const slow = await S.player({ name: 'Slow' });
  slow.send('join', { code: a.room.id, watch: true });
  await slow.until(() => slow.picture);
  slow.ws._socket.pause();
  // The system's own buffers take a while to fill. With words it goes faster.
  const talk = setInterval(() => a.send('me', { name: 'Ada', look: { top: Math.floor(Math.random() * 900) } }), 140);
  const { data } = await (await fetch(`${S.root}/api/stats`)).json();
  await sleep(4000);
  clearInterval(talk);
  const later = (await (await fetch(`${S.root}/api/stats`)).json()).data;
  assert.ok(later.rooms.memory - data.rooms.memory < 60 * 1024 ** 2);
  slow.ws._socket.resume();
  const from = slow.tick;
  await slow.until(() => slow.closed || slow.tick > from + 200);
  slow.kill();
}));

test('a thousand connections: twelve for an address, a ceiling for all, and the match goes on', () => beside(async () => {
  const ip = '203.0.113.77', near = [];
  for (let i = 0; i < 13; i++) near.push(await S.player({ ip }).catch((err) => err));
  assert.deepEqual([near[11].welcome.t, near[12].last('no').code, (await near[12].gone()).code], ['welcome', 'MANY', 1008]);
  let open = 0; const status = {};
  const all = [];
  for (let i = 0; i < 1000; i++) {
    all.push(S.player({ hello: false }).then((p) => { open++; return p; }, (err) => { const what = err.status || err.code; status[what] = (status[what] || 0) + 1; }));
    if (i % 5 === 0) await sleep(20);
  }
  const lines = (await Promise.all(all)).filter(Boolean);
  assert.ok(open <= 600 && open > 200 && status[503] >= 400, `${open} open, ${JSON.stringify(status)}`);
  const from = performance.now();
  assert.ok((await fetch(`${S.root}/api/health`)).ok);
  assert.ok(performance.now() - from < 1500);
  await sleep(7000);
  assert.ok(lines.every((p) => p.closed), 'nobody of them said hello');
  for (const p of near) p.kill?.();
}));

test('rooms are opened and left again quickly; nothing stays behind', async () => {
  const key = newKey();
  for (let round = 0; round < 5; round++) {
    const p = await S.player({ name: 'Eve', key });
    for (let i = 0; i < 4; i++) { p.send('open', { game: 'test-live', isOpen: true }); p.send('bot', { add: 1 }); p.send('ready', { on: true }); }
    await sleep(250);
    if (round % 2) p.kill(); else { p.send('leave'); await p.until(() => !p.room); p.kill(); }
  }
  const look = await S.player();
  look.send('lobby', { on: true });
  await look.until(() => look.lobby);
  assert.ok(look.lobby.filter((r) => r.seats[0]?.name === 'Eve').length <= 2);
  look.kill();
});

test('one byte after the other over a raw socket is still understood', async () => {
  const p = await S.player();
  const w = new Writer(16).u8(BIN.PING).u32(5).bytes();
  p.margin = null;
  for (const b of [0x82, 0x80 | w.length, 0, 0, 0, 0, ...w]) { p.ws._socket.write(Buffer.from([b])); await sleep(3); }
  await p.until(() => p.margin === 127);
  p.kill();
});
