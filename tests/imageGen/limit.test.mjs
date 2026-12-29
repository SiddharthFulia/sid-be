// The limit per visitor on making and changing pictures, on the real routes.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

Object.assign(process.env, { CF_API_TOKEN: 'cf-key-for-tests-0001', CF_ACCOUNT_ID: 'account-for-tests-0001', HF_TOKEN: '' });
let now = Date.parse('2027-01-10T12:00:00Z');
test.mock.method(Date, 'now', () => now);

let asked = 0;
const realFetch = globalThis.fetch;
globalThis.fetch = async (address, init) => {
  if (String(address).startsWith('http://127.0.0.1')) return realFetch(address, init);
  asked++;
  return new Response(JSON.stringify({ success: true, result: { image: '/9j/4A==' } }), { headers: { 'content-type': 'application/json' } });
};

const { default: tools } = await import('../../routes/tools/index.js');
const { signVaultToken } = await import('../../services/auth/vault.js');
const app = express().use(express.json()).use('/', tools);
const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
test.after(() => server.close());

const png = Buffer.alloc(40); Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]).copy(png); png.write('IHDR', 12); png.writeUInt32BE(64, 16); png.writeUInt32BE(64, 20); png[24] = 8; png[25] = 2;
const EDIT = { image: `data:image/png;base64,${png.toString('base64')}`, prompt: 'a hat' };
const send = async (path, body, from, headers = {}) => {
  const res = await fetch(`http://127.0.0.1:${server.address().port}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': from, ...headers }, body: JSON.stringify(body) });
  return { status: res.status, wait: Number(res.headers.get('retry-after')), body: await res.json() };
};
const make = (from, headers) => send('/generate-image', { prompt: 'a kite' }, from, headers);
const edit = (from, headers) => send('/image-edit', EDIT, from, headers);

test('four a minute and twenty a day, making and changing together', async () => {
  for (let i = 0; i < 9; i++) assert.equal((await send('/image-edit', { prompt: 'a hat' }, '10.0.0.1')).status, 400);
  for (const one of [make, edit, make, edit]) assert.equal((await one('10.0.0.1')).status, 200, 'mistakes were not counted');

  const before = asked;
  for (const one of [make, edit]) {
    const no = await one('10.0.0.1');
    assert.deepEqual([no.status, no.body.data.kind], [429, 'limit']);
    assert.match(no.body.message, /^That was a lot of pictures.*\.$/);
    assert.ok(no.wait > 0 && no.wait <= 60);
  }
  assert.equal(asked, before, 'no provider was asked');
  assert.equal((await edit('10.0.0.2')).status, 200, 'somebody else is not held up');

  for (let i = 4; i < 20; i++) { if (i % 4 === 0) now += 60_000; assert.equal((await edit('10.0.0.1')).status, 200); }
  now += 60_000;
  const over = await make('10.0.0.1');
  assert.deepEqual([over.status, over.body.data.kind], [429, 'limit']);
  assert.match(over.body.message, /midnight UTC/);
  assert.equal(over.wait, (Date.parse('2027-01-11T00:00:00Z') - now) / 1000);
  now = Date.parse('2027-01-11T00:00:01Z');
  assert.equal((await make('10.0.0.1')).status, 200, 'a new day');
});

test('the owner has no limit, a made-up login does', async () => {
  const owner = { authorization: `Bearer ${signVaultToken()}` };
  for (let i = 0; i < 25; i++) assert.equal((await (i % 2 ? make : edit)('10.0.0.3', owner)).status, 200);
  const answers = [];
  for (let i = 0; i < 5; i++) answers.push((await make('10.0.0.4', { authorization: 'Bearer nonsense' })).status);
  assert.deepEqual(answers, [200, 200, 200, 200, 429]);
});
