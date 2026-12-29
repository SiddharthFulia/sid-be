import test from 'node:test';
import assert from 'node:assert/strict';
import { proxyNasa } from '../../services/nasa.js';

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

test('launches: the offset is passed on and every page is kept on its own', async () => {
  const first = await asked('proxy/launches', { limit: '50' });
  assert.equal(first.calls[0].searchParams.has('offset'), false);
  const second = await asked('launches', { limit: '50', offset: '50' });
  assert.equal(second.calls[0].searchParams.get('offset'), '50');
  assert.notEqual(first.data.url, second.data.url);
  assert.equal((await asked('proxy/launches', { limit: '50', offset: '50' })).calls.length, 0);
});

test('launches are kept for an hour, satellites for ten minutes', async (t) => {
  await asked('proxy/launches', { limit: '7' });
  await asked('proxy/tle', { page: '3' });
  const now = Date.now();
  t.mock.method(Date, 'now', () => now + 30 * 60_000);
  assert.equal((await asked('proxy/launches', { limit: '7' })).calls.length, 0);
  assert.equal((await asked('proxy/tle', { page: '3' })).calls.length, 1);
  Date.now.mock.mockImplementation(() => now + 61 * 60_000);
  assert.equal((await asked('proxy/launches', { limit: '7' })).calls.length, 1);
  // the source refuses: the last answer still shows
  Date.now.mock.mockImplementation(() => now + 5 * 60 * 60_000);
  fail = true;
  assert.ok((await proxyNasa('proxy/launches', { limit: '7' })).url);
  fail = false;
});

test('satellites: the page is passed on', async () => {
  const { calls: [url] } = await asked('proxy/tle', { page: '2', page_size: '20', search: 'ISS' });
  assert.equal(url.searchParams.get('page'), '2');
  assert.equal(url.searchParams.get('search'), 'ISS');
});

test('anything that is not a plain number is left out', async () => {
  for (const bad of ['-1', '0', '1e3', '5&limit=100', 'abc', ['1', '2'], '9999999']) {
    const { calls: [a] } = await asked('proxy/launches', { limit: String(200 + calls.length), offset: bad });
    assert.equal(a.searchParams.has('offset'), false);
  }
});
