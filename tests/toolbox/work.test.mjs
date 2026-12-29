// Saved work: what goes in comes out, only for its own key, and within limits.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startStack, newKey, errorOf } from './stack.mjs';

let S;
before(async () => { S = await startStack({ worker: false, TOOLBOX_ITEMS: '5', TOOLBOX_WORK_MB: '1', TOOLBOX_IP_WORK_MB_PER_DAY: '3', TOOLBOX_IP_SAVES_PER_MINUTE: '40', TOOLBOX_WORK_TOTAL_MB: '8' }); });
after(() => S?.close());

const id = (n) => `work-${String(n).padStart(8, '0')}`;
const put = (me, n, data, more = {}) => me.call('PUT', `/work/${id(n)}`, { tool: 'image-crop', title: 'My picture', data, ...more });
const kb = (n) => 'x'.repeat(n * 1024 - 2);

test('save, list, open, replace, delete', async () => {
  const me = S.visitor(); const data = { v: 1, list: [1.5, null, true, 'ü "quoted" 💥 </script>', { deep: [[]] }], ['__proto__x']: 'y', empty: '' };
  const made = await put(me, 1, data); assert.equal(made.http, 200); const { id: is, tool, title, bytes, createdAt, updatedAt } = made.data;
  assert.deepEqual([is, tool, title, bytes, createdAt], [id(1), 'image-crop', 'My picture', Buffer.byteLength(JSON.stringify(data)), updatedAt]);
  await put(me, 2, 'only text', { tool: 'text-diff', title: undefined });
  const list = (await me.call('GET', '/work')).data; assert.deepEqual(list.items.map((w) => [w.id, w.title, 'data' in w]), [[id(2), 'Untitled', false], [id(1), 'My picture', false]]);
  assert.deepEqual([list.usedBytes, list.maxBytes, list.keepDays], [bytes + 11, 1024 ** 2, 90]);
  assert.deepEqual((await me.call('GET', '/work?tool=text-diff')).data.items.map((w) => w.id), [id(2)]);
  assert.deepEqual((await me.call('GET', `/work/${id(1)}`)).data, { ...made.data, data });
  // Changed work moves to the top and keeps its birthday
  const again = (await put(me, 1, [2], { title: 'New name' })).data; assert.deepEqual([again.createdAt, again.title, again.bytes], [createdAt, 'New name', 3]); assert.ok(again.updatedAt >= updatedAt);
  assert.equal((await me.call('GET', '/work')).data.items[0].id, id(1));
  assert.equal((await me.call('DELETE', `/work/${id(1)}`)).http, 200); assert.deepEqual(errorOf(await me.call('GET', `/work/${id(1)}`)), [404, 'NOT_FOUND']); assert.deepEqual(errorOf(await me.call('DELETE', `/work/${id(1)}`)), [404, 'NOT_FOUND']);
});

test('any JSON comes back as it was', async () => {
  const me = S.visitor();
  for (const data of [null, false, 0, '', [], {}, -1.5e-9, 'null', '\u0000\ud800 \u2028', { a: { b: { c: [1, [2, [3]]] } } }]) { assert.equal((await put(me, 1, data)).http, 200); assert.deepEqual((await me.call('GET', `/work/${id(1)}`)).data.data, data); }
  const res = await me.fetch('PUT', `/work/${id(2)}`, '{"tool":"t","title":"t","data":{"__proto__":{"admin":true},"constructor":1}}', { 'content-type': 'application/json' }); assert.equal(res.status, 200);
  const back = await me.fetch('GET', `/work/${id(2)}`); assert.match(await back.text(), /"data":\{"__proto__":\{"admin":true\},"constructor":1\}/);
  assert.match(back.headers.get('content-type'), /^application\/json/); assert.equal(back.headers.get('cache-control'), 'no-store'); assert.equal(back.headers.get('x-content-type-options'), 'nosniff');
  // Text that means something to SQL or HTML is only text
  const odd = `'); DROP TABLE toolbox_work; -- <img src=x onerror=alert(1)>`; const saved = (await put(me, 3, odd, { title: odd })).data; assert.equal(saved.title, odd); assert.equal((await me.call('GET', `/work/${id(3)}`)).data.data, odd);
  // Lists inside lists, far too many: an answer, not a crash
  const deep = await me.fetch('PUT', `/work/${id(4)}`, `{"tool":"t","data":${'['.repeat(100_000)}${']'.repeat(100_000)}}`, { 'content-type': 'application/json' }); assert.ok([200, 400].includes(deep.status), `${deep.status}`);
  if (deep.status === 200) assert.equal((await me.fetch('GET', `/work/${id(4)}`)).status, 200);
});

test('the key: any case, with or without dashes, only in the header', async () => {
  const me = S.visitor(); await put(me, 1, 1);
  const shown = me.key.match(/.{4}/g).join('-');
  for (const key of [shown, shown.toLowerCase(), me.key.toLowerCase()]) assert.equal((await S.visitor({ key }).call('GET', '/work')).data.items.length, 1, key);
  for (const key of ['', me.key.slice(1), `${me.key}0`, me.key.replace(/^./, 'U'), 'I'.repeat(32), `${me.key.slice(0, 31)}%`]) assert.deepEqual(errorOf(await S.visitor({ key }).call('GET', '/work')), [400, 'TOOLBOX_KEY'], key);
  assert.equal((await fetch(`${S.box}/work?key=${me.key}&X-Toolbox-Key=${me.key}`)).status, 400);
  assert.equal((await fetch(`${S.box}/work`, { headers: { 'x-workspace-key': me.key } })).status, 400);
  // Neither the key nor anything it could be found with is kept
  S.db.pragma('wal_checkpoint(FULL)');
  for (const file of fs.readdirSync(path.join(S.cwd, 'data')).filter((n) => n.startsWith('sid.db'))) { const all = fs.readFileSync(path.join(S.cwd, 'data', file), 'latin1').toUpperCase(); assert.ok(!all.includes(me.key) && !all.includes(shown), file); }
  assert.ok(!S.api.log.toUpperCase().includes(me.key));
});

test('somebody else never sees, changes or deletes it, not even from the same address', async () => {
  const me = S.visitor(); await put(me, 1, 'mine'); const other = S.visitor({ ip: me.ip });
  assert.deepEqual(errorOf(await other.call('GET', `/work/${id(1)}`)), [404, 'NOT_FOUND']); assert.deepEqual(errorOf(await other.call('DELETE', `/work/${id(1)}`)), [404, 'NOT_FOUND']);
  assert.deepEqual((await other.call('GET', '/work')).data.items, []);
  // The same id under another key is another piece of work
  assert.equal((await put(other, 1, 'theirs')).http, 200); assert.equal((await me.call('GET', `/work/${id(1)}`)).data.data, 'mine');
  await other.call('DELETE', '/work'); assert.equal((await me.call('GET', `/work/${id(1)}`)).data.data, 'mine'); assert.equal((await other.call('GET', `/work/${id(1)}`)).http, 404);
});

test('what is refused', async () => {
  const me = S.visitor(); const bad = async (url, body) => assert.deepEqual(errorOf(await me.call('PUT', url, body)), [400, 'VALIDATION'], `${url} ${JSON.stringify(body)}`); const good = { tool: 't', title: 't', data: 1 };
  for (const name of ['short', 'x'.repeat(41), 'with%20space-123', '..%2F..%2Fetc%2Fpasswd', 'dots.dots.dots']) await bad(`/work/${name}`, good);
  for (const more of [{ tool: undefined }, { tool: 'Image Crop' }, { tool: '../x' }, { tool: ['t'] }, { tool: '' }, { data: undefined }]) await bad(`/work/${id(1)}`, { ...good, ...more });
  await bad(`/work/${id(1)}`, []); await bad(`/work/${id(1)}`); assert.equal((await me.call('GET', '/work?tool=A%20B')).http, 400); assert.equal((await me.call('GET', '/work?tool=a&tool=b')).http, 400);
  const broken = await me.fetch('PUT', `/work/${id(1)}`, '{"tool":', { 'content-type': 'application/json' }); assert.equal(broken.status, 400); assert.equal((await broken.json()).code, 'VALIDATION');
  for (const title of ['a\u0000b\nc', { a: 1 }, 'x'.repeat(5000), '  ', '\u202egnp.exe']) { const { title: kept } = (await put(me, 1, 1, { title })).data; assert.ok(kept.length >= 1 && kept.length <= 120 && !/[\u0000-\u001f\u202e]/.test(kept)); }       // eslint-disable-line no-control-regex
});

test('size, number and room, for the key and for the address', async () => {
  const me = S.visitor(); assert.equal((await put(me, 1, kb(256))).http, 200);
  for (const size of [257, 700]) { const no = await put(me, 1, kb(size)); assert.deepEqual(errorOf(no), [413, 'TOO_LARGE']); assert.match(no.message, /256 KB/); }
  for (let n = 2; n <= 4; n += 1) assert.equal((await put(me, n, kb(256))).http, 200);
  const full = await put(me, 5, 'x'); assert.deepEqual(errorOf(full), [409, 'WORK_FULL']); assert.match(full.message, /1 MB of 1 MB/);
  // Replacing doesn't count twice, and smaller always works
  assert.equal((await put(me, 4, kb(256))).http, 200); assert.equal((await put(me, 4, 'x')).http, 200); assert.equal((await put(me, 5, 'x')).http, 200);
  const many = await put(me, 6, 'x'); assert.deepEqual(errorOf(many), [409, 'WORK_FULL']); assert.match(many.message, /5 pieces/);
  // New keys don't help: 3 MB a day for the address, of which 1 MB and a little is used
  const got = []; for (let k = 0; k < 9; k += 1) got.push((await put(S.visitor({ ip: me.ip }), 1, kb(256))).code || 'ok');
  assert.deepEqual([got.filter((c) => c === 'ok').length, got.at(-1)], [7, 'RATE_DAY']);
});

test('requests per minute, and room for everybody together', async () => {
  const ip = '203.0.113.50'; const got = await Promise.all(Array.from({ length: 45 }, () => S.visitor({ ip }).call('PUT', `/work/${id(1)}`, { tool: 't', data: 1 })));
  assert.equal(got.filter((r) => r.http === 200).length, 40); assert.ok(got.filter((r) => r.http !== 200).every((r) => r.http === 429 && r.code === 'RATE_MINUTE' && r.retryAfterMs > 0 && r.headers.get('retry-after')));
  let last; for (let k = 0; k < 40; k += 1) { last = await put(S.visitor(), 1, kb(256)); if (last.http !== 200) break; } assert.deepEqual(errorOf(last), [507, 'DISK_FULL']);
});

test('the browser may send the header from the site, and only from there', async () => {
  const P = await startStack({ worker: false, NODE_ENV: 'production', FRONTEND_URL: 'https://siddharthfulia.com' });
  try {
    const ask = (origin, method) => fetch(`${P.box}/work/${id(1)}`, { method: 'OPTIONS', headers: { origin, 'access-control-request-method': method, 'access-control-request-headers': 'x-toolbox-key,content-type' } });
    for (const origin of ['https://siddharthfulia.com', 'https://www.siddharthfulia.com', 'http://localhost:3000']) for (const method of ['PUT', 'DELETE', 'POST']) {
      const r = await ask(origin, method); assert.equal(r.headers.get('access-control-allow-origin'), origin); assert.match(r.headers.get('access-control-allow-headers'), /x-toolbox-key/); assert.ok(r.headers.get('access-control-allow-methods').includes(method));
    }
    assert.equal((await ask('https://evil.example', 'PUT')).headers.get('access-control-allow-origin'), null);
    const real = await fetch(`${P.box}/work`, { headers: { origin: 'https://www.siddharthfulia.com', 'x-toolbox-key': newKey() } }); assert.equal(real.status, 200); assert.equal(real.headers.get('access-control-allow-origin'), 'https://www.siddharthfulia.com');
  } finally { await P.close(); }
});
