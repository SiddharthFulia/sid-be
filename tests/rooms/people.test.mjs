// Who is in a room and on which seat: closed rooms, coming back, the host, watchers,
// computer players, the lobby, and one room that breaks beside others.
import '../ownFolder.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import live from './games/test-live.js';
import secret from './games/test-secret.js';
import { newKey } from './client.mjs';
import { sleep, startServer, twoIn } from './server.mjs';
import { cleanLook } from '../../services/rooms/shared/look.js';

const S = await startServer();
after(() => S.stop());
const open = async (p, room = {}) => { p.send('open', { game: 'test-live', isOpen: true, watch: true, seats: 2, ...room }); await p.until(() => p.room); return p.room; };
const codeOf = async (p, t, fields) => { const no = p.next('no'); p.send(t, fields); return (await no).code; };

test('a closed room needs its key and a yes; a no stays a no', async () => {
  const a = await S.player({ name: 'Ada' }), b = await S.player({ name: 'Ben' }), c = await S.player({ name: 'Cleo' });
  const room = await open(a, { isOpen: false, seats: 3 });
  c.send('lobby', { on: true });
  await c.until(() => c.lobby);
  assert.ok(!c.lobby.some((r) => r.id === room.id), 'the lobby does not show it');
  assert.equal(await codeOf(b, 'join', { code: room.id }), 'GONE');
  b.send('join', { code: room.key });
  await b.until(() => b.last('wait'));
  assert.deepEqual(b.last('wait'), { t: 'wait', game: 'test-live', host: 'Ada' });
  await a.until(() => a.room.asks.length);
  assert.equal(b.room, null);
  // The host decides about the one they see: no other name in the meantime.
  assert.equal(await codeOf(b, 'me', { name: 'Ada', look: { top: 3 } }), 'BUSY');
  assert.deepEqual(a.room.asks, [{ pid: 2, name: 'Ben', look: cleanLook({}), watch: false }]);
  a.send('answer', { who: a.room.asks[0].pid, yes: true });
  await b.until(() => b.room);
  assert.equal(b.room.key, room.key);
  assert.equal(b.room.seats[1].name, 'Ben');
  assert.deepEqual(b.room.asks, []);

  c.send('join', { code: room.key });
  await a.until(() => a.room.asks[0]?.name === 'Cleo');
  assert.deepEqual(b.room.asks, [], 'only the host hears who asks');
  assert.equal(await codeOf(b, 'answer', { who: a.room.asks[0].pid, yes: true }), 'HOST');
  a.send('answer', { who: a.room.asks[0].pid, yes: false });
  await c.until(() => c.last('left'));
  assert.equal(c.last('left').why, 'refused');
  assert.equal(await codeOf(c, 'join', { code: room.key }), 'ASKED');
  // One who gives up asking is off the list.
  const d = await S.player({ name: 'Dora' });
  d.send('join', { code: room.key, watch: true });
  await a.until(() => a.room.asks.length);
  assert.equal(a.room.asks[0].watch, true, 'only to watch');
  d.kill();
  await a.until(() => !a.room.asks.length);
  // Opening the room lets in who waits.
  const e = await S.player({ name: 'Eli' });
  e.send('join', { code: room.key });
  await a.until(() => a.room.asks.length);
  a.send('set', { isOpen: true });
  await e.until(() => e.room);
  await c.until(() => c.lobby.some((r) => r.id === room.id));
  const card = c.lobby.find((r) => r.id === room.id);
  assert.deepEqual(Object.keys(card).sort(), ['game', 'id', 'options', 'seats', 'since', 'status', 'watch']);
  assert.ok(!JSON.stringify(c.heard.filter((m) => m.t.startsWith('lobby'))).includes(room.key));
  for (const p of [a, b, c, e]) p.kill();
});

test('a line that breaks: the seat stays, stands still, and the token brings it back', async () => {
  const { a, b } = await (await twoIn(S)).begun();
  a.input(live, { dir: 1 });
  await b.until(() => b.state(live).x[0] > 1);
  const { token, key } = a, { id, you } = a.room;
  a.kill();
  await b.until(() => b.room.seats[0].here === false);
  await sleep(100);
  const x = b.state(live).x[0];
  await sleep(300);
  assert.equal(b.state(live).x[0], x, 'nobody steers it');
  // The token alone is not enough, it belongs to that browser.
  const thief = await S.player({ name: 'Thief' });
  thief.send('join', { code: id, seat: token });
  await thief.until(() => thief.room);
  assert.equal(thief.seat, -1);
  const back = await S.player({ name: 'Ada', key });
  back.send('join', { code: id, seat: token });
  await back.until(() => back.picture);
  assert.deepEqual([back.room.you, back.seat, back.room.status, back.token], [you, 0, 'playing', token]);
  back.input(live, { dir: -1 });
  await b.until(() => b.state(live).x[0] < x - 0.5);
  // The same seat in another tab: the first tab hears it.
  const tab = await S.player({ name: 'Ada', key });
  tab.send('join', { code: id, seat: token });
  await back.until(() => back.last('left')?.why === 'elsewhere');
  await tab.until(() => tab.picture);
  for (const p of [b, thief, back, tab]) p.kill();
});

test('after 30 seconds the seat is given up, and the one who is left has won', async () => {
  const { a, b } = await (await twoIn(S)).begun();
  a.kill();
  b.send('me', { name: 'Cleo' });          // the match goes on under the name it began with, its last sentence too
  const end = await b.until(() => b.result, 40_000);
  assert.deepEqual(end, { places: [{ seat: 0, place: 2, score: 0, name: 'Ada', bot: 0 }, { seat: 1, place: 1, score: 0, name: 'Ben', bot: 0 }], note: 'Ben is the last one here.' });
  await b.until(() => b.room.host === b.room.you, 2000, 'and is the host now');
  b.kill();
});

test('a match that has hardly begun is called off when somebody goes; so is a countdown', async () => {
  const { a, b, begun } = await twoIn(S);
  await a.until(() => a.room.status === 'countdown');
  b.send('sit', { to: -1 });
  await a.until(() => a.room.status === 'gather');
  assert.deepEqual([a.room.seats[1], a.room.watchers.map((w) => w.name), a.room.seats[0].ready], [null, ['Ben'], false]);
  b.send('sit', { to: 1 });
  await a.until(() => a.room.seats[1]);
  a.send('ready', { on: true }); b.send('ready', { on: true });
  await begun();
  b.send('leave');
  await b.until(() => b.last('left')?.why === 'you');
  await a.until(() => a.room.status === 'gather');
  assert.equal(a.result, null);
  a.kill(); b.kill();
});

test('the host: options, seats, computer players, handing over, sending away', async () => {
  const a = await S.player({ name: 'Ada' }), b = await S.player({ name: 'Ben' });
  const { id } = await open(a, { options: { goal: 200 } });
  b.send('join', { code: id });
  await a.until(() => a.room.seats[1]);
  for (const [t, m] of [['set', { seats: 3 }], ['bot', { add: 1 }], ['kick', { who: a.room.you }], ['hand', { who: a.room.you }]]) assert.equal(await codeOf(b, t, m), 'HOST');
  b.send('ready', { on: true });
  await a.until(() => a.room.seats[1].ready);
  a.send('set', { seats: 4, options: { goal: 3, seconds: 1, more: 'x' } });
  await b.until(() => b.room.seats.length === 4);
  assert.deepEqual(b.room.options, { goal: 3, seconds: 1, trouble: 'no' });
  assert.equal(b.room.seats[1].ready, false, 'ready was meant for other rules');
  a.send('bot', { add: 2 }); a.send('bot', { add: 3 });
  await a.until(() => a.room.seats.length === 4 && a.room.seats.every(Boolean));
  assert.deepEqual(a.room.seats.map((s) => [s.name, s.bot, s.ready]), [['Ada', 0, false], ['Ben', 0, false], ['Computer', 2, true], ['Computer 2', 3, true]]);
  for (const { look } of a.room.seats) assert.deepEqual(look, cleanLook(look));
  assert.equal(await codeOf(a, 'set', { seats: 3 }), 'SEATS');
  assert.equal(await codeOf(a, 'set', { seats: 99 }), 'SEATS');
  a.send('bot', { drop: 2 });
  await a.until(() => !a.room.seats[2]);
  a.send('hand', { who: a.room.seats[1].pid });
  await b.until(() => b.room.host === b.room.you);
  b.send('kick', { who: b.room.seats[0].pid });
  await a.until(() => a.last('left')?.why === 'kicked');
  assert.equal(await codeOf(a, 'join', { code: id }), 'ASKED');
  // Ben and the computer: they move together, and it plays.
  b.send('ready', { on: true });
  await b.until(() => b.room.status === 'countdown');
  assert.deepEqual([b.room.seats.map((s) => s?.name), b.begin?.seats ?? 2], [['Ben', 'Computer 2', undefined, undefined], 2]);
  await b.until(() => b.result);
  assert.ok(b.state(live).points[1] > 0 || b.state(live).x[1] !== 0, 'the computer did something');
  a.kill(); b.kill();
});

test('whoever is refused a name reads why when they want a table', async () => {
  const say = async (p, t, d) => { p.send(t, d); const no = await p.next('no'); return [no.code, no.say]; };
  const none = await S.player({ name: '' }), wrong = await S.player({ name: 'admin' }), wish = { game: 'test-live', seats: 2, isOpen: true, watch: true };
  assert.deepEqual(await say(none, 'open', wish), ['NAME', 'Choose a name first.']);
  assert.deepEqual(await say(wrong, 'open', wish), ['NAME', 'This name is not free. Please take another one.']);
  assert.deepEqual(await say(wrong, 'me', { name: 'x', look: {} }), ['NAME', 'A name has 2 to 14 letters.']);
  assert.deepEqual(await say(wrong, 'open', wish), ['NAME', 'A name has 2 to 14 letters.'], 'the last one counts');
  wrong.send('me', { name: 'Otter', look: {} }); wrong.send('open', wish);
  await wrong.until(() => wrong.room);
  none.kill(); wrong.kill();
});

test('watchers see the match, and take a seat only between matches', async () => {
  const { a, b } = await (await twoIn(S, 'test-live', { options: { seconds: 2 } })).begun();
  const c = await S.player({ name: '' });
  assert.equal(c.welcome.name, '');
  assert.equal(await codeOf(c, 'join', { code: a.room.id }), 'NAME');
  c.send('join', { code: a.room.id, watch: true });
  await c.until(() => c.picture);
  assert.deepEqual([c.seat, a.room.watchers.length], [-1, 1]);
  const d = await S.player({ name: 'Dora' });
  d.send('join', { code: a.room.id });       // all seats are taken: she watches
  await d.until(() => d.picture);
  d.input(live, { dir: 1, b: 1 });           // which does nothing
  assert.equal(await codeOf(d, 'sit', { to: 1 }), 'BUSY');
  assert.equal(await codeOf(c, 'sit', { to: 1 }), 'NAME');
  await a.until(() => a.result);
  assert.deepEqual(a.state(live).points, [0, 0]);
  b.send('sit', { to: -1 });
  await d.until(() => !d.room.seats[1]);
  d.send('sit', { to: 1 });
  await a.until(() => a.room.seats[1]?.name === 'Dora');
  a.send('set', { watch: false });
  await a.until(() => a.room.watch === false);
  const e = await S.player({ name: 'Eli' });
  assert.equal(await codeOf(e, 'join', { code: a.room.id }), 'SEATS');
  a.send('ready', { on: true }); d.send('ready', { on: true });
  await a.until(() => a.room.round === 2);
  assert.equal(await codeOf(e, 'join', { code: a.room.id }), 'BUSY');
  for (const p of [a, b, c, d, e]) p.kill();
});

test('a game that lets people in late, and one that sends away who does nothing', async () => {
  const { a, b } = await (await twoIn(S, 'test-late', { seats: 4 })).begun();
  assert.equal(a.begin.seats, 4);
  assert.deepEqual(a.state(live).here, [true, true, false, false]);
  const c = await S.player({ name: 'Cleo' });
  c.send('join', { code: a.room.id });
  await c.until(() => c.picture);
  assert.equal(c.seat, 2);
  // Ada and Cleo move, Ben repeats the same input: three seconds later he is out.
  const moving = setInterval(() => { const dir = Math.floor(performance.now() / 300) % 2 ? 1 : -1; a.input(live, { dir }); c.input(live, { dir }); b.input(live, { dir: 1 }); }, 250);
  await b.until(() => b.last('left')?.why === 'idle', 8000);
  await a.until(() => !a.state(live).here[1]);
  assert.deepEqual([a.room.status, a.state(live).here], ['playing', [true, false, true, false]]);
  clearInterval(moving);
  for (const p of [a, b, c]) p.kill();
});

test('who is out may look on to the end, whoever still plays has to do something', async () => {
  const { a, b } = await (await twoIn(S, 'test-late', { seats: 4, options: { trouble: 'out' } })).begun();
  const moving = setInterval(() => a.input(live, { dir: Math.floor(performance.now() / 300) % 2 ? 1 : -1 }), 250);
  await sleep(4500);                                                           // half as long again as the game allows
  assert.deepEqual([a.state(live).here, b.last('left')], [[true, true, false, false], undefined]);
  clearInterval(moving);
  await a.until(() => a.last('left')?.why === 'idle', 8000);
  for (const p of [a, b]) p.kill();
});

test('one room breaks, the others play on', async () => {
  const good = await (await twoIn(S)).begun();
  for (const trouble of ['step', 'write', 'bot']) {
    const a = await S.player({ name: 'Ada' });
    await open(a, { options: { trouble } });
    a.send('bot', { add: 1 });
    a.send('ready', { on: true });
    await a.until(() => a.last('left'), 15_000, trouble);
    assert.deepEqual(a.last('left'), { t: 'left', why: 'closed', say: 'Something went wrong in this room.' });
    a.kill();
  }
  const from = good.a.tick;
  await sleep(500);
  assert.ok(good.a.tick - from >= 32);
  good.a.kill(); good.b.kill();
});

test('with a hidden state every seat gets its own picture', async () => {
  const { a, b } = await (await twoIn(S, 'test-secret')).begun();
  const c = await S.player({ name: 'Cleo' });
  c.send('join', { code: a.room.id, watch: true });
  await c.until(() => c.picture);
  await a.until(() => a.pictures > 5);
  assert.deepEqual([a, b, c].map((p) => p.state(secret).mine), [100, 101, 0]);
  a.input(secret, { b: 1 });
  await a.until(() => a.state(secret).points === 1);
  await sleep(100);
  assert.deepEqual([b, c].map((p) => p.state(secret).points), [0, 0]);
  for (const p of [a, b, c]) p.kill();
});

test('the lobby: all at first, then changes, once a second at most', async () => {
  const look = await S.player({ name: '' }), a = await S.player({ name: 'Ada' });
  look.send('lobby', { on: true });
  await look.until(() => look.lobby);
  const { id } = await open(a, { seats: 5 });
  await look.until(() => look.lobby.some((r) => r.id === id));
  const [first, ...free] = look.lobby.find((r) => r.id === id).seats;
  assert.ok(first.ms === null || first.ms % 10 === 0);
  assert.deepEqual([first, ...free], [{ name: 'Ada', look: cleanLook({}), bot: 0, ms: first.ms }, null, null, null, null]);
  const news = () => look.heard.filter((m) => m.t === 'lobby+').length, before = news();
  for (let i = 0; i < 6; i++) { a.send('ready', { on: i % 2 === 0 }); await sleep(300); }
  assert.ok(news() - before <= 3, `${news() - before} messages in 1.8 s`);
  a.send('leave');
  await look.until(() => !look.lobby.some((r) => r.id === id));
  look.kill(); a.kill();
});

test('the lobby asked for again and again: the whole list every three seconds at most, but it always comes', async () => {
  const look = await S.player({ name: '' }), lists = () => look.heard.filter((m) => m.t === 'lobby').length;
  look.send('lobby', { on: true });
  await look.until(() => look.lobby);
  for (let i = 0; i < 6; i++) { look.send('lobby', { on: true }); await sleep(150); }
  assert.equal(lists(), 1, 'they look at it already');
  const from = performance.now();
  for (let i = 0; i < 8; i++) { look.send('lobby', { on: i % 2 === 1 }); await sleep(150); }
  assert.ok(lists() <= 2, `${lists()} lists`);
  // The page has thrown its list away, so it needs one, with all that is new.
  const a = await S.player({ name: 'Ada' }), { id } = await open(a);
  await look.until(() => lists() === 2 && look.lobby.some((r) => r.id === id));
  assert.ok(performance.now() - from < 8000);
  look.send('lobby', { on: false });
  await sleep(4500);
  assert.equal(lists(), 2);
  look.kill(); a.kill();
});

test('a ceiling for live rooms and the people in them; board games still open, and a free place is there at once', async () => {
  const F = await startServer({ env: { ROOMS_LIVE: '2', ROOMS_LIVE_PEOPLE: '4' } });
  try {
    const open = async (game) => { const p = await F.player(); p.send('open', { game, isOpen: true, seats: 2 }); await p.until(() => p.room || p.last('no')); return p; };
    const a = await open('test-live'), b = await open('test-live'), c = await open('test-live');
    assert.deepEqual([a.welcome.full, !!a.room, !!b.room, c.room, c.last('no').code], [false, true, true, null, 'FULL']);
    assert.match(c.last('no').say, /try again in a moment/);
    assert.equal((await F.player()).welcome.full, true);
    c.send('open', { game: 'test-table', isOpen: true });
    await c.until(() => c.room);
    // Seats can always be taken, watching ends at the ceiling of people.
    const d = await F.player(), e = await F.player(), w = await F.player();
    d.send('join', { code: a.room.id }); e.send('join', { code: b.room.id });
    await Promise.all([d, e].map((p) => p.until(() => p.seat === 1)));
    w.send('join', { code: a.room.id, watch: true });
    assert.equal((await w.next('no')).code, 'FULL');
    d.send('leave'); a.send('leave');
    await a.until(() => a.last('left'));
    w.send('open', { game: 'test-live', isOpen: true });
    await w.until(() => w.room);
    const rooms = await F.until('the figures', async () => (await (await fetch(`${F.root}/api/stats`)).json()).data.rooms);
    assert.ok(rooms.live <= 2 && rooms.inLive <= 4 && !JSON.stringify(rooms).includes(w.room.id));
    for (const p of [a, b, c, d, e, w]) p.kill();
  } finally { await F.stop(); }
});

test('limits: two rooms for a browser, six for an address and two of them live, three reactions in five seconds', async () => {
  const key = newKey(), tabs = [];
  for (let i = 0; i < 3; i++) tabs.push(await S.player({ name: 'Ada', key }));
  await open(tabs[0]); await open(tabs[1]);
  assert.equal(await codeOf(tabs[2], 'open', { game: 'test-live' }), 'MANY');
  const ip = '203.0.113.9', more = [];
  for (let i = 0; i < 7; i++) more.push(await S.player({ name: 'Ben', ip }));
  for (const p of more.slice(0, 2)) await open(p);
  assert.equal(await codeOf(more[2], 'open', { game: 'test-live' }), 'MANY');
  for (const p of more.slice(2, 6)) await open(p, { game: 'test-table' });
  assert.equal(await codeOf(more[6], 'open', { game: 'test-table' }), 'MANY');
  more[6].send('join', { code: tabs[0].room.id });
  await more[6].until(() => more[6].room);
  for (let i = 0; i < 3; i++) tabs[0].send('say', { n: i });
  await more[6].until(() => more[6].heard.filter((m) => m.t === 'said').length === 3);
  assert.deepEqual(more[6].last('said'), { t: 'said', who: tabs[0].room.you, n: 2 });
  assert.equal(await codeOf(tabs[0], 'say', { n: 3 }), 'RATE');
  for (const p of [...tabs, ...more]) p.kill();
});
