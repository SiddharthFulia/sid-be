import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const { proxyNasa } = await import('../../services/nasa.js');

// Every upstream call lands here, so the test never touches the real services.
const calls = [];
let fail = false;
globalThis.fetch = async (url) => {
  calls.push(new URL(url));
  if (fail) return new Response('{}', { status: 429 });
  return new Response(JSON.stringify({ url: String(url) }), { headers: { 'content-type': 'application/json' } });
};
const asked = async (endpoint, query) => {
  const before = calls.length;
  const data = await proxyNasa(endpoint, query);
  return { data, calls: calls.slice(before) };
};

test('satellites are kept for ten minutes, and an old answer is better than none', async (t) => {
  await asked('proxy/tle', { page: '3' });
  assert.equal((await asked('proxy/tle', { page: '3' })).calls.length, 0);
  const now = Date.now();
  t.mock.method(Date, 'now', () => now + 30 * 60_000);
  assert.equal((await asked('proxy/tle', { page: '3' })).calls.length, 1);
  Date.now.mock.mockImplementation(() => now + 5 * 60 * 60_000);
  fail = true;
  assert.ok((await proxyNasa('proxy/tle', { page: '3' })).url);
  fail = false;
});

test('memes, first quotes and dog breeds survive a restart while their source is down', async () => {
  const names = ['proxy/memes', 'proxy/quotes', 'proxy/dogbreeds'];
  const before = [];
  for (const name of names) before.push(await proxyNasa(name, {}));
  const { proxyNasa: afterRestart } = await import('../../services/nasa.js?start=2');
  fail = true;
  for (const [i, name] of names.entries()) assert.deepEqual(await afterRestart(name, {}), before[i]);
  await assert.rejects(afterRestart('proxy/pokemon', {}), { status: 429 });
  fail = false;
});

test('satellites: the page is passed on', async () => {
  const { calls: [url] } = await asked('proxy/tle', { page: '2', page_size: '20', search: 'ISS' });
  assert.equal(url.searchParams.get('page'), '2');
  assert.equal(url.searchParams.get('search'), 'ISS');
});

test('anything that is not a plain number is left out', async () => {
  for (const bad of ['-1', '0', '1e3', '5&limit=100', 'abc', ['1', '2'], '9999999']) {
    const { calls: [a] } = await asked('proxy/tle', { search: `s${calls.length}`, page: bad });
    assert.equal(a.searchParams.has('page'), false);
  }
});
