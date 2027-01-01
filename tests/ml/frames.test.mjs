// The frames of a watched run: every one keeps its words, and as many have their pictures as there is room for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawn, Frames, framesIn, merge } from '../../services/ml/frames.js';

const KB = 1024, ROOM = 128 * KB, size = (v) => JSON.stringify(v).length;
const frame = (step, n = 1, view = `v${step % 2}`) => ({ phase: step < 50 ? 'fit' : 'judge', step, of: 100, say: `Step ${step}`, values: { loss: NaN }, views: { [view]: { points: { x: Float64Array.from({ length: n }, () => step + 1 / 3) } } }, secret: 1 });
const all = (parts) => parts.flatMap((p) => p.frames);
/** What somebody sees who draws the frames one after the other: the pictures at each step. */
const seen = (frames) => { let sum = null; return new Map(frames.map((f) => [f.step, JSON.stringify(Object.entries(sum = merge(sum, f.views ?? {})).sort())])); };

test('small ones come as they were given, as plain numbers, in one event', () => {
  const few = new Frames(ROOM); for (let i = 1; i <= 3; i++) few.add(frame(i));
  const [part, ...more] = few.take();
  assert.deepEqual([more.length, part.phase, part.step, part.of, part.frames.length, part.points], [0, 'fit', 3, 100, 3, [1, 2, 3].map((step) => ({ step, loss: null }))]);
  assert.deepEqual(part.frames[0], { phase: 'fit', step: 1, of: 100, say: 'Step 1', values: { loss: null }, views: { v1: { points: { x: [1.33333] } } } });
  few.add(frame(4));                                                       // one alone is said the short way
  assert.deepEqual(few.take(), [{ phase: 'fit', step: 4, of: 100, say: 'Step 4', values: { loss: null }, views: { v0: { points: { x: [4.33333] } } } }]);
  assert.deepEqual(few.take(), []);
});
test('100 frames with 40 KB each: all words, the pictures that have room evenly spread, and each of them is right', () => {
  // They show two things in turn, so one that stands for several has both: 80 KB, and 2 MB have room for 26.
  const long = new Frames(ROOM), given = Array.from({ length: 100 }, (_, i) => frame(i, 4400));
  for (const f of given) long.add(f);
  const parts = long.take(true), list = all(parts), have = list.flatMap((f, i) => (f.views ? [i] : []));
  assert.deepEqual(list.map((f) => [f.step, f.say, f.phase]), given.map((f) => [f.step, f.say, f.phase]));
  assert.ok(parts.every((p) => size(p) < 2 * ROOM) && size(parts) < 16.5 * ROOM && size(parts) > 10 * ROOM, `${parts.length} events, ${Math.round(size(parts) / KB)} KB`);
  assert.ok(have.length >= 24 && have[0] === 0 && have.at(-1) === 99, `${have.length} pictures`);
  assert.ok(Math.max(...have.slice(1).map((i, k) => i - have[k])) <= Math.ceil(100 / have.length) + 1);
  const whole = seen(given.map((f) => ({ ...f, views: drawn(f.views) }))), ours = seen(list);
  for (const i of have) assert.equal(ours.get(i), whole.get(i), `picture at step ${i}`);
});
test('a long run: a third of what is left each time, then one picture an event, and little lies in memory', () => {
  const long = new Frames(ROOM); let sent = 0, pictures = [];
  for (let event = 0; event < 60; event++) {
    for (let i = 0; i < 40; i++) { long.add(frame(event * 40 + i, 4400)); assert.ok(long.held <= 33 * ROOM); }
    const parts = long.take(); sent += size(parts); pictures.push(parts.flatMap((p) => p.frames ?? [p]).filter((f) => f.views).length);
  }
  assert.ok(pictures[0] >= 8 && pictures.every((n) => n >= 1) && pictures.at(-1) === 1, pictures.join(' '));
  assert.ok(sent < 16 * ROOM + 60 * 100 * KB, `${sent} bytes`);
});
test('more than 400 at once: the newest words and the sum of the pictures', () => {
  const many = new Frames(ROOM); for (let i = 1; i <= 450; i++) many.add(frame(i));
  const [one, ...more] = many.take();
  assert.deepEqual([more.length, one.frames, one.say, Object.keys(one.views).sort()], [0, undefined, 'Step 450', ['v0', 'v1']]);
});
test('the ground of a plane: a thousandth of its span is enough', () => {
  const field = { w: 2, h: 2, c: Uint8Array.of(0, 1, 2, 3), p: Float32Array.of(0, 0.123456, 0.87654, 1), v: Float32Array.of(1000.1, 1000.123456, 1001, NaN) }, { plane } = drawn({ plane: { field, points: { x: [1.23456789] } }, gone: null });
  assert.deepEqual(plane, { points: { x: [1.23457] }, field: { w: 2, h: 2, c: [0, 1, 2, 3], v: [1000.1, 1000.1235, 1001, null], p: [0, 0.123, 0.877, 1] } });
  assert.deepEqual(drawn({ plane: { field: { p: [0.5, 0.5] } } }).plane.field.p, [0.5, 0.5]);
});
test('what the PC sends: fine, large, a view that goes and comes back, or nonsense', () => {
  assert.equal(all(framesIn([frame(1), frame(2)], ROOM).parts).length, 2);
  const { parts, left } = framesIn(Array.from({ length: 60 }, (_, i) => frame(i, 4400)), ROOM, 16 * ROOM);
  assert.ok(left > 10 * ROOM && left < 12 * ROOM && all(parts).length === 60 && all(parts).filter((f) => f.views).length >= 8);
  const back = framesIn([frame(0, 3, 'a'), { step: 1, views: { a: null } }, frame(2, 2, 'a'), frame(3, 1, 'b')], ROOM).parts;
  assert.deepEqual(back.map((p) => p.step), [1, 3]);
  for (const sent of [undefined, null, 'x', 7, {}, [], [null, 1, 'x', []]]) assert.deepEqual(framesIn(sent, 1000).parts, []);
});
