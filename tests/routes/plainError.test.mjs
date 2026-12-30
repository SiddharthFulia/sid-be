// No route hands the words of a JSON parser to a visitor.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { error } from '../../helpers/res_helper.js';
import { errorHandler } from '../../middlewares/errorHandler.js';
import gpuWorker from '../../routes/gpuWorker/index.js';

const app = express();
app.use(express.json());
app.get('/says', (req, res) => error(res, req.query.what, Number(req.query.status) || 500));
app.post('/takes', (_req, res) => res.json({ ok: true }));
// The worker's router with an address of our own behind it, which says what a handler would get.
gpuWorker.post('/gpu-worker/echo', (req, res) => res.json(req.body));
app.use(gpuWorker);
app.use(errorHandler);
const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
test.after(() => server.close());
const root = `http://127.0.0.1:${server.address().port}`;
const says = async (what, status) => (await (await fetch(`${root}/says?${new URLSearchParams({ what, status })}`)).json()).message;

test('a request with a broken body', async () => {
  for (const body of ['{"a":[1 2]}', '{"a":1', '<html>', '{"a":[{"x":1}']) {
    const res = await fetch(`${root}/takes`, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
    assert.deepEqual([res.status, await res.json()], [400, { status: false, message: 'That request could not be read.', error: 'That request could not be read.' }], body);
  }
});

test('what Node really says about broken JSON', async () => {
  for (const broken of ['', '{', '{"a"', '{"a":1 "b"}', '{a:1}', '[1 2]', '[1,2', '[1,]', '<!DOCTYPE html>', '"abc', '{"a":"b\nc"}', '"\\x"', '-', '1.', '1e', '{} {}', 'nope', undefined]) {
    let words;
    try { JSON.parse(broken); } catch (err) { words = err.message; }
    assert.equal(await says(words), 'The answer of a source could not be read. Try again in a minute.', words);
    assert.equal(await says(`It failed: ${words}`, 400), 'That request could not be read.', words);
  }
  assert.match(await says("Expecting ',' delimiter: line 125 column 6 (char 2801)", 502), /could not be read/);
});

test('what the GPU worker reports', async () => {
  const report = async (body) => (await fetch(`${root}/gpu-worker/echo`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
  assert.deepEqual(await report({ jobId: 'j1', error: 'CUDA out of memory', logLine: 'Sampling 3/20' }), { jobId: 'j1', error: 'CUDA out of memory', logLine: 'Sampling 3/20' });
  const { error: words } = await report({ jobId: 'j1', error: 'caption failed: Expecting value: line 1 column 1 (char 0)' });
  assert.equal(words, 'The answer of a source could not be read. Try again in a minute.');
});

test('every other reason stays', async () => {
  for (const words of ['That file is too large.', 'You have used your 20 pictures for today.', 'Not found', 'The arguments were not valid JSON.', 'illegal move: Ke9']) assert.equal(await says(words, 400), words);
});
