// The pages offer ZSky only while its key works. Nothing here reaches ZSky:
// every request ends in the invented answer below.
import '../ownFolder.mjs';
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';

process.env.ZSKY_REFRESH_TOKEN = 'first';
process.env.ZSKY_API_KEY = '';
process.env.ZSKY_API_URL = 'https://zsky.invalid';

const asked = [];
let answer;
globalThis.fetch = async (url, init) => { asked.push({ url: String(url), body: JSON.parse(init.body) }); return answer(String(url)); };
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const key = (n) => json(200, { access_token: `key${n}`, refresh_token: `next${n}`, expires_at: Math.floor(Date.now() / 1000) + 3600 });
const HALF_HOUR = 30 * 60_000;

mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-31T00:00:00Z') });
const { isUsable, getAccessToken } = await import('../../services/aiVideo/zskyAuth.js');
const { generateZskyVideo } = await import('../../services/aiVideo/zsky.js');

test('a key that ZSky refuses is not offered, and not tried again for half an hour', async () => {
  answer = () => json(400, { error: 'invalid refresh token' });
  assert.equal(await isUsable(), false);
  assert.equal(asked.length, 1);
  assert.equal(await isUsable(), false);
  assert.equal(asked.length, 1);
});

test('after that it is tried again, and many at once share one new key', async () => {
  mock.timers.tick(HALF_HOUR + 1);
  asked.length = 0;
  answer = () => key(1);
  assert.deepEqual(await Promise.all([isUsable(), isUsable(), getAccessToken()]), [true, true, 'key1']);
  assert.equal(asked.length, 1);
  assert.equal(asked[0].body.refresh_token, 'first');
});

test('a key that still runs is used without asking', async () => {
  asked.length = 0;
  assert.equal(await isUsable(), true);
  assert.equal(asked.length, 0);
});

for (const [status, what] of [[401, 'turns the key away'], [402, 'has no credit left']]) {
  test(`when ZSky ${what}, the visitor gets a plain sentence and it is no longer offered`, async () => {
    mock.timers.tick(HALF_HOUR + 1);
    answer = (url) => (url.includes('/auth/') ? key(2) : json(status, { error: 'secret detail' }));
    await assert.rejects(generateZskyVideo('a panda', { duration: 5 }), (err) => {
      assert.match(err.message, /does not take new videos right now/);
      assert.doesNotMatch(err.message, /token|DevTools|env|secret|credit/i);
      return true;
    });
    asked.length = 0;
    assert.equal(await isUsable(), false);
    assert.equal(asked.length, 0);
  });
}
