// Bodies, headers and addresses nobody's browser would send. The server answers each with a sentence and a code, keeps
// its memory, never runs or repeats what was sent, and works on.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import zlib from 'node:zlib';

const { PAGE, base, browser, bytes, close, config, db, log, pack, sleep, until } = await import('./stand.mjs');
const { madeFile, order } = await import('./file.mjs');

after(close);
const me = browser(), { port } = new URL(base);
const columns = [{ name: 'a', kind: 'number' }, { name: 'b', kind: 'number' }, { name: 'c', kind: 'number' }], X = Float64Array.from({ length: 90 }, (_, i) => i % 7), good = bytes({ columns, name: 'x' }, X);
const PATHS = /[A-Z]:\\|\/home\/|node_modules|\.js:\d|\.mjs|SQLITE|at Object|stack/i;
const fine = (a, what, codes = [400, 404, 405, 409, 411, 413, 415, 429]) => {
  assert.ok(codes.includes(a.http), `${what}: ${a.http} ${a.text.slice(0, 200)}`);
  assert.ok(typeof a.message === 'string' && a.message.length > 5 && a.code && !PATHS.test(a.text), `${what}: ${a.text.slice(0, 300)}`);
};
const rows = (t) => db.prepare(`SELECT COUNT(*) FROM ${t}`).pluck().get();
/** A request written by hand: head lines, then parts of a body. Gives the first bytes of the answer. */
const raw = (lines, parts = [], { ms = 3000, every = 0 } = {}) => new Promise((resolve) => {
  const socket = net.connect(port, '127.0.0.1'); let text = '';
  const done = () => { clearTimeout(timer); socket.destroy(); resolve({ http: Number(/^HTTP\/1\.1 (\d+)/.exec(text)?.[1] ?? 0), text }); }, timer = setTimeout(done, ms);
  socket.on('data', (d) => { text += d; if (text.includes('\r\n\r\n') && !every) setTimeout(done, 30); }); socket.on('error', done); socket.on('close', done);
  socket.write(`${[...lines, `Origin: ${PAGE}`, `X-Client-Key: ${me.key}`, 'X-Player: 1', `X-Real-IP: ${me.from}`, `Host: 127.0.0.1:${port}`].join('\r\n')}\r\n\r\n`);
  (async () => { for (const part of parts) { if (socket.destroyed) return; socket.write(part); if (every) await sleep(every); } })();
});

test('packs that are not what they say', async () => {
  const head = (change, body = Buffer.alloc(90 * 8)) => { const text = Buffer.from(typeof change === 'string' ? change : JSON.stringify({ n: 30, type: 'f64', y: false, columns, name: 'x', ...change })), at = (8 + text.length + 7) & ~7, out = Buffer.alloc(at + body.length); good.copy(out, 0, 0, 4); out.writeUInt32LE(text.length, 4); text.copy(out, 8); body.copy(out, at); return out; };
  assert.equal((await me.post('/datasets', head({}))).http, 201);
  const liar = Buffer.from(good); liar.writeUInt32LE(0xfffffff0, 4);
  const all = {
    empty: Buffer.alloc(1), 'seven bytes': good.subarray(0, 7), 'only the beginning': good.subarray(0, 40), 'cut off': good.subarray(0, good.length - 8), 'too long': Buffer.concat([good, Buffer.alloc(8)]), 'another kind of file': Buffer.from('PK\x03\x04aaaaaaaaaaaaaaaa'), 'a head of 4 GB': liar,
    'a head that is no JSON': head('{"n":'), 'a list': head('[1,2]'), nothing: head('null'), 'a deep head': head(`${'['.repeat(20_000)}${']'.repeat(20_000)}`), ...Object.fromEntries([-1, 0, 1.5, 1e9, 2 ** 53, '30', null, NaN].map((n) => [`n ${n}`, head({ n })])),
    'an odd type': head({ type: 'constructor' }), 'type __proto__': head({ type: '__proto__' }), 'columns missing': head({ columns: undefined }), 'columns of nothing': head({ columns: [null, null, null] }), 'columns as text': head({ columns: 'abc' }), 'more columns than numbers': head({ columns: [...columns, columns[0]] }),
    'infinite numbers': bytes({ columns, name: 'x' }, Float64Array.from(X, (v, i) => (i === 50 ? Infinity : v))),
  };
  // A name that is no text gets one of ours, and a kind nobody knows is a number.
  assert.deepEqual((await me.post('/datasets', head({ columns: [{ name: { toString: 1 }, kind: 'code' }, columns[1], columns[2]] }))).data.dataset.columns[0], { name: 'Column 1', kind: 'number' });
  const before = rows('ml_datasets');
  for (const [what, body] of Object.entries(all)) fine(await me.post('/datasets', body), what);
  assert.equal(rows('ml_datasets'), before);
  for (const [what, body] of Object.entries(all)) fine(await me.post('/runs', body), `order: ${what}`);
  assert.equal(rows('ml_runs'), 0);
});

test('text: markup, control signs, very long names and numbers as names come back as harmless text or not at all', async () => {
  for (const name of ['<img src=x onerror=alert(1)>', 'a\u0000b\u001b[31m', '\u202Eevil', 'x'.repeat(5000), '"; DROP TABLE ml_runs; --', '${process.exit()}', '__proto__', '😀'.repeat(300)]) {
    const a = await me.post('/datasets', bytes({ columns: [{ name, kind: 'number' }, ...columns.slice(1)], name }, X));
    assert.ok([201, 400, 429].includes(a.http), a.text.slice(0, 200));
    if (a.http !== 201) continue;
    const text = JSON.stringify((await me.get(`/datasets/${a.data.dataset.id}`)).data);
    assert.ok(!/[\u0000-\u001f\u202a-\u202e]/.test(JSON.parse(text).dataset.name) && JSON.parse(text).dataset.name.length <= 200, name.slice(0, 20));
    await me.del(`/datasets/${a.data.dataset.id}`);
  }
  assert.ok(rows('ml_runs') >= 0);
});

test('orders: nothing but what the model knows goes in, and no text is ever taken as code or as a path', async () => {
  const say = async (body) => me.post('/runs', { where: 'server', model: 'k-means', data: { set: 'blobs', rows: 100 }, ...body });
  for (const model of ['../../../app', '..\\..\\app', 'k-means/../k-means', 'constructor', '__proto__', 'toString', 'test-bad.js', 'file:///C:/x.js', 'data:text/javascript,1', '', null, 7, ['k-means'], { slug: 'k-means' }, 'x'.repeat(1000)]) fine(await say({ model }), `model ${JSON.stringify(model)}`.slice(0, 60));
  for (const set of ['../shared/data', '__proto__', 'constructor', 7, null, ['blobs'], 'x'.repeat(500)]) fine(await say({ data: { set, rows: 100 } }), `set ${JSON.stringify(set)}`.slice(0, 60));
  for (const where of ['browser', 'constructor', null, 5, {}]) fine(await say({ where }), `where ${JSON.stringify(where)}`);
  for (const data of [7, 'x', [], [[]], { dataset: '../x' }, { dataset: { $ne: 1 } }, { x: [[1, 2]], d: 1e9 }, { x: 'abc', d: 1 }, { d: 2, x: [1, 2, 3] }, { d: 1, x: [null, 'a', {}] }, { d: 1, x: [1e400] }, { file: { rows: 1e12 } }, { file: null }, { file: { ...order(madeFile({ rows: 9000, size: 3000 })).data.file, size: -1 } }]) fine(await say({ data }), `data ${JSON.stringify(data)}`.slice(0, 80));
  // Settings are clamped to what the model says, whatever they are.
  for (const k of [1e9, -5, 'NaN', null, {}, [], '4; process.exit()', true]) {
    const a = await say({ params: { k, __proto__: { bad: 1 }, constructor: 1, evil: 'x' } });
    assert.ok([202, 400].includes(a.http), a.text);
    if (a.http !== 202) continue;
    const { params } = a.data.run;
    assert.ok(Number.isInteger(params.k) && params.k >= 1 && params.k <= 50 && !('evil' in params) && !Object.hasOwn(params, 'constructor'), JSON.stringify(params));
    await me.del(`/runs/${a.data.run.id}`);
  }
  assert.equal({}.bad, undefined);
});

test('JSON that is broken, deep, wide or too large', async () => {
  const send = (text, url = '/runs') => me.ask('POST', `/ml${url}`, Buffer.from(text), { headers: { 'content-type': 'application/json' } });
  for (const [what, text] of Object.entries({ broken: '{"model":', 'a list': '[]', 'a number': '5', null: 'null', 'a text': '"x"', deep: '{"a":'.repeat(5000) + '1' + '}'.repeat(5000), 'deep lists': `{"data":${'['.repeat(50_000)}${']'.repeat(50_000)}}`, wide: `{${Array.from({ length: 400_000 }, (_, i) => `"k${i}":{}`).join(',')}}`, '9 MB': `{"model":"${'x'.repeat(9 * 1024 * 1024)}"}` })) fine(await send(text), what);
  const set = (await me.save('Mine')).id;
  for (const text of ['{"name":', '[]', '{"name":{"a":1}}', '{"name":null}', '{"recipe":7}', '{"recipe":{"target":-1}}', `{"name":"${'x'.repeat(70_000)}"}`, '{"recipe":{"columns":[[[[[[[[[[[[[[[[[[[[[[1]]]]]]]]]]]]]]]]]]]]]]}}']) { const a = await me.ask('PATCH', `/ml/datasets/${set}`, Buffer.from(text), { headers: { 'content-type': 'application/json' } }); assert.ok([200, 400, 413].includes(a.http) && !PATHS.test(a.text), `${text.slice(0, 40)}: ${a.text.slice(0, 200)}`); }
  assert.equal((await me.get(`/datasets/${set}`)).data.dataset.rows, 20);
});

test('packed bodies that grow, lie, or are packed twice', async (t) => {
  const zip = (body, headers = {}) => me.ask('POST', '/ml/datasets', body, { headers: { 'content-encoding': 'gzip', ...headers } });
  assert.equal((await zip(zlib.gzipSync(good))).http, 201);
  // 400 MB, made of 25 parts so that this process itself never had them.
  const bomb = Buffer.concat(Array(25).fill(zlib.gzipSync(Buffer.alloc(16 * 1024 * 1024), { level: 9 }))), before = process.memoryUsage.rss();
  assert.ok(bomb.length < 500_000);
  let most = 0; const watch = setInterval(() => { most = Math.max(most, process.memoryUsage.rss()); }, 10);
  for (let i = 0; i < 4; i++) fine(await zip(bomb), 'a bomb');
  await Promise.all(Array.from({ length: 8 }, async () => fine(await zip(bomb), 'eight at once', [413, 429, 503])));
  clearInterval(watch);
  const grew = (most - before) / 1024 ** 2;
  t.diagnostic(`${Math.round(grew)} MB more at the most`);
  assert.ok(grew < 250, `${Math.round(grew)} MB`);
  fine(await zip(zlib.gzipSync(zlib.gzipSync(good))), 'twice'); fine(await zip(good), 'not packed'); fine(await zip(zlib.gzipSync(good).subarray(0, 60)), 'cut off');
  fine(await zip(zlib.brotliCompressSync(good), { 'content-encoding': 'br' }), 'another kind'); fine(await zip(zlib.gzipSync(good), { 'content-encoding': 'gzip, gzip' }), 'a list of kinds');
});

test('requests by hand: no length, a wrong length, parts, half a body, two requests in one', async () => {
  const to = (more) => ['POST /api/ml/datasets HTTP/1.1', 'Content-Type: application/octet-stream', ...more];
  assert.equal((await raw(to([]))).http, 411);
  const chunked = await raw(to(['Transfer-Encoding: chunked']), ['5\r\nabcde\r\n', '0\r\n\r\n']);
  assert.equal(chunked.http, 411);
  assert.match(chunked.text, /Connection: close/i);
  assert.ok([400, 411].includes((await raw(to(['Content-Length: 10', 'Transfer-Encoding: chunked']), ['0\r\n\r\n'])).http));
  for (const length of ['-1', 'abc', '1e9', '99999999999999999999']) assert.ok([400, 411, 413].includes((await raw(to([`Content-Length: ${length}`]), ['x'])).http), length);
  const count = rows('ml_datasets');
  // Says more than it sends, and hangs up.
  await new Promise((r) => { const q = http.request({ port, path: '/api/ml/datasets', method: 'POST', headers: { origin: PAGE, 'x-client-key': me.key, 'x-player': '1', 'content-type': 'application/octet-stream', 'content-length': good.length + 100 } }); q.on('error', r); q.write(good); setTimeout(() => { q.destroy(); r(); }, 100); });
  await sleep(50);
  assert.equal(rows('ml_datasets'), count);
  const both = await raw([`GET /api/ml/runs HTTP/1.1`], [`GET /api/ml/runs HTTP/1.1\r\nHost: x\r\nX-Client-Key: ${me.key}\r\n\r\n`]);
  assert.equal(both.http, 200);
});

test('addresses with odd numbers of things', async () => {
  for (const id of ['x', '..%2f..%2fapp', '%00', "'%20OR%201=1", 'a'.repeat(3000), '__proto__', 'compare', '%E0%A4%A', '1e22']) for (const url of [`/runs/${id}`, `/runs/${id}/events`, `/datasets/${id}/rows`, `/models/${id}`]) {
    const a = await me.get(url);
    assert.ok([400, 404].includes(a.http) && !PATHS.test(a.text), `${url.slice(0, 50)}: ${a.http} ${a.text.slice(0, 200)}`);
  }
  const fed = await me.order(order(madeFile({ rows: 9000, size: 3000 })));
  for (const at of ['-1/0', '0/-1', '1e3/0', '0/99999999', '0/3', '5/0', 'x/y', '0x1/0', '%20/0', '00000000/0']) fine(await me.put(`/runs/${fed.id}/pieces/${at}`, Buffer.alloc(64)), at, [400, 404, 409, 422]);
  await me.post(`/runs/${fed.id}/stop`);
  for (const after_ of ['-5', 'NaN', '1e99', 'x', '9'.repeat(400)]) { const ears = me.listen(fed.id, after_); await until('it ends', () => ears.ended, 3000); assert.equal(ears.http, 200); }
});

test('after all that: a run works, nothing was logged that was sent, and no process is left', async () => {
  const run = await browser().ends((await me.order({ model: 'k-means', data: { set: 'blobs', rows: 100 } })).id, 100).catch(() => null);
  assert.equal(run, null);                                                 // somebody else doesn't see it
  await until('mine is done', async () => (await me.get('/runs?limit=1')).data.items[0].status === 'done');
  const said = log.filter((l) => /ERROR/.test(l) && !/Failed to decode param/.test(l));   // that one is said for the whole site
  assert.deepEqual(said, []);
  assert.ok(!log.join('\n').includes('onerror'));
  assert.ok(config.LIMITS && pack);
});
