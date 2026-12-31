// Who may come in at all: only our own page, with a request that no foreign page can
// send, and nothing broken or huge gets further than the door.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
const { PAGE, PASS, base, browser, close, log, player } = await import('./stand.mjs');
test.after(close);

const FOREIGN = ['https://evil.example', 'null', 'http://localhost.evil.example', 'https://www.siddharthfulia.com.evil.example', 'http://www.siddharthfulia.com', 'https://siddharthfulia.com.evil', 'http://localhost:3170.evil.example', 'http://localhost:3170/x', 'file://', ''];
const ROUTES = [['GET', '/counts'], ['POST', '/like'], ['GET', '/me'], ['GET', '/saves'], ['GET', '/results'], ['GET', '/export'], ['POST', '/login'], ['POST', '/join'], ['POST', '/recover'], ['POST', '/logout'], ['POST', '/password'], ['POST', '/code'], ['PATCH', '/me'], ['DELETE', '/me'], ['PUT', '/saves'], ['PUT', '/results']];

test('a foreign page gets nothing, whatever it asks for', async () => {
  const ada = await player();
  for (const origin of [...FOREIGN, null]) for (const [method, path] of ROUTES) {
    const a = await ada.ask(method, `/player${path}`, method === 'GET' ? undefined : {}, { origin });
    assert.deepEqual([a.http, a.code, a.headers.get('access-control-allow-origin'), a.headers.get('access-control-allow-credentials')], [403, 'FORBIDDEN', null, null], `${origin} ${method} ${path}`);
    assert.equal(a.data, null);
  }
  assert.equal(await ada.who(), ada.id, 'and nothing has happened');
});

test('our page is allowed by name, never everybody', async () => {
  const ada = await player();
  for (const [method, path] of ROUTES) {
    const pre = await fetch(`${base}/player${path}`, { method: 'OPTIONS', headers: { origin: PAGE, 'access-control-request-method': method, 'access-control-request-headers': 'content-type,x-player' } });
    assert.deepEqual([pre.status, pre.headers.get('access-control-allow-origin'), pre.headers.get('access-control-allow-credentials')], [204, PAGE, 'true']);
    assert.ok(pre.headers.get('access-control-allow-methods').includes(method)); assert.match(pre.headers.get('access-control-allow-headers'), /X-Player/);
  }
  const a = await ada.get('/me');
  assert.equal(a.headers.get('access-control-allow-origin'), PAGE); assert.match(a.headers.get('vary'), /Origin/);
  for (const origin of FOREIGN) {
    const pre = await fetch(`${base}/player/login`, { method: 'OPTIONS', headers: { origin, 'access-control-request-method': 'POST' } });
    for (const name of ['origin', 'credentials', 'methods', 'headers']) assert.equal(pre.headers.get(`access-control-allow-${name}`), null, origin);
  }
});

test('what a form or a picture on a foreign page could send is refused, even with our name on it', async () => {
  const ada = await player();
  for (const headers of [{ 'x-player': null }, { 'x-player': '0' }, { 'content-type': null }, { 'content-type': 'text/plain' }, { 'content-type': 'application/x-www-form-urlencoded' }, { 'content-type': 'multipart/form-data; boundary=x' }, { 'content-type': 'application/jsonp' }]) {
    assert.equal((await ada.ask('POST', '/player/logout', undefined, { headers, raw: '{}' })).http, 403, JSON.stringify(headers));
    assert.equal((await ada.ask('DELETE', '/player/me', undefined, { headers, raw: JSON.stringify({ password: PASS }) })).http, 403);
  }
  assert.equal(await ada.who(), ada.id);
  assert.equal((await ada.ask('POST', '/player/logout', {}, { headers: { 'content-type': 'application/json; charset=utf-8' } })).http, 200);
});

test('other spellings of the address don\'t lead around the door', async () => {
  const ada = await player();
  for (const spelled of ['/API/player/me', '/api/PLAYER/me', '/api//player/me', '/api/%70layer/me', '/api/player//me', '/api/player/me/', '/api/x/../player/me', '/api/player%2Fme', '//api/player/me', '/api/./player/me']) {
    const res = await fetch(base.slice(0, -4) + spelled, { headers: { origin: 'https://evil.example', cookie: `sid_player=${ada.cookie}`, 'x-real-ip': '10.9.9.9' } }), text = await res.text();
    assert.ok(!text.includes(ada.id), spelled);
  }
});

test('the other routes of the site keep the rules they had', async () => {
  const res = await fetch(`${base}/health`, { headers: { origin: 'https://evil.example' } });
  assert.equal(res.headers.get('access-control-allow-origin'), 'https://evil.example');
  assert.equal(res.headers.get('access-control-allow-credentials'), null, 'and never with a cookie');
});

test('broken, empty and huge requests', async () => {
  const ada = await player();
  const send = (method, path, raw) => ada.ask(method, `/player${path}`, undefined, { raw });
  for (const raw of ['{', '[', 'null', '5', '"text"', '[]', '{}', '{"changes":{}}', '{"changes":[null]}', '{"changes":[[]]}', '{"results":[null]}', '{"results":"x"}', '{"changes":[{"key":{"toString":1},"value":"x","rev":0}]}']) for (const [method, path] of ROUTES.filter(([m, p]) => m !== 'GET' && p !== '/logout')) {
    const a = await send(method, path, raw);
    assert.ok([400, 401].includes(a.http) || (path === '/me' && method === 'PATCH' && a.http === 200) || a.http === 429, `${method} ${path} ${raw}: ${a.http} ${a.text}`);
    assert.doesNotMatch(a.text, /at .*\.js|node_modules|SQLITE/);
  }
  const other = await player(), big = (kb) => JSON.stringify({ id: 'x'.repeat(kb * 1024) });
  for (const [method, path, kb] of [['POST', '/login', 5], ['POST', '/join', 5], ['PATCH', '/me', 5], ['PUT', '/saves', 1600], ['PUT', '/results', 210], ['POST', '/login', 1600]]) {
    const a = await other.ask(method, `/player${path}`, undefined, { raw: big(kb) });
    assert.deepEqual([a.http, a.code, a.headers.get('access-control-allow-origin')], [413, 'TOO_LARGE', PAGE], `${method} ${path}`);
  }
  assert.equal((await ada.get('/nothing')).http, 404);
});

test('nothing large is read for somebody who isn\'t logged in, and nothing at all for an address that asks too often', async () => {
  // Broken JSON: an answer of 400 would mean that it was read.
  const guest = browser(), brackets = '['.repeat(1_400_000);
  for (const cookie of [undefined, 'x'.repeat(43)]) for (const path of ['/saves', '/results']) {
    assert.equal((await guest.ask('PUT', `/player${path}`, undefined, { raw: brackets, cookie })).http, 401, path);
  }
  for (const path of ['/login', '/join', '/recover', '/logout']) {
    assert.deepEqual([(await guest.ask('POST', `/player${path}`, undefined, { raw: '['.repeat(2100) })).http, (await guest.ask('POST', `/player${path}`, undefined, { raw: '['.repeat(2000) })).http], [413, 400], path);
  }
  while ((await guest.get('/me')).http === 200) { /* until it was too often */ }
  assert.equal((await guest.ask('POST', '/player/login', undefined, { raw: '[' })).http, 429);
});

test('a body of nothing but brackets isn\'t taken apart, one with long texts is', async () => {
  const ada = await player(), put = (raw, headers) => ada.ask('PUT', '/player/saves', undefined, { raw, headers }), NOT_READ = 'That request could not be read.';
  const nested = `${'['.repeat(6000)}${']'.repeat(6000)}`, MANY = 60_000, value = JSON.stringify({ text: '[{,"\\'.repeat(4000) });
  for (const body of [nested, `{"changes":[${'[],'.repeat(MANY)}[]]}`, `{"changes":[${'{},'.repeat(MANY)}{}]}`, `{${Array.from({ length: MANY }, (_, i) => `"k${i}":1`).join()}}`, `{"\\"":"\\\\","changes":${nested}}`]) {
    const a = await put(body); assert.deepEqual([a.http, a.message], [400, NOT_READ], body.slice(0, 40));
  }
  const wide = await put(Buffer.from(JSON.stringify({ changes: [{ key: 'codex.tetris.best', value: '1', rev: 0 }] }), 'utf16le'), { 'content-type': 'application/json; charset=utf-16le' });
  assert.deepEqual([wide.http, wide.message], [400, NOT_READ], 'in another encoding the brackets would look different');
  for (const [path, method] of [['/saves', 'PUT'], ['/results', 'PUT'], ['/login', 'POST']]) for (const headers of [{ 'content-type': 'application/json; charset=klingon' }, { 'content-encoding': 'zip' }, { 'content-encoding': 'gzip' }]) {
    const n = log.length, no = await ada.ask(method, `/player${path}`, undefined, { raw: '{}', headers }); assert.deepEqual([no.http, no.message, log.length], [400, NOT_READ, n], `${path} ${JSON.stringify(headers)}`);
  }
  const fine = await put(JSON.stringify({ changes: [{ key: 'codex.tetris.game', value, rev: 0 }] }));
  assert.equal(fine.http, 200); assert.equal((await ada.get('/saves')).data.saves['codex.tetris.game'].value, value);
});

test('whoever logs out while their progress is still on its way saves nothing any more', async () => {
  const ada = await player(), body = JSON.stringify({ changes: [{ key: 'codex.tetris.best', value: '99', rev: 0 }] }), { port, hostname } = new URL(base);
  const answered = new Promise((done, fail) => {
    const req = http.request({ hostname, port, method: 'PUT', path: '/api/player/saves', headers: { origin: PAGE, 'x-real-ip': ada.from, 'content-type': 'application/json', 'x-player': '1', 'content-length': body.length, cookie: `sid_player=${ada.cookie}` } }, (res) => { res.resume(); done(res.statusCode); });
    req.on('error', fail); req.write(body.slice(0, 20));
    setTimeout(async () => { await ada.post('/logout'); req.end(body.slice(20)); }, 80);
  });
  assert.equal(await answered, 401);
  await ada.login(ada.id); assert.deepEqual((await ada.get('/saves')).data.saves, {});
});

// As on the real server. Its own process, since what is allowed is decided when it starts.
test('in production only the real page comes in, over https, and the cookie never travels without it', async (t) => {
  const app = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../app.js')).href;
  for (const [FRONTEND_URL, also] of [['https://www.siddharthfulia.com', null], ['http://localhost:3000', null], ['https://preview.example/', 'https://preview.example']]) {
    const child = spawn(process.execPath, ['--input-type=module', '-e', `const { default: app } = await import(${JSON.stringify(app)}); const s = app.listen(0, '127.0.0.1', () => process.send(s.address().port));`], { stdio: ['ignore', 'ignore', 'inherit', 'ipc'], env: { ...process.env, NODE_ENV: 'production', FRONTEND_URL, CRONS: 'off' } });
    t.after(() => child.kill());
    const port = await new Promise((r) => child.once('message', r)), id = `live${port}`;
    const ask = (method, where, origin, body) => fetch(`http://127.0.0.1:${port}/api/player${where}`, { method, headers: { origin, 'content-type': 'application/json', 'x-player': '1', 'x-real-ip': '10.8.0.1' }, body: body && JSON.stringify(body) });
    for (const origin of ['http://localhost:3000', 'http://localhost:3170', 'http://127.0.0.1:4173', 'http://www.siddharthfulia.com', 'https://siddharthfulia.com', 'http://preview.example', 'null']) {
      const a = await ask('GET', '/me', origin); assert.deepEqual([a.status, a.headers.get('access-control-allow-origin')], [403, null], origin); await a.text();
    }
    for (const origin of ['https://www.siddharthfulia.com', also].filter(Boolean)) assert.equal((await ask('GET', '/me', origin)).status, 200, origin);
    const a = await ask('POST', '/join', 'https://www.siddharthfulia.com', { id, name: 'Ada', password: PASS });
    assert.equal(a.status, 201); assert.match(a.headers.get('set-cookie'), /^sid_player=[\w-]{43}; Max-Age=15552000; Path=\/api; HttpOnly; SameSite=Strict; Secure$/);
    child.kill();
  }
});
