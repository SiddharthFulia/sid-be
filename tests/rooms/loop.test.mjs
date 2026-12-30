// The clock of the rooms: every step once, also after a pause, and fewer pictures when it gets hard.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { clock, exactTick, lateStats, startLoop, weigh } from '../../services/rooms/loop.js';
import { STEP_MS } from '../../services/rooms/shared/protocol.js';
import { sleep } from './client.mjs';

const block = (ms) => { const end = performance.now() + ms; while (performance.now() < end); };

test('128 steps a second in order; a pause up to 32 steps is caught up, a longer one did not happen', async () => {
  const steps = []; let most = 0, seconds = 0;
  const stop = startLoop({ live: () => true, step: (tick, more) => { steps.push(tick); most = Math.max(most, more); }, second: () => seconds++ });
  const from = performance.now(), first = clock.tick;
  await sleep(1000);
  const ran = performance.now() - from;
  assert.ok(Math.abs(clock.tick - first - ran / STEP_MS) < 8, `${clock.tick - first} steps in ${ran} ms`);
  const before = clock.tick;
  block(150);
  await sleep(40);
  assert.ok(clock.tick - before >= 19, 'caught up');
  const again = clock.tick, at = performance.now();
  block(1000);
  assert.ok(exactTick() <= again + 32, 'no clock of a page jumps meanwhile');
  await sleep(60);
  assert.ok(clock.tick - again < 60 + (performance.now() - at - 1000) / STEP_MS, `${clock.tick - again} steps after a second of pause`);
  assert.ok(most <= 31);
  stop();
  assert.deepEqual(steps, steps.map((_, i) => steps[0] + i), 'no step left out, none twice');
  assert.ok(seconds >= 1);
  assert.ok(lateStats().longest > 900);
});

test('heavy: 64, 32, 16 pictures, then no new rooms; back one by one when it is calm', () => {
  const now = () => [clock.rate, clock.full];
  for (let i = 0; i < 12; i++) weigh(0.01, 0);
  weigh(0.1, 0); assert.deepEqual(now(), [64, false]);
  weigh(0.6, 0); assert.deepEqual(now(), [64, false], 'one bad second is none');
  weigh(0.6, 0); assert.deepEqual(now(), [32, false]);
  for (let i = 0; i < 4; i++) weigh(0.6, 0);
  assert.deepEqual(now(), [16, true]);
  for (let i = 0; i < 10; i++) weigh(0.35, 0);
  assert.deepEqual(now(), [16, true], 'it stays while there is much to do');
  for (let i = 0; i < 10; i++) weigh(0.1, 0);
  assert.deepEqual(now(), [16, false]);
  for (let i = 0; i < 20; i++) weigh(0.1, 0);
  assert.deepEqual(now(), [64, false]);
  // Late because of others: fewer pictures, but nobody is turned away.
  for (let i = 0; i < 10; i++) weigh(0.05, 0.5);
  assert.deepEqual(now(), [16, false]);
});
