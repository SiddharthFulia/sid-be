// A server without GPU_WORKER_TOKEN: nobody is the PC there, whatever they send. On a
// computer for development its own addresses stay open, and nothing else.

import '../ownFolder.mjs';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

process.env.NODE_ENV = 'development';
delete process.env.GPU_WORKER_TOKEN;
const { default: routes } = await import('../../routes/index.js');
const { db } = await import('../../services/aiVideo/db.js');
const { createImage } = await import('../../services/aiVideo/enhancedImageStore.js');
const { isWorker } = await import('../../services/auth/workerKey.js');

const app = express();
app.use(express.json()); app.use('/api', routes);
const server = await new Promise((done) => { const s = app.listen(0, '127.0.0.1', () => done(s)); });
after(() => server.close());
const ask = (url, headers, body) => fetch(`http://127.0.0.1:${server.address().port}/api${url}`, { method: body ? 'POST' : 'GET', headers: { ...headers, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) });
const KEYS = [undefined, '', 'Bearer', 'Bearer ', 'Bearer undefined', 'Bearer null', 'Bearer false'];

test('an empty key makes nobody the PC', async () => {
  const { imageId } = createImage({ status: 'queued', type: 'fast', engine: 'atelier', prompt: 'my own words', sourceUrl: 'https://a.test/me.jpg' });
  const safe = createImage({ status: 'queued', type: 'fast', engine: 'atelier', prompt: 'my own words' }).imageId;
  db.prepare('UPDATE enhanced_images SET createdAt = ?, vault = (imageId = ?)').run('2026-01-01T00:00:00.000Z', safe);
  for (const authorization of KEYS) {
    for (const token of [undefined, '', null, false, 0, [], {}, 'undefined']) assert.equal(isWorker({ headers: { authorization }, body: { token } }), false);
    assert.equal(isWorker({ headers: { authorization } }), false);
    const headers = authorization === undefined ? {} : { authorization };
    const row = (await (await ask(`/image-enhance/status/${imageId}`, headers)).json()).data;
    assert.deepEqual([row.status, row.prompt, row.sourceUrl], ['queued', undefined, undefined]);
    assert.equal((await ask(`/image-enhance/status/${safe}`, headers)).status, 404);
  }
  assert.equal((await ask('/gpu-worker/register', {}, { workerId: 'at my desk' })).status, 200);
});
