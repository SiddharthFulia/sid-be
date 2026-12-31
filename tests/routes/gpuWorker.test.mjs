// The addresses of the GPU worker write into everybody's jobs. On the live server
// they need the token, also when somebody forgot to set it.

import '../ownFolder.mjs';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

process.env.NODE_ENV = 'production';
delete process.env.GPU_WORKER_TOKEN;
const { default: routes } = await import('../../routes/gpuWorker/index.js');

const app = express();
app.use(express.json()); app.use('/api', routes);
const server = await new Promise((done) => { const s = app.listen(0, '127.0.0.1', () => done(s)); });
after(() => server.close());

test('without a token set the live server lets no worker in, at none of its addresses', async () => {
  const known = routes.stack.filter((layer) => layer.route).flatMap(({ route }) => Object.keys(route.methods).map((method) => [method.toUpperCase(), route.path.replace(/:\w+/, 'job_1')]));
  assert.ok(known.length >= 25, `only ${known.length} addresses found`);
  for (const [method, url] of known) {
    for (const headers of [{}, { authorization: 'Bearer ' }, { authorization: 'Bearer undefined' }]) {
      const body = method === 'GET' ? undefined : JSON.stringify({ jobId: 'job_1', imageId: 'job_1', token: '', outputUrl: 'https://a.test/b.mp4', logLine: 'x' });
      const res = await fetch(`http://127.0.0.1:${server.address().port}/api${url}`, { method, headers: { ...headers, ...(body && { 'content-type': 'application/json' }) }, body });
      assert.equal(res.status, 401, `${method} ${url}`);
    }
  }
});
