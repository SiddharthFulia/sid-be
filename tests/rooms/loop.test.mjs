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

const seconds = (n, load, late = 0) => { for (let i = 0; i < n; i++) weigh(load, late); return [clock.rate, clock.full]; };

test('the busier the loop, the fewer pictures; and they come back', () => {
  seconds(40, 0.01);
  assert.deepEqual(seconds(5, 0.25), [64, false], 'plenty of room');
  assert.deepEqual(seconds(1, 0.35), [64, false], 'one bad second is none');
  assert.deepEqual(seconds(1, 0.35), [32, false]);
  assert.deepEqual(seconds(20, 0.4), [32, false], 'it stays: 64 would be too much again');
  assert.deepEqual(seconds(20, 0.25), [32, false]);
  assert.deepEqual(seconds(2, 0.55), [16, true]);
  assert.deepEqual(seconds(5, 0.9), [16, true], 'never less than 16');
  assert.deepEqual(seconds(9, 0.29), [16, false]);
  assert.deepEqual(seconds(1, 0.29), [32, false]);
  assert.deepEqual(seconds(10, 0.1), [64, false]);
  assert.deepEqual(seconds(20, 0), [64, false]);
});

test('no new live rooms from nearly half a core, whatever the rate, and again well below it', () => {
  seconds(40, 0.01);
  seconds(2, 0.35);
  assert.deepEqual(seconds(1, 0.47), [32, false], 'one bad second is none');
  assert.deepEqual(seconds(1, 0.47), [32, true]);
  assert.deepEqual(seconds(5, 0.35), [32, true], 'not open and closed all the time');
  assert.deepEqual(seconds(1, 0.29), [32, false]);
});

test('late because of other programs: fewer pictures, but nobody is turned away', () => {
  seconds(40, 0.01);
  assert.deepEqual(seconds(10, 0.05, 0.5), [16, false]);
  assert.deepEqual(seconds(20, 0.05), [64, false]);
});
