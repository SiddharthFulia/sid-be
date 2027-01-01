// How long the line says it takes, with times that were really measured: steps of arithmetic and milliseconds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CARD, SERVER } from '../../services/ml/config.js';
import { Arrivals, paceOf } from '../../services/ml/pace.js';

const M = 1e6, small = [['linear-regression', 0.4 * M, 1012], ['ridge', 0.2 * M, 416], ['naive-bayes', 0.1 * M, 311], ['k-nearest', 17.9 * M, 330]];
const large = [['gradient-boosting', 1128 * M, 679], ['softmax-regression', 3996 * M, 2746], ['hidden-markov-model', 3998 * M, 3319], ['transformer', 40_108 * M, 41_133], ['second-order-boosting', 1315 * M, 2059], ['kernel-ridge', 2465 * M, 4817], ['convolutional-network', 1581 * M, 1543]];
const near = (pace, [model, ops, ms], times) => { const g = pace.guess(model, ops); assert.ok(g < ms * times && g > ms / times, `${model}: ${Math.round(g)} ms for ${ms}`); };
const often = (pace, times, ...run) => { for (let i = 0; i < times; i++) pace.learn(...run); };
/** The most steps a training may have now, when nobody gets the benefit of the doubt. */
const most = (pace, model) => (SERVER.trainMs - pace.start) / pace.of(model);

test('many small runs say nothing about how fast a large one is', () => {
  const pace = paceOf.server(), before = pace.of('transformer');
  for (let i = 0; i < 50; i++) for (const run of small) pace.learn(...run);
  assert.equal(pace.of('transformer'), before);
  near(pace, large[3], 2);
  for (const run of small) near(pace, run, 3.5);
});
test('a few runs of each model bring the guess near', () => {
  const pace = paceOf.server();
  for (let i = 0; i < 4; i++) for (const run of [...small, ...large]) pace.learn(...run);
  for (const run of large.slice(1)) near(pace, run, 1.8);
  // A model nobody has used yet gets the usual speed.
  assert.equal(pace.guess('new', 3e9), pace.start + 3e9 * pace.perOp);
  assert.ok(pace.guess('new', 3e9) > 1500 && pace.guess('new', 3e9) < 8000);
});
test('a computer that is four times as slow is taken as it is', () => {
  const pace = paceOf.server();
  for (let i = 0; i < 6; i++) for (const [model, ops, ms] of [...small, ...large]) pace.learn(model, ops, ms * 4);
  for (const [model, ops, ms] of large.slice(1)) near(pace, [model, ops, ms * 4], 1.8);
  assert.ok(pace.perOp > paceOf.server().perOp);
});
test('one very slow run shuts nobody out, neither its model nor another one', () => {
  const pace = paceOf.server(), fresh = most(pace, 'k-means'), model = 'k-means', ops = 1e9;
  pace.learn(model, ops, 200_000);
  assert.equal(most(pace, model), fresh, 'one alone changes nothing');
  often(pace, 5, model, ops, 1500);
  assert.ok(most(pace, model) >= fresh, 'ordinary ones after it');
  pace.learn(model, ops, 200_000); pace.learn(model, ops, 200_000);
  assert.ok(most(pace, model) >= fresh, 'two of the last five');
  assert.ok(most(pace, 'never-seen') >= fresh * 0.99);
  // Even if all of them hung: a fifth of what fits at the usual pace is let in, and three of those set it right.
  often(pace, 9, model, ops, 200_000);
  assert.ok(most(pace, model) < fresh / 2 && most(pace, model) >= fresh / 5.01, `${most(pace, model)} of ${fresh}`);
  often(pace, 3, model, fresh / 6, (fresh / 6) * 1.5e-6 + 600);
  assert.ok(most(pace, model) > fresh * 0.95);
});
test('two slow runs that agree are believed, and two quick ones too', () => {
  const pace = paceOf.server(), fresh = most(pace, 'a');
  often(pace, 2, 'a', 1e10, 45_600); often(pace, 2, 'b', 1e10, 5600);
  assert.ok(Math.abs(most(pace, 'a') / (fresh / 3) - 1) < 0.05 && Math.abs(most(pace, 'b') / (fresh * 3) - 1) < 0.05, `${most(pace, 'a')} and ${most(pace, 'b')}, before ${fresh}`);
});
test('a model is known after two runs, and until then a run may be expected to take twice as long', () => {
  const pace = paceOf.server(), card = paceOf.gpu();
  assert.deepEqual([pace.most('a'), card.most('a')], [2 * SERVER.trainMs, 10 * CARD.trainMs]);
  pace.learn('a', 1e10, 15_600); assert.equal(pace.most('a'), 2 * SERVER.trainMs);
  pace.learn('a', 1e10, 15_600); assert.deepEqual([pace.most('a'), pace.most('b')], [SERVER.trainMs, 2 * SERVER.trainMs]);
  often(card, 5, 'a', 1e12, 75_000); assert.equal(card.most('a'), 10 * CARD.trainMs, 'the steps say little there, also later');
  // Small ones don't make a model known.
  often(pace, 9, 'c', 1e7, 400); assert.equal(pace.knows('c'), false);
  assert.deepEqual(pace.shown(), { startMs: 400, stepMs: 1.5e-6, mostMs: 2 * SERVER.trainMs, models: { a: { stepMs: 1.5e-6, mostMs: SERVER.trainMs } } });
});
test('the page expects exactly the time that the server expects, also with odd numbers', () => {
  const pace = paceOf.server(), ops = 123_456_789_012;
  often(pace, 9, 'small', 1e7, 433.7); often(pace, 5, 'a', 7.77e9, 9876.54321);
  const page = JSON.parse(JSON.stringify(pace.shown())), guess = ({ stepMs }) => page.startMs + ops * stepMs;
  assert.deepEqual([guess(page.models.a), guess(page)], [pace.guess('a', ops), pace.guess('b', ops)]);
});
test('a short run can show that a model is quick, but not that it is slow', () => {
  const pace = paceOf.server(), fresh = pace.of('a');
  often(pace, 5, 'a', 3e8, 4900);                                        // its scores took most of that
  assert.equal(pace.of('a'), fresh);
  often(pace, 5, 'b', 3e9, 1100);
  assert.ok(pace.of('b') < fresh / 5);
});
test('a run that used up its time says only that it takes at least so long', () => {
  for (const [name, { trainMs }] of [['server', SERVER], ['gpu', CARD]]) {
    const pace = paceOf[name](), usual = pace.of('a');
    often(pace, 5, 'a', (trainMs * 4) / usual, trainMs + 500);
    assert.equal(pace.of('a'), usual, 'it had steps for four times as long, so it is no quicker than it was');
    assert.ok(pace.knows('a') && pace.guess('a', (trainMs * 1.5) / usual) > trainMs, 'and there is no doubt any more that so much is too long');
    often(pace, 5, 'b', trainMs / 2 / usual, trainMs + 500);
    assert.ok(pace.of('b') > usual * 1.8, 'these took longer than was thought');
  }
});
test('what was learned long ago is forgotten', () => {
  const pace = paceOf.server();
  often(pace, 50, 'a', 1e10, 45_600); const slow = pace.of('a');
  often(pace, 5, 'a', 1e10, 15_600);
  assert.ok(pace.of('a') < slow / 2.5);
});
test('odd numbers change nothing', () => {
  const pace = paceOf.gpu(), before = JSON.stringify([pace.guess('x', 1e9), pace.start]);
  for (const [ops, ms] of [[0, 5], [NaN, 5], [5, NaN], [-1, 5], [1e9, 0], [undefined, undefined]]) pace.learn('x', ops, ms);
  assert.equal(JSON.stringify([pace.guess('x', 1e9), pace.start]), before);
});
test('files: a guess before one came, and then what the last ones say', () => {
  const lines = new Arrivals();
  assert.equal(lines.guess(20e6), 20_000);
  lines.learn(20e6, 400_000);
  assert.ok(Math.abs(lines.guess(2e6) / 40_000 - 1) < 0.05, `${lines.guess(2e6)}`);
  for (let i = 0; i < 9; i++) lines.learn(20e6, 100_000);
  assert.ok(lines.guess(1e6) > 5000 && lines.guess(1e6) < 7000, `${lines.guess(1e6)}`);
  for (const [n, ms] of [[0, 5], [NaN, 5], [5, 0]]) lines.learn(n, ms);
  assert.ok(Number.isFinite(lines.guess(1)));
});
