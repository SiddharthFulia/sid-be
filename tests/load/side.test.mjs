// helpers/side.js: work in a thread. In order, with its errors, and never in the way of the one who asked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { setTimeout as pause } from 'node:timers/promises';
import { aroundJson, asAnswer, etagOf, withJson } from '../../helpers/asBytes.js';
import { Side, sides } from '../../helpers/side.js';

const MODULE = '../tests/load/sideJobs.mjs';

test('one thread does everything in the order it was asked', async () => {
  const side = new Side(MODULE), ended = [];
  assert.equal(sides().some((s) => s.module === MODULE), false, 'no thread before the first job');
  await Promise.all([side.run('slow', [60, 'a']).then((v) => ended.push(v)), side.run('slow', [1, 'b']).then((v) => ended.push(v)), side.run('add', [1, 2]).then((v) => ended.push(v))]);
  assert.deepEqual(ended, ['a', 'b', 3]);
  assert.equal(await side.run('who'), await side.run('who'));
  side.end();
});

test('an error keeps its words, code, status and data, and the next job runs', async () => {
  const side = new Side(MODULE);
  await assert.rejects(side.run('refuse'), { message: 'No such thing.', status: 404, code: 'NOT_FOUND', data: { a: 1 } });
  await assert.rejects(side.run('notThere'));
  assert.equal(await side.run('add', [2, 2]), 4);
  await assert.rejects(side.run('add', [() => 1]), /could not be cloned/);
  assert.equal(await side.run('add', [2, 3]), 5);
  side.end();
});

test('large bytes are handed over', async () => {
  const side = new Side(MODULE), mine = new Uint8Array(1e6);
  const { bytes, more } = await side.run('bytes', [5_000_000]);
  assert.deepEqual([bytes.byteLength, bytes[4_999_999], more], [5_000_000, 7, 1]);
  assert.equal(await side.run('long', [mine], { give: [mine.buffer] }), 1e6);
  assert.equal(mine.byteLength, 0, 'given away, not copied');
  side.end();
});

test('a job that takes too long costs the thread its life, and the others get a new one', async () => {
  const side = new Side(MODULE), from = performance.now();
  await side.run('add', [0, 0]);
  const stuck = side.run('forever', [], { longest: 200 }), after = side.run('add', [3, 4]);
  await assert.rejects(stuck, { code: 'TOO_LONG' });
  assert.equal(await after, 7);
  await assert.rejects(side.run('die'), /ended/);
  assert.equal(await side.run('add', [4, 4]), 8);
  assert.ok(performance.now() - from < 10_000);
  side.end();
});

test('a job that takes too much memory costs the thread its life, in the heap and outside of it', async () => {
  const grown = async (job) => {
    const from = process.memoryUsage.rss();
    let most = 0;
    const eye = setInterval(() => { most = Math.max(most, process.memoryUsage.rss() - from); }, 20);
    await assert.rejects(job, { code: 'TOO_MUCH' });
    clearInterval(eye);
    return most / 1024 / 1024;
  };
  const side = new Side(MODULE, { heap: 32, most: 100 }), small = new Side(MODULE, { heap: 32, most: 5000 });
  await side.run('add', [0, 0]);
  const full = side.run('fill', [10], { longest: 15_000 }), after = side.run('add', [3, 4]);
  const most = await grown(full);
  assert.ok(most < 600, `${Math.round(most)} MB`);
  assert.equal(await after, 7, 'the next one gets a new thread, and nobody does the first one again');
  await grown(small.run('fillHeap', [], { longest: 15_000 }));
  assert.equal(await small.run('add', [4, 4]), 8);
  small.end();
  // A thread that can't be asked for some four seconds: the whole process has grown instead.
  await grown(side.run('fillDeaf', [200, 8], { longest: 20_000 }));
  assert.equal(await side.run('add', [5, 4]), 9);
  side.end();
});

test('what the API itself takes meanwhile is not the fault of a thread', async () => {
  const side = new Side(MODULE, { most: 60 }), deaf = side.run('fillDeaf', [10, 2]), mine = [];
  for (let i = 0; i < 20; i++) { mine.push(Buffer.alloc(10 * 1024 * 1024, 1)); await pause(20); }
  assert.equal(await deaf, 10 * 1024 * 1024);
  assert.equal(mine.length, 20);
  side.end();
});

test('nor is what the other threads take: those that say how much, and those that can\'t', async () => {
  const MB = 1024 * 1024, one = new Side(MODULE, { most: 60 }), says = new Side(MODULE, { most: 2000 }), deaf = new Side(MODULE, { heap: 32, most: 250 });
  await Promise.all([one, says, deaf].map((s) => s.run('add', [1, 1])));
  const small = one.run('fillDeaf', [10, 4], { longest: 20_000 });
  await pause(50);
  assert.deepEqual(await Promise.all([small, says.run('hold', [200, 1500]), deaf.run('fillDeaf', [200, 3])]), [10 * MB, 200 * MB, 200 * MB]);
  // And still the one that takes too much is found beside them.
  const much = one.run('fillDeaf', [200, 8], { longest: 20_000 }), fine = says.run('hold', [100, 1000]);
  await assert.rejects(much, { code: 'TOO_MUCH' });
  assert.equal(await fine, 100 * MB);
  for (const s of [one, says, deaf]) s.end();
});

test('who has left is not worked for, and a thread without work ends', async () => {
  const side = new Side(MODULE, { idle: 100 }), left = new AbortController();
  const first = side.run('slow', [30, 1]), second = side.run('slow', [30, 2], { signal: left.signal });
  left.abort();
  await assert.rejects(second, { code: 'GONE' });
  assert.equal(await first, 1);
  assert.equal(side.thread !== null, true);
  for (let i = 0; i < 50 && side.thread; i++) await pause(20);
  assert.equal(side.thread, null);
  assert.equal(await side.run('add', [5, 5]), 10);
  side.end();
});

test('the same bytes as JSON.stringify', () => {
  const inner = { series: [1, 2.5, { a: 'ä "x"' }], list: [] }, json = Buffer.from(JSON.stringify(inner));
  const same = (got, data) => { const text = JSON.stringify({ status: true, message: 'OK', data }); assert.equal(Buffer.from(got.bytes).toString(), text); assert.equal(got.etag, etagOf(Buffer.from(text))); };
  same(asAnswer(inner), inner);
  same(withJson({ slug: 'x' }, 'graph', json), { slug: 'x', graph: inner });
  same(withJson({}, 'graph', json), { graph: inner });
  same(aroundJson({ a: 1 }, json, { b: null }), { a: 1, ...inner, b: null });
  same(aroundJson({}, json, {}), inner);
  same(aroundJson({ a: 1 }, Buffer.from('{}'), { b: 2 }), { a: 1, b: 2 });
});

test('a server that was started with other words has the same threads', async () => {
  const code = `const { Side } = await import(${JSON.stringify(new URL('../../helpers/side.js', import.meta.url).href)}); const s = new Side('${MODULE}'); console.log(await s.run('add', [1, 2])); s.end();`;
  assert.equal(execFileSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', env: { ...process.env, NODE_TEST_CONTEXT: '' } }).trim(), '3');
});
