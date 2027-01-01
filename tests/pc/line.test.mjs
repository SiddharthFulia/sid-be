// The line to the PC, with a clock the test turns itself: an order is carried out once at most, never late,
// and only one window on the PC gets any.
import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createLine } from '../../services/pc/line.js';

const A = 'a'.repeat(32), B = 'b'.repeat(32), S = '5'.repeat(32);
const START = Date.UTC(2027, 0, 1);
let wallMoves = 0;
beforeEach(() => { wallMoves = 0; mock.timers.enable({ apis: ['setTimeout', 'Date'], now: START }); });
afterEach(() => mock.timers.reset());
const made = (more = {}) => createLine({ mono: () => Date.now() - START, wall: () => Date.now() + wallMoves, ...more });
const stop = { do: 'stop', program: 'learning', mode: 'normal', to: 'script' };
const now = async (promise) => Promise.race([promise, new Promise((r) => setImmediate(() => r('waits')))]);

test('an order goes out at once to the one that waits, and only once', async () => {
  const line = made();
  line.claim(A, 'script');
  const waits = line.ask(A, 'script', 0);
  assert.equal(await now(waits), 'waits');
  const n = line.give(stop);
  const [order] = await waits;
  assert.deepEqual(order, { n, do: 'stop', program: 'learning', mode: 'normal', until: START + 60_000 });
  const again = line.ask(A, 'script', n);
  assert.equal(await now(again), 'waits', 'whoever has it does not get it again');
  mock.timers.tick(25_000);
  assert.deepEqual(await again, [], 'a long request ends after 25 seconds');
});

test('a server that stood still for two minutes does not give out what is old, before its timers have run', async () => {
  let clock = 0;
  const line = made({ mono: () => clock });
  line.claim(A, 'script');
  line.give(stop);
  clock = 120_000;
  line.claim(A, 'script');
  assert.equal(await now(line.ask(A, 'script', 0)), 'waits');
});

test('after a cut connection the same program gets it again, nobody else, and never after a minute', async () => {
  const line = made();
  line.claim(A, 'script');
  const n = line.give(stop);
  assert.equal((await line.ask(A, 'script', 0))[0].n, n);
  mock.timers.tick(5000);
  const again = await line.ask(A, 'script', 0);                    // it never saw the answer, so it says the same number
  assert.deepEqual([again.length, again[0].until - Date.now()], [1, 55_000], 'the minute goes on, it does not begin again');
  assert.equal(line.claim(B, 'script'), true, 'a new window takes the line over');
  assert.equal(await now(line.ask(B, 'script', 0)), 'waits', 'but not what somebody else had');
  line.claim(A, 'script');
  mock.timers.tick(56_000);
  assert.equal(line.claim(A, 'script'), true);
  assert.equal(await now(line.ask(A, 'script', 0)), 'waits');
});

test('nobody takes it for a minute: void, and the PC that comes then gets nothing', async () => {
  const voided = [], line = made({ onVoid: (n, given) => voided.push([n, given]) });
  const n = line.give(stop);
  mock.timers.tick(59_999);
  assert.deepEqual(voided, []);
  mock.timers.tick(2);
  assert.deepEqual(voided, [[n, false]]);
  line.claim(A, 'script');
  assert.equal(await now(line.ask(A, 'script', 0)), 'waits');
});

test('a clock that is set does not make an old order young, nor a young one old', async () => {
  const line = made();
  line.claim(A, 'script');
  line.give(stop);
  mock.timers.tick(30_000);
  wallMoves = -3_600_000;
  const [first] = await line.ask(A, 'script', 0);
  assert.equal(first.until - (Date.now() + wallMoves), 30_000, 'the PC counts by the difference of two times of ours');
  const second = line.give({ ...stop, program: 'sound' });
  assert.ok(second > first.n, 'numbers only go up, also when the clock goes back');
  wallMoves = 86_400_000;
  assert.equal((await line.ask(A, 'script', first.n)).length, 1);
  mock.timers.tick(31_000);
  assert.deepEqual((await line.ask(A, 'script', 0)).map((o) => o.n), [second], 'the first is void, the second has 29 seconds left');
});

test('after a restart with a clock that is behind, the PC says how far it was', async () => {
  const line = made();
  line.claim(A, 'script');
  const waits = line.ask(A, 'script', START + 9_000_000);
  line.give(stop);
  assert.equal((await waits)[0].n, START + 9_000_001);
  line.ask(A, 'script', Number.MAX_SAFE_INTEGER);
  assert.ok(line.give(stop) < 2 ** 52, 'a senseless number is not taken over');
});

test('two windows: the newer one has the line, the older one gets it back when that is silent', async () => {
  const held = [], line = made({ onHolder: (role) => held.push(role) });
  assert.equal(line.claim(A, 'script'), true);
  const old = line.ask(A, 'script', 0);
  assert.equal(line.claim(B, 'script'), true);
  assert.deepEqual(await old, [], 'the one before is sent home');
  for (let s = 0; s < 120; s += 20) { assert.equal(line.claim(A, 'script'), false); line.claim(B, 'script'); mock.timers.tick(20_000); }
  mock.timers.tick(26_000);
  assert.equal(line.on(), false);
  assert.equal(line.claim(A, 'script'), true);
  assert.deepEqual(held, ['script', 'script', 'script']);
});

test('the small starter has a place of its own: both listen, and each gets only what is meant for it', async () => {
  const line = made(), { to, ...words } = stop;
  line.claim(A, 'script', ['script']);
  line.claim(S, 'starter');
  assert.deepEqual([line.on(), line.on('script'), line.on('starter'), line.can('script', 'script'), line.can('starter', 'script')], [true, true, true, true, false]);
  const script = line.ask(A, 'script', 0), starter = line.ask(S, 'starter', 0);
  const n = line.give({ ...words, to: 'starter' });
  assert.deepEqual((await starter).map((o) => o.n), [n]);
  assert.equal(await now(script), 'waits');
  line.bye(A, 'script');
  assert.deepEqual([line.on(), line.on('script'), line.on('starter')], [true, false, true]);
  assert.equal(line.claim(A, 'script'), false, 'a request that was still on its way takes nothing back');
  assert.equal(line.claim(B, 'script'), true, 'after a goodbye nobody waits');
  line.bye(S, 'script');
  assert.equal(line.on('starter'), true, 'only the one who has a place can give it up');
  line.bye(S, 'starter');
  assert.deepEqual([line.on('script'), line.on('starter')], [true, false]);
});

test('an order for the starter stays there, also when only the script asks', async () => {
  const line = made();
  line.claim(A, 'script');
  line.claim(S, 'starter');
  const n = line.give({ do: 'restart', program: 'script', mode: 'force', to: 'starter' });
  assert.equal(await now(line.ask(A, 'script', 0)), 'waits', 'the script would end itself in the middle of it');
  assert.equal((await line.ask(S, 'starter', 0))[0].n, n);
});

test('something else to tell ends the long request at once, and only for whom it is', async () => {
  const line = made();
  let news = false;
  line.claim(A, 'script');
  line.claim(S, 'starter');
  const script = line.ask(A, 'script', 0, { early: () => news }), starter = line.ask(S, 'starter', 0);
  line.wake();
  assert.equal(await now(script), 'waits');
  news = true;
  line.wake();
  assert.deepEqual(await script, []);
  assert.equal(await now(starter), 'waits');
  assert.deepEqual(await line.ask(A, 'script', 0, { early: () => news }), []);
});

test('a request whose connection is gone takes nothing with it', async () => {
  const line = made(), gone = new AbortController();
  line.claim(A, 'script');
  const waits = line.ask(A, 'script', 0, { gone: gone.signal });
  gone.abort();
  assert.deepEqual(await waits, []);
  const n = line.give(stop);
  assert.equal((await line.ask(A, 'script', 0))[0].n, n);
});

test('a thousand orders at once: each goes out once, twelve at a time, and memory is empty afterwards', async () => {
  let voided = 0;
  const line = made({ onVoid: () => { voided += 1; } });
  line.claim(A, 'script');
  const given = new Set(Array.from({ length: 1000 }, () => line.give(stop)));
  assert.equal(given.size, 1000);
  const had = [];
  for (let after = 0; had.length < 1000;) { const some = await line.ask(A, 'script', after); assert.ok(some.length <= 12); had.push(...some.map((o) => o.n)); after = had.at(-1); }
  assert.equal(new Set(had).size, 1000);
  for (const n of had) line.drop(n);
  mock.timers.tick(61_000);
  assert.equal(voided, 0);
  assert.equal(await now(line.ask(A, 'script', 0)), 'waits');
});

test('when this server ends, the open request ends', async () => {
  const line = made();
  line.claim(A, 'script');
  const waits = line.ask(A, 'script', 0);
  line.close();
  assert.deepEqual(await waits, []);
  assert.deepEqual(await line.ask(A, 'script', 0), [], 'and a late one does not begin to wait');
});
