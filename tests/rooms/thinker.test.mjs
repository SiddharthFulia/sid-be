// The work of the computer players of the table games: that it stands behind everything
// else, that it is measured, and that there is a limit to it.
import '../ownFolder.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { Worker } from 'node:worker_threads';
import { lateStats } from '../../services/rooms/loop.js';
import { noComputer, think, thinking } from '../../services/rooms/thinker.js';
import { startServer } from './server.mjs';

const url = new URL('./games/test-think.js', import.meta.url).href;
const ask = (work) => think({ url, state: { work }, seat: 0, level: 1 });

test('the thread steps back once it has read the first rules, where that is possible, and leaves the process alone elsewhere', async () => {
  const said = (platform) => new Promise((done, fail) => {
    const code = `
      import os from 'node:os'; import { parentPort } from 'node:worker_threads';
      os.setPriority = (...a) => { parentPort.postMessage(a); };
      Object.defineProperty(process, 'platform', { value: '${platform}' });
      await import('${new URL('../../services/rooms/thinkThread.js', import.meta.url).href}');
      parentPort.postMessage('ready');`;
    const w = new Worker(new URL(`data:text/javascript,${encodeURIComponent(code)}`)), all = [];
    w.once('error', fail);
    w.on('message', (m) => {
      all.push(m.id || m);
      if (m === 'ready' || m.id === 1) w.postMessage({ id: m.id ? 2 : 1, url, state: { work: 1 }, seat: 0, level: 1, ms: 10 });
      if (m.id === 2) { done(all); w.terminate(); }
    });
  });
  assert.deepEqual(await said('linux'), ['ready', [19], 1, 2]);
  assert.deepEqual(await said('win32'), ['ready', 1, 2]);
  assert.deepEqual(await said('darwin'), ['ready', 1, 2]);
});

test('the thinking is measured beside the load of the loop', async () => {
  const before = thinking();
  await ask(400);
  const took = (thinking() - before) * 10_000;
  assert.ok(took > 100 && took < 1500, `${took} ms`);          // work on the processor: on a busy PC that is less than the time that went by
  assert.equal(lateStats().thinking, Math.round(thinking() * 1000) / 1000);
});

test('one after the other, each in its time; when many wait, each thinks shorter', async () => {
  assert.deepEqual(await ask(1), { ms: 320 });
  const order = [], times = (await Promise.all(Array.from({ length: 12 }, (_, i) => ask(1).then((m) => { order.push(i); return m; })))).map((m) => m.ms);
  assert.deepEqual(order, Array.from({ length: 12 }, (_, i) => i));
  assert.equal(times[0], 320);                                 // nobody waited yet when it began
  assert.ok(times.slice(1).every((ms, i, all) => ms >= 60 && (i === 0 || ms >= all[i - 1])), `${times}`);
  assert.equal(times[1], 87);
  assert.deepEqual(times.slice(-3), [320, 320, 320]);
  assert.ok(times.reduce((a, b) => a + b) < 12 * 320 * 0.7, `${times}`);
});

test('the state is the one of the moment when somebody asked', async () => {
  const state = { work: 5 }, first = ask(60), second = think({ url, state, seat: 0, level: 1 });
  state.work = 20_000;                                         // the thread would lose its life
  await Promise.all([first, second]);
});

test('no further table with a computer when there are enough, or when they have worked a lot; tables of people always', async () => {
  const table = (address, bot, kind = 'turns') => ({ info: { kind }, opener: { address }, members: [{ bot: 0 }, { bot }] });
  const many = (n, address = null) => new Map(Array.from({ length: n }, (_, i) => [i, table(address, 2)]));
  const fresh = table('a', 0);
  assert.equal(noComputer(many(11), fresh, null), null);
  assert.equal(noComputer(many(12), fresh, null)[0], 'FULL');
  assert.equal(noComputer(many(12), table('a', 1), null), null, 'one that has a computer may have another');
  assert.equal(noComputer(many(12), table('a', 0, 'live'), null), null);
  assert.equal(noComputer(many(1, 'a'), fresh, 'a'), null);
  assert.equal(noComputer(many(2, 'a'), fresh, 'a')[0], 'MANY');
  assert.equal(noComputer(many(2, 'a'), fresh, 'b'), null);
  assert.equal(noComputer(many(2, 'a'), fresh, null), null, 'no address, no limit for it');
  const left = many(12, 'a');
  for (const room of left.values()) room.aloneSince = 7;
  assert.equal(noComputer(left, fresh, 'a'), null, 'nobody plays at a table that all have left');
  for (let i = 0; i < 40 && thinking() <= 0.3; i++) await ask(400);
  assert.equal(noComputer(new Map(), fresh, null)[0], 'FULL');
});

test('a thought that never ends costs only itself: those behind it get a new thread', async () => {
  const stuck = ask(60_000), behind = [ask(1), ask(1)];
  await assert.rejects(stuck, /too long/);
  assert.equal((await Promise.all(behind)).length, 2);
});

test('over the line: two tables with a computer from one address, a third only among people, and the figures say what it costs', async () => {
  const S = await startServer();
  try {
    const ip = '203.0.113.7', seen = [];
    for (let i = 0; i < 3; i++) {
      const p = await S.player({ ip, name: `Ada ${i}` });
      p.send('open', { game: 'test-table', isOpen: true });
      await p.until(() => p.room);
      p.send('bot', { add: 1 });
      await p.until(() => p.room.seats[1] || p.last('no'));
      seen.push(p);
    }
    assert.deepEqual(seen.map((p) => Boolean(p.room.seats[1])), [true, true, false]);
    assert.equal(seen[2].last('no').code, 'MANY');
    seen[0].close();                                           // the page is shut, without a word
    await S.until('the third table gets its computer', async () => {
      seen[2].send('bot', { add: 1 });
      await new Promise((ok) => setTimeout(ok, 200));
      return seen[2].room.seats[1];
    });
    seen[2].send('bot', { drop: 1 });
    await seen[2].until(() => !seen[2].room.seats[1]);
    const friend = await S.player({ ip, name: 'Ben' });
    friend.send('join', { code: seen[2].room.id });
    await friend.until(() => friend.room);
    const rooms = await S.until('the figures', async () => (await (await fetch(`${S.root}/api/stats`)).json()).data.rooms);
    assert.equal(typeof rooms.thinking, 'number');
  } finally { await S.stop(); }
});
