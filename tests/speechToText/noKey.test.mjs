// No service is set up at all: nothing is asked, and the visitor reads no name of a setting.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

for (const name of ['GROQ_API_KEY', 'CF_API_TOKEN', 'CF_ACCOUNT_ID']) process.env[name] = '';
globalThis.fetch = async (url) => assert.fail(`unexpected request to ${url}`);
const { writeDown } = await import('../../services/speechToText/index.js');

test('no key', async () => {
  await assert.rejects(writeDown(Buffer.from('a recording')), (err) => err.status === 503 && err.code === 'OFF' && !/[A-Z]_[A-Z]|key|\.env/.test(err.message));
});
