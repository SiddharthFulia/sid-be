// The saved QR codes of one owner: a thread makes the list, and it has to be what the API would have made of the same rows.
import '../ownFolder.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import routes from '../../routes/qrSaves/index.js';
import { etagOf } from '../../helpers/asBytes.js';
import { db } from '../../services/aiVideo/db.js';
import { looking } from '../../services/database/threads.js';
import { getById } from '../../services/qrSaves/store.js';

const app = express().use('/api', routes), server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
after(async () => { server.close(); await looking.end(); });
const get = (query, owner) => fetch(`http://127.0.0.1:${server.address().port}/api/qr-saves${query}`, { headers: owner ? { 'x-qr-owner': owner } : {} });

const ADA = 'a'.repeat(32), BOB = 'b'.repeat(32), EVE = 'e'.repeat(32);
const add = db.prepare(`INSERT INTO qr_saves (id, owner_key, title, payload, payload_kind, style_config, png_data_url, public, views, created_at, updated_at, source_kind, source_meta)
  VALUES (@id, @owner, @title, @payload, 'text', @style, @png, @open, 3, @at, @at, @kind, @meta)`);
const row = (i, more) => add.run({ id: `q${i}`, owner: ADA, title: `No. ${i}`, payload: `https://example.org/${i}`, style: '{"dots":"round"}', png: null, open: 1, at: 1000 + i, kind: 'manual', meta: null, ...more });
row(1, { title: null, style: 'not json', open: 0 });
row(2, { title: 'A "quoted" \\ line\n, and ü 日本 🙂 \u2028', png: 'data:image/png;base64,AAAA' });
row(3, { kind: 'tattoo', meta: '{"lines":[1,2,{"a":null}]}' });
row(4, { kind: 'tattoo', meta: 'not json', payload: '' });
row(5, { owner: BOB });
const answer = (ids, total, limit, offset) => JSON.stringify({ status: true, message: 'OK', data: { items: ids.map((i) => getById(`q${i}`)), total, limit, offset } });

test('the list is the same, letter for letter', async () => {
  for (const [query, owner, ...is] of [
    ['', ADA, [4, 3, 2, 1], 4, 30, 0], ['?limit=2', ADA, [4, 3], 4, 2, 0], ['?limit=2&offset=3', ADA, [1], 4, 2, 3], ['?source_kind=tattoo', ADA, [4, 3], 2, 30, 0],
    ['?source_kind=tattoo&limit=1&offset=1', ADA, [3], 2, 1, 1], ['?source_kind=other', ADA, [4, 3, 2, 1], 4, 30, 0], ['?limit=5000&offset=-3', BOB, [5], 1, 100, 0], ['', EVE, [], 0, 30, 0], ['?limit=x', ADA.toUpperCase(), [4, 3, 2, 1], 4, 30, 0],
  ]) {
    const res = await get(query, owner), text = await res.text();
    assert.equal(text, answer(...is), query);
    assert.deepEqual([res.status, res.headers.get('content-type'), res.headers.get('etag')], [200, 'application/json; charset=utf-8', etagOf(Buffer.from(text))]);
  }
  assert.equal((await get('')).status, 400);
});

test('a hundred codes with the largest pictures are an answer too', async () => {
  const png = `data:image/png;base64,${'iVBORw0K'.repeat(62_000)}`;
  for (let i = 100; i < 200; i++) row(i, { owner: EVE, png });
  const res = await get('?limit=100', EVE), { data } = await res.json();
  assert.deepEqual([res.status, data.items.length, data.total], [200, 100, 100]);
  assert.ok(data.items.every((q) => q.pngDataUrl === png));
});
