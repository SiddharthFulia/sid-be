// The way of a room: open, join, ready, countdown, pictures, the end, once more.
import '../ownFolder.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import live from './games/test-live.js';
import { startServer, twoIn } from './server.mjs';

const S = await startServer();
after(() => S.stop());

test('the figures tell a room where somebody waits from a match that runs', async () => {
  const says = (what, live, playing) => S.until(what, async () => { const { rooms } = (await (await fetch(`${S.root}/api/stats`)).json()).data; return rooms?.live === live && rooms.playing === playing; });
  const a = await S.player({ name: 'Ada' }), b = await S.player({ name: 'Ben' });
  a.send('open', { game: 'test-live', isOpen: true, seats: 2, options: { goal: 200 } }); await a.until(() => a.room);
  await says('one waits, nothing runs', 1, 0);
  b.send('join', { code: a.room.id }); await a.until(() => a.room.seats[1]);
  await says('two in the room, still nothing', 1, 0);
  a.send('ready', { on: true }); b.send('ready', { on: true });
  await says('they play', 1, 1);
  a.send('leave'); b.send('leave'); await says('both have left', 0, 0);
  await a.close(); await b.close();
});

test('open, join, ready, countdown, pictures, the end, and once more', async () => {
  const a = await S.player({ name: 'Ada' }), b = await S.player({ name: 'Ben' });
  assert.deepEqual([a.welcome.p, a.welcome.name, a.welcome.chars, a.welcome.full], [1, 'Ada', [], false]);
  a.send('open', { game: 'test-live', isOpen: true, watch: true, seats: 2, options: { goal: 3 } });
  await a.until(() => a.room);
  assert.match(a.room.id, /^[a-z0-9]{6}$/);
  assert.match(a.room.key, /^[A-Za-z0-9_-]{22}$/);
  assert.equal(a.room.host, a.room.you);
  b.send('join', { code: a.room.id });
  await a.until(() => a.room.seats[1]);
  assert.deepEqual(a.room.seats.map((s) => s.name), ['Ada', 'Ben']);
  a.send('ready', { on: true });
  await b.until(() => b.room?.seats[0].ready);
  b.send('ready', { on: true });

  for (let round = 1; round <= 2; round++) {
    await Promise.all([a, b].map((p) => p.until(() => p.room.round === round && p.begin?.at === p.room.at && p.picture)));
    assert.equal(a.room.status, 'countdown');
    assert.equal(a.begin.at, a.room.at);
    assert.equal(a.tick, a.begin.at, 'the first picture shows the step 0');
    assert.ok(a.begin.at - a.now() > 300 && a.begin.at - a.now() <= 385);
    await a.until(() => a.playing);
    a.input(live, { dir: 1, b: 1 });
    await a.until(() => b.state(live).x[0] > 0.5);
    assert.equal(b.state(live).points[0], 1);
    for (let i = 0; i < 2; i++) { a.input(live, { b: 0 }); a.input(live, { b: 1 }, { tick: Math.ceil(a.now()) + 9 }); await a.until(() => a.result || a.state(live).points[0] === i + 2); }
    await Promise.all([a, b].map((p) => p.until(() => p.result && p.room.status === 'result')));
    assert.deepEqual(a.result, { places: [{ seat: 0, place: 1, score: 3, name: 'Ada', bot: 0 }, { seat: 1, place: 2, score: 0, name: 'Ben', bot: 0 }], note: 'Counted.' });
    assert.equal(b.state(live).points[0], 3, 'the last picture came before the end');
    assert.equal(a.room.seats[0].wins, round);
    a.result = b.result = null;
    a.send('ready', { on: true });
    b.send('ready', { on: true });
  }
  await a.close(); await b.close();
});

test('both pages always have the same picture, and at least eight a second', async () => {
  const { a, b } = await (await twoIn(S)).begun();
  const from = a.pictures;
  await new Promise((r) => { setTimeout(r, 1500); });
  assert.ok(a.pictures - from >= 10, `${a.pictures - from}`);
  for (let i = 0; i < 40; i++) { a.input(live, { dir: i % 3 - 1 }); b.input(live, { dir: (i * 7) % 3 - 1 }); await new Promise((r) => { setTimeout(r, 25); }); }
  await a.until(() => a.tick === b.tick);
  assert.deepEqual(a.state(live), b.state(live));
  assert.equal(a.fulls, 1);
  await a.close(); await b.close();
});
