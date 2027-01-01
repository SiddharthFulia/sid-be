// How long the line says it takes, with times that were really measured: steps of arithmetic and milliseconds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Arrivals, paceOf } from '../../services/ml/pace.js';

const M = 1e6, small = [['linear-regression', 0.4 * M, 1012], ['ridge', 0.2 * M, 416], ['naive-bayes', 0.1 * M, 311], ['k-nearest', 17.9 * M, 330]];
const large = [['gradient-boosting', 1000 * M, 876], ['gaussian-mixture', 618 * M, 1368], ['kernel-ridge', 7708 * M, 16_169]];
const near = (pace, [model, ops, ms], times) => { const g = pace.guess(model, ops); assert.ok(g < ms * times && g > ms / times, `${model}: ${Math.round(g)} ms for ${ms}`); };

test('many small runs say nothing about how fast a large one is', () => {
  const pace = paceOf.server();
  for (let i = 0; i < 50; i++) for (const run of small) pace.learn(...run);
  near(pace, large[2], 2);
  for (const run of small) near(pace, run, 3);
});
test('a few runs of each model bring the guess near', () => {
  const pace = paceOf.server();
  for (let i = 0; i < 4; i++) for (const run of [...small, ...large]) pace.learn(...run);
  for (const run of large) near(pace, run, 1.6);
  // A model nobody has used yet gets the usual speed.
  assert.ok(pace.guess('new', 3e9) > 2000 && pace.guess('new', 3e9) < 20_000);
});
test('a computer that is four times as slow, and one run that hung, are both taken as they are', () => {
  const pace = paceOf.server();
  for (let i = 0; i < 6; i++) for (const [model, ops, ms] of [...small, ...large]) pace.learn(model, ops, ms * 4);
  for (const [model, ops, ms] of large) near(pace, [model, ops, ms * 4], 1.8);
  pace.learn('gradient-boosting', 1000 * M, 170_000);
  assert.ok(pace.guess('ridge', 0.2 * M) < 8000);
  assert.ok(pace.guess('kernel-ridge', 7708 * M) < 16_169 * 4 * 3);
});
test('odd numbers change nothing', () => {
  const pace = paceOf.gpu(), before = JSON.stringify([pace.guess('x', 1e9), pace.start]);
  for (const [ops, ms] of [[0, 5], [NaN, 5], [5, NaN], [-1, 5], [1e9, 0], [undefined, undefined]]) pace.learn('x', ops, ms);
  assert.equal(JSON.stringify([pace.guess('x', 1e9), pace.start]), before);
});
test('files: nothing is said before one came, and then what the last ones say', () => {
  const lines = new Arrivals();
  assert.equal(lines.guess(1e6), null);
  lines.learn(1e6, 20_000);
  assert.equal(lines.guess(2e6), 40_000);
  for (let i = 0; i < 6; i++) lines.learn(1e6, 5000);
  assert.ok(lines.guess(1e6) > 5000 && lines.guess(1e6) < 7000, `${lines.guess(1e6)}`);
  for (const [n, ms] of [[0, 5], [NaN, 5], [5, 0]]) lines.learn(n, ms);
  assert.ok(Number.isFinite(lines.guess(1)));
});
