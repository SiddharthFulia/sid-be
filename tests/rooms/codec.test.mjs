import test from 'node:test';
import assert from 'node:assert/strict';
import { Reader, Writer, diff, patch } from '../../services/rooms/shared/codec.js';
import { wholeTick } from '../../services/rooms/shared/protocol.js';
import { atan2, cos, sin } from '../../services/rooms/shared/math.js';
import { Track } from '../../services/rooms/shared/track.js';

const dice = (seed) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

test('a diff leads from any picture to any other, with few changes and with many', () => {
  const r = dice(5);
  let listed = 0;
  for (let i = 0; i < 6000; i++) {
    const share = r() ** 3, size = Math.floor(r() * (i % 9 ? 300 : 7000));
    const a = Uint8Array.from({ length: Math.floor(r() * 2) ? size : Math.floor(r() * 300) }, () => r() * 256);
    const b = Uint8Array.from({ length: size }, (_, k) => (r() < share ? r() * 256 : a[k] ?? 0));
    const w = new Writer(16384);
    diff(a, b, w);
    const reader = new Reader(w.bytes().slice());
    if (w.buf[1] & 0x80) listed++;
    assert.deepEqual(patch(a, reader), b);
    assert.equal(reader.left, 0);
  }
  assert.ok(listed > 100);
});

test('nothing changed costs next to nothing, in a small and in a large picture', () => {
  for (const size of [10, 100, 3000]) {
    const a = new Uint8Array(size), w = new Writer();
    assert.equal(diff(a, a, w), 0);
    assert.ok(w.n <= 4, `${size}: ${w.n}`);
  }
});

test('a cut or invented diff throws or gives some bytes, and never runs on', () => {
  const r = dice(9);
  for (let i = 0; i < 3000; i++) {
    const junk = Uint8Array.from({ length: Math.floor(r() * 40) }, () => r() * 256);
    try { patch(new Uint8Array(20), new Reader(junk)); } catch (err) { assert.ok(err instanceof RangeError); }
  }
});

test('the low 16 bits of a tick are enough near a known one', () => {
  for (const near of [0, 40, 65535, 65536 * 7 + 3]) for (const off of [-300, -1, 0, 1, 300]) {
    const tick = near + off;
    if (tick >= 0) assert.equal(wholeTick(tick & 0xffff, near), tick);
  }
});

test('the own arithmetic is right to a millionth', () => {
  for (let a = -20; a < 20; a += 0.0137) { assert.ok(Math.abs(sin(a) - Math.sin(a)) < 1e-6); assert.ok(Math.abs(cos(a) - Math.cos(a)) < 1e-6); }
  const r = dice(3);
  for (let i = 0; i < 5000; i++) { const y = r() * 2 - 1, x = r() * 2 - 1; assert.ok(Math.abs(atan2(y, x) - Math.atan2(y, x)) < 1e-6); }
});

test('several inputs for one step, as when they come late together: every press counts, letting go does not', () => {
  for (const held of [0, 1]) for (let n = 1; n <= 4; n++) for (let bits = 0; bits < 2 ** n; bits++) {
    const list = Array.from({ length: n }, (_, i) => (bits >> i) & 1), t = new Track({ b: 0 });
    t.push(1, { b: held });
    t.take(1);
    for (const b of list) t.push(2, { b });
    const presses = list.filter((b, i) => b && !(i ? list[i - 1] : held)).length, hits = [];
    for (let step = 2; step < 8; step++) hits.push(t.take(step).hit);
    // One in each step from the first on, then none, and in the end the button is as it was left.
    assert.deepEqual(hits, Array.from({ length: 6 }, (_, i) => (i < presses ? 1 : 0)), `held before: ${held}, then ${list}`);
    assert.equal(t.now.b, list.at(-1));
  }
});

test('two buttons pressed one after the other keep their order, however late they come', () => {
  const t = new Track({ b: 0 });
  for (const b of [1, 0, 4, 0]) t.push(1, { b });
  assert.deepEqual([1, 2, 3].map((step) => t.take(step).hit), [1, 4, 0]);
  t.push(4, { b: 5 });
  assert.equal(t.take(4).hit, 5);                         // both at once in one input stay together
});

test('a flood of presses does not pile up: few of them wait, and all are used soon', () => {
  const t = new Track({ b: 0 });
  let hits = 0;
  for (let i = 0; i < 1000; i++) t.push(1, { b: (i + 1) % 2 });
  for (let step = 1; step <= 20; step++) hits += t.take(step).hit;
  assert.equal(t.next.length, 0);
  assert.ok(hits <= 17, `${hits} presses`);
});

test('an input holds until the next, presses count once, and what is over stays over', () => {
  const t = new Track({ b: 0 });
  t.push(5, { b: 1 }); t.push(9, { b: 0 }); t.push(9, { b: 4 }); t.push(7, { b: 3 });
  const seen = [];
  for (let n = 1; n <= 10; n++) { const i = t.take(n); seen.push([i.b, i.hit]); }
  assert.deepEqual(seen.slice(4), [[1, 1], [1, 0], [3, 2], [3, 0], [4, 4], [4, 0]]);
  assert.equal(t.push(8, { b: 7 }), false);
  t.release();
  assert.deepEqual([t.take(11).b, t.take(11).hit], [0, 0]);
});
