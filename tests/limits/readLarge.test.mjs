// services/limits/readLarge.js: a thread reads large JSON, and every body gets the answer that Express' own parser gives.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import zlib from 'node:zlib';
import express from 'express';
import { jsonBody } from '../../helpers/jsonBody.js';
import { fewBrackets } from '../../services/limits/bodies.js';
import { LARGE_FROM, SentFile, fileOf, isFile, readLarge, reading } from '../../services/limits/readLarge.js';

const MB = 1024 * 1024, LIMIT = 6 * MB, SHAPE = { deep: 100, parts: 50_000 };
const sha = (x) => crypto.createHash('sha1').update(x).digest('hex');
const app = express(), [own, says] = jsonBody(LIMIT, 'Too large.', undefined, fewBrackets);
const seen = (req, res) => res.json({ kind: typeof req.body, body: sha(JSON.stringify(req.body) ?? 'nothing') });
app.post('/own', own, says, seen);
app.post('/large', readLarge(own, { limit: LIMIT, shape: SHAPE }), says, seen);
let got;
app.post('/files', readLarge(own, { limit: LIMIT, shape: SHAPE, files: true }), says, (req, res) => { got = req.body; res.json({}); });
const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
after(() => { server.closeAllConnections(); server.close(); reading.end(); });

/** `pieces`: without a length, as a stream. */
const send = (path, body, headers = {}, pieces = false) => new Promise((done, fail) => {
  const req = http.request({ port: server.address().port, path, method: 'POST', headers: { 'content-type': 'application/json', ...(!pieces && { 'content-length': Buffer.byteLength(body) }), ...headers } }, (res) => { let text = ''; res.on('data', (d) => { text += d; }); res.on('end', () => done([res.statusCode, text])); });
  req.on('error', fail);
  if (!pieces) return req.end(body);
  const all = Buffer.from(body); for (let i = 0; i < all.length; i += 100_000) req.write(all.subarray(i, i + 100_000));
  return req.end();
});

const long = JSON.stringify({ games: Array.from({ length: 900 }, (_, i) => ({ name: `Ä "${i}" 棋`, pgn: '1. e4 \n e5 '.repeat(90), n: i / 3, no: null })) });
const same = {
  'a list of games': [long], 'without a length': [long, {}, true], 'packed': [zlib.gzipSync(long), { 'content-encoding': 'gzip' }], 'packed by brotli': [zlib.brotliCompressSync(long, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 3 } }), { 'content-encoding': 'br' }, true], 'deflated': [zlib.deflateSync(long), { 'content-encoding': 'deflate' }],
  'not really packed': [long, { 'content-encoding': 'gzip' }], 'packed by something unknown': [long, { 'content-encoding': 'zstd' }], 'cut off': [long.slice(0, -5)], 'a mark at the start': [`\uFEFF${long}`], 'spaces around it': [` \n${long}\t `],
  'a text': [JSON.stringify('x'.repeat(MB))], 'a number': [`${' '.repeat(MB)}7`], 'nothing': ['', {}, true], 'null': [`null${' '.repeat(MB)}`], 'only spaces': [' '.repeat(MB)], 'a few bytes without a length': ['{"a":1}', {}, true],
  'brackets': ['['.repeat(MB)], 'many things': [`[${'1,'.repeat(300_000)}1]`], 'another alphabet': [Buffer.from(long, 'utf16le'), { 'content-type': 'application/json; charset=utf-16' }], 'named utf-8': [long, { 'content-type': 'application/json; charset="UTF-8"' }], 'broken letters': [Buffer.concat([Buffer.from('{"a":"'), Buffer.alloc(MB, 0xff), Buffer.from('"}')])],
  'no JSON': [long, { 'content-type': 'text/plain' }], 'as much as it may': [`{"a":"${'x'.repeat(LIMIT - 8)}"}`], 'one byte more': [`{"a":"${'x'.repeat(LIMIT - 7)}"}`], 'one byte more, unannounced': [`{"a":"${'x'.repeat(LIMIT - 7)}"}`, {}, true], 'a bomb': [zlib.gzipSync(Buffer.alloc(40 * MB, 32)), { 'content-encoding': 'gzip' }], 'a name of the language': [`{"__proto__":{"a":1},"b":"${'x'.repeat(MB)}"}`],
};
for (const [what, args] of Object.entries(same)) test(`${what}: as Express reads it`, async () => assert.deepEqual(await send('/large', ...args), await send('/own', ...args)));

test('the bytes of a file, wherever it stands, and short texts stay as they are', async () => {
  const bytes = crypto.randomBytes(MB), text = `data:audio/webm;codecs=opus;base64,${bytes.toString('base64')}`;
  await send('/files', JSON.stringify({ kind: 'stt', dataUrl: text, more: [{ small: 'data:image/png;base64,AAAA', other: text.replace('audio/webm', 'image/png') }] }));
  assert.equal(got.kind, 'stt');
  assert.equal(got.more[0].small, 'data:image/png;base64,AAAA');
  for (const f of [got.dataUrl, got.more[0].other]) { assert.ok(f instanceof SentFile && Buffer.isBuffer(f.bytes) && f.bytes.equals(bytes)); }
  assert.deepEqual([got.dataUrl.header, got.dataUrl.chars, isFile(got.dataUrl), isFile(got.dataUrl, 'data:image/'), isFile(got.more[0].other, 'data:image/'), isFile('data:x,'), isFile({})], ['audio/webm;codecs=opus;base64', text.length, true, false, true, true, false]);
  assert.ok(fileOf(text).bytes.equals(fileOf(got.dataUrl).bytes), 'either form');
  // What isn't one is refused by who needs it, in the words for a short one.
  for (const [wrong, short] of [['x'.repeat(MB), 'x'], [`data:${'x'.repeat(MB)}`, 'data:x'], [`data:a/b;base64,\n${'x'.repeat(MB)}`, 'data:a/b;base64,\nx'], [`data:a/b,%${'x'.repeat(MB)}`, 'data:a/b,%x']]) {
    await send('/files', JSON.stringify({ a: wrong }));
    const said = (v) => { try { fileOf(v); return 'fine'; } catch (err) { return err.message; } };
    assert.equal(said(got.a), said(short)); assert.notEqual(said(short), 'fine');
  }
  const plain = `data:text/plain,${'%C3%A4'.repeat(MB / 4)}`; await send('/files', JSON.stringify({ a: plain }));
  assert.ok(fileOf(got.a).bytes.equals(fileOf(plain).bytes));
});

// A file goes from the bytes into its own without becoming a text. Whatever is different about one has to come out as if it had.
test('odd files: the same as a text would give, one after the other', async () => {
  const good = crypto.randomBytes(MB - 1).toString('base64'), head = 'data:image/png;base64,', odd = {
    'one = at the end': good.slice(0, -4) + 'AAA=', 'two': good.slice(0, -4) + 'AA==', 'three': good.slice(0, -4) + 'A===', 'none, but too short': good.slice(0, -2), 'for addresses': good.replaceAll('+', '-').replaceAll('/', '_'),
    'a = in the middle': `${good.slice(0, 4000)}=${good.slice(4001)}`, 'a space': `${good.slice(0, 4000)} ${good.slice(4001)}`, 'a letter of another alphabet': `${good.slice(0, 4000)}ä${good.slice(4001)}`, 'nothing of base64': '?'.repeat(MB), 'a sign at the end': `${good.slice(0, -1)}%`,
  };
  const text = (v) => { try { return [v.header ?? null, sha(fileOf(v).bytes)]; } catch (err) { return err.message; } };
  for (const [what, data] of Object.entries(odd)) { await send('/files', JSON.stringify({ a: head + data })); assert.ok(got.a instanceof SentFile, what); assert.deepEqual([text(got.a)[1], got.a.chars], [text(head + data)[1], (head + data).length], what); }
  // As some other programs write it: with every slash escaped, or a sign written as its number.
  for (const sent of [`{"a":"${(head + good).replaceAll('/', '\\/')}"}`, `{"a":"\\u0064${(head + good).slice(1)}"}`]) { await send('/files', sent); assert.equal(text(got.a)[1], sha(Buffer.from(good, 'base64'))); }
  // Twice the same name: the last one counts, as always in JSON. A name can be as long as a file. And nobody can write a sign of ours.
  const less = head + good.slice(0, 700_000);
  await send('/files', `{"a":"${less}","a":"short","${less}" : 1,"b":["${head + good}",{"c":"${head}AAAA"}]}`);
  assert.deepEqual([got.a, got[less], got.b[0].bytes.length, got.b[1].c], ['short', 1, MB - 1, `${head}AAAA`]);
  for (const broken of [`{"a":"${head + good}"`, `{"a":"${head + good}",}`, `{"a":"${head + good}\n"}`, `"${head + good}"`]) assert.deepEqual(await send('/files', broken), await send('/own', broken));
});

test('where files are expected, two megabytes of other things are too much', async () => {
  const [http1, text] = await send('/files', JSON.stringify({ a: Array(5000).fill('x'.repeat(500)) }));
  assert.deepEqual([http1, JSON.parse(text).code], [413, 'TOO_LARGE']);
});

test('who leaves in the middle keeps nothing waiting', async () => {
  const req = http.request({ port: server.address().port, path: '/large', method: 'POST', headers: { 'content-type': 'application/json', 'content-length': 2 * MB } });
  const closed = new Promise((r) => { req.on('close', r); }); req.on('error', () => {});
  req.write(Buffer.alloc(MB, 32)); setTimeout(() => req.destroy(), 50); await closed;
  assert.equal((await send('/large', long))[0], 200);
  assert.ok(LARGE_FROM < MB);
});
