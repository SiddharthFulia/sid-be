// The frames of one event: each of them while they are small, the newest words and the sum of the pictures when not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Frames, framesIn } from '../../services/ml/frames.js';

const frame = (step, size = 1) => ({ phase: 'fit', step, of: 9, say: `Step ${step}`, values: { loss: NaN }, views: { [`v${step % 2}`]: { points: { x: Float64Array.from({ length: size }, () => step) } } }, secret: 1 });

test('small ones come as they were given, as plain numbers', () => {
  const all = new Frames(10_000); for (let i = 1; i <= 3; i++) all.add(frame(i));
  const list = all.take();
  assert.deepEqual(list[0], { phase: 'fit', step: 1, of: 9, say: 'Step 1', values: { loss: null }, views: { v1: { points: { x: [1] } } } });
  assert.equal(list.length, 3);
  all.add(frame(4));
  assert.equal(all.take(), null);                                          // one alone is said the short way
});
test('too large, too many, or too much in the whole run', () => {
  const all = new Frames(2000); for (let i = 1; i <= 3; i++) all.add(frame(i, 500));
  assert.equal(all.take(), null);
  for (let i = 1; i <= 300; i++) all.add({ step: i });
  assert.equal(all.take(), null);
  let sent = 0; const long = new Frames(2000);
  for (let event = 0; event < 100; event++) { for (let i = 0; i < 10; i++) long.add(frame(i)); sent += JSON.stringify(long.take() ?? '').length; }
  assert.ok(sent > 16_000 && sent < 34_000, `${sent} bytes`);
});
test('what the PC sends: fine, too large, or nonsense', () => {
  assert.equal(framesIn([frame(1), frame(2)], 10_000).frames.length, 2);
  const { frames, frame: last, views } = framesIn([frame(1, 400), frame(2, 400), frame(3, 400)], 2000);
  assert.deepEqual([frames, last.step, Object.keys(views), views.v1.points.x[0]], [undefined, 3, ['v1', 'v0'], 3]);
  for (const sent of [undefined, null, 'x', 7, {}, [], [null, 1, 'x', []]]) assert.deepEqual(framesIn(sent, 1000), {});
});
