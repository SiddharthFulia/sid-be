// No provider is set up at all: nothing is asked, and the visitor reads no name of a setting.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

for (const name of ['CF_API_TOKEN', 'CF_ACCOUNT_ID', 'HF_TOKEN']) process.env[name] = '';
globalThis.fetch = async (url) => assert.fail(`unexpected request to ${url}`);
const { generateImage, editImage, status } = await import('../../services/imageGen/index.js');

test('no key', async () => {
  await assert.rejects(generateImage('a kite'), (err) => err.kind === 'none' && err.status === 503 && !/[A-Z]_[A-Z]|key|\.env/.test(err.message));
  await assert.rejects(editImage({ bytes: Buffer.alloc(9), type: 'image/png', width: 9, height: 9 }, 'a hat'), { kind: 'none' });
  const s = await status();
  assert.deepEqual([s.make.ok, s.make.kind, s.make.again, s.edit.ok], [false, 'none', null, false]);
});
