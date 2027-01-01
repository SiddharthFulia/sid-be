// The catalogue (services/apiCatalog) against the running app. A new route needs a new
// entry there, in the file of its section; nothing has to be changed here.
process.env.VAULT_PASSWORD = 'only-for-this-test';
process.env.VAULT_JWT_SECRET = 'only-for-this-test-too';
process.env.GPU_WORKER_TOKEN = 'the-secret-of-the-pc';
import '../ownFolder.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { default: app } = await import('../../app.js');
const { default: routes } = await import('../../routes/index.js');
const { API_CATALOG, guide } = await import('../../services/apiCatalog/index.js');
const { entryFor, theOne } = await import('../../services/apiCatalog/names.js');
const { OWN_NAMES } = await import('../../services/nasa.js');
const { signVaultToken } = await import('../../services/auth/vault.js');
const { initSentinelRelay } = await import('../../services/sentinel/relay.js');

const server = http.createServer(app);
initSentinelRelay(server);
await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
const at = `http://127.0.0.1:${server.address().port}`;
after(() => { server.closeAllConnections(); server.close(); });

const owner = { headers: { Authorization: `Bearer ${signVaultToken()}` } };
const { sections, entries, flow } = guide();
const nameOf = (e) => `${e.method} ${e.endpoint}`;
const requests = entries.filter((e) => e.method !== 'SOCKET');

// Every route Express knows, with the names of what stands before its handler.
const found = [];
(function walk(router, start) {
  for (const layer of router.stack) {
    if (layer.route) {
      for (const p of [layer.route.path].flat()) for (const method of Object.keys(layer.route.methods)) {
        found.push({ name: `${method.toUpperCase()} ${theOne(`/api${start}${p}`.replace(/\{\*\w+\}/, '*'))}`, guards: layer.route.stack.map((l) => l.name) });
      }
    } else if (layer.handle.stack) {
      walk(layer.handle, start + (['/swarm', '/editor', '/toolbox'].find((p) => layer.match(p) && !layer.match('/other')) || ''));
    }
  }
})(routes, '');
const real = new Set(found.map((r) => r.name));
// GET /api/proxy/iss is answered by the route GET /api/proxy/*.
const open = [...real].filter((name) => name.endsWith('*')).map((name) => name.slice(0, -1));

test('every route has an entry', () => {
  assert.ok(real.size > 300, `only ${real.size} routes found, the search is broken`);
  const has = new Set(entries.map(nameOf));
  assert.deepEqual([...real].filter((name) => !has.has(name)).sort(), [], 'write an entry in services/apiCatalog/ for these');
});

test('every entry has a route', () => {
  const none = requests.map(nameOf).filter((name) => !real.has(name) && !open.some((start) => name.startsWith(start)));
  assert.deepEqual(none, [], 'these are not there any more, or their address is written differently');
});

test('what is behind the open ends is there by name', () => {
  const has = new Set(entries.map((e) => e.endpoint));
  const own = OWN_NAMES.map((name) => (name.startsWith('proxy/') ? `/api/${name}` : `/api/nasa/${name}`));
  assert.deepEqual(own.filter((address) => !has.has(address)), [], 'services/nasa.js answers these');
  assert.deepEqual([...has].filter((a) => a.startsWith('/api/proxy/') && !a.endsWith('*') && !own.includes(a)), [], 'services/nasa.js does not know these');
});

test('where an order can be sent again with its key, the guide says so, and the key is read before the limit counts', () => {
  const takes = found.filter((r) => r.guards.includes('orderKey')), said = entries.filter((e) => e.params.some((p) => p.name === 'Idempotency-Key')).map(nameOf);
  assert.deepEqual(takes.map((r) => r.name).sort(), said.sort()); assert.equal(takes.length, 24);
  for (const { name, guards } of takes) { const at = guards.indexOf('orderKey'), limit = guards.findIndex((g) => g === 'countVisitor' || g === 'limitAssist'); assert.ok(limit < 0 || at < limit, name); }
});

test('no address stands there twice, but for the lookups that share one', () => {
  const seen = new Set(), twice = [];
  for (const e of entries) { const name = `${nameOf(e)} ${e.tool_name || ''}`; if (seen.has(name)) twice.push(name); seen.add(name); }
  assert.deepEqual(twice, []);
});

test('the lines that stay open are there, and no others', async () => {
  // Express doesn't know them, so their names come out of the source.
  const root = fileURLToPath(new URL('../../', import.meta.url)), said = new Set();
  for (const dir of ['services', 'routes', 'controllers']) {
    for (const file of fs.readdirSync(path.join(root, dir), { recursive: true })) {
      if (!file.endsWith('.js') || file.includes('apiCatalog')) continue;
      const source = fs.readFileSync(path.join(root, dir, file), 'utf8').replace(/^\s*(\/\/|\*).*$/gm, '');
      for (const [, name] of source.matchAll(/\\?\/ws\\?\/([a-z][\w-]*)/g)) said.add(name);
    }
  }
  const lines = entries.filter((e) => e.method === 'SOCKET').map((e) => e.endpoint);
  assert.deepEqual(lines.map((l) => l.split('/')[2]).sort(), [...said].sort());

  // And the relay of the camera answers its three; the rooms answer theirs in tests/rooms.
  const knock = (address) => new Promise((done, fail) => {
    const req = http.request(`${at}${address}`, { headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==' } });
    req.on('response', (res) => { res.resume(); done(res.statusCode); });
    req.on('upgrade', (res, socket) => { socket.destroy(); done(res.statusCode); });
    req.on('error', fail).end();
  });
  assert.equal(await knock('/ws/nothing'), 404);
  for (const line of lines.filter((l) => l.startsWith('/ws/live-'))) assert.notEqual(await knock(line.replace(/:\w+/, 'x')), 404, line);
});

test('every entry is whole', () => {
  const ids = new Set(sections.map((s) => s.id));
  const isAddress = (p) => typeof p === 'string' && /^\/\S*$/.test(p) && !p.startsWith('/api');
  const wrong = [];
  for (const e of entries) {
    const no = (what) => wrong.push(`${nameOf(e)} ${e.tool_name || ''}: ${what}`);
    if (!ids.has(e.section)) no(`no section ${e.section}`);
    if (!/^[A-Z][^\n]{8,}[.!?]$/.test(e.what || '')) no('`what` should be one or two whole sentences');
    if (e.page !== null && !(Array.isArray(e.page) ? e.page.length && e.page.every(isAddress) : isAddress(e.page))) no('`page` is an address, a list of addresses or null');
    if (e.page === null && e.who === 'everyone' && !/no page (calls|needs) it/i.test(e.what)) no('no page: then `what` has to say so');
    if (!['everyone', 'vault', 'worker', 'player'].includes(e.who)) no(`who is ${e.who}?`);
    for (const key of ['limit', 'service']) if (e[key] !== null && !(typeof e[key] === 'string' && e[key].trim())) no(`\`${key}\` is a text or null`);
    // The older fields
    for (const key of ['category', 'subcategory', 'description']) if (typeof e[key] !== 'string' || !e[key]) no(`${key} is missing`);
    if (e.auth_required !== { vault: 'vault', worker: 'worker-token' }[e.who] && e.auth_required !== false) no('auth_required');
    if (!Array.isArray(e.params) || !Array.isArray(e.tags) || !Number.isFinite(e.cache_ttl_sec)) no('params, tags or cache_ttl_sec');
    if (!('upstream' in e) || !('upstream_name' in e) || !('rate_limit' in e)) no('an older field is missing');
    if (typeof e.example_url !== 'string') no('example_url is missing');
    else if (!e.endpoint.endsWith('*') && entryFor(e.example_url.split('?')[0]) !== e.endpoint) no(`its example is another address: ${e.example_url}`);
    if (/undefined|NaN|\[object|Infinity/.test(JSON.stringify(e))) no('a number or name is missing in a sentence');
  }
  assert.deepEqual(wrong, []);
});

// The search of the page shows entries one by one, without the ones above and below.
test('every sentence can be understood alone', () => {
  const leans = /^(The same|It|They|This|These|Those|That|Else)\b|\b(one of them|such an? order|these orders)\b/;
  // `service` may name who does the work, the sentences say what it is.
  const names = /Cloudinary|Cobalt|ZSky|Telegram|RabbitMQ|CloudAMQP/;
  const wrong = [], seen = new Map();
  for (const e of entries) {
    const name = e.tool_name || nameOf(e), said = `${e.what} ${e.limit || ''}`;
    if (leans.test(e.what)) wrong.push(`${name} needs its neighbour: ${e.what}`);
    if (names.test(said)) wrong.push(`${name} names a service: ${said}`);
    // It can be read as "the owner gets nothing".
    if (/none for the owner/.test(said)) wrong.push(`${name}: say "no limit for the owner"`);
    if (seen.has(e.what)) wrong.push(`${name} says the same as ${seen.get(e.what)}`);
    seen.set(e.what, name);
  }
  assert.deepEqual(wrong, []);
});

// Also what comes from elsewhere, as the hints of the lookups do: this looks at whole answers.
test('no text of the guide holds a long dash', async () => {
  for (const address of ['/api/admin/api-guide', '/api/api-catalog']) {
    const text = await (await fetch(at + address, owner)).text();
    assert.deepEqual(text.match(/"[^"]*[\u2012-\u2015][^"]*"/g) || [], [], address);
  }
});

test('the sections and the way of a match', () => {
  assert.ok(sections.length >= 12 && sections.length <= 18, `${sections.length} sections`);
  assert.equal(new Set(sections.map((s) => s.id)).size, sections.length);
  assert.deepEqual(sections.map((s) => s.order), sections.map((_, i) => i + 1));
  for (const s of sections) {
    assert.ok(s.title && /\.$/.test(s.about), s.id);
    assert.ok(entries.some((e) => e.section === s.id), `nothing in ${s.id}`);
  }
  assert.deepEqual(flow.map((f) => f.id), ['ticket', 'line', 'input', 'steps', 'pictures', 'saved']);
  for (const f of flow) assert.ok(f.title && f.text && Number.isFinite(f.number) && f.unit, f.id);
  assert.ok(entries.some((e) => e.section === 'people' && e.endpoint === '/ws/rooms'));
});

test('who may call it is what the guards say', async () => {
  const who = new Map(requests.map((e) => [nameOf(e), e.who]));
  for (const { name, guards } of found) {
    const locked = guards.some((g) => g === 'requireVault' || g === 'authForAgent');
    assert.equal(who.get(name) === 'vault', locked, name);
  }
  // The PC's secret is checked inside the handlers, so each one is asked without it.
  const forPc = requests.filter((e) => e.who === 'worker');
  assert.ok(forPc.length > 20);
  for (const e of forPc) {
    const res = await fetch(at + e.endpoint.replace(/:\w+/g, 'x'), { method: e.method, ...(e.method !== 'GET' && { headers: { 'Content-Type': 'application/json' }, body: '{}' }) });
    await res.arrayBuffer();
    assert.ok([401, 403].includes(res.status), `${nameOf(e)} answers ${res.status} without the secret`);
  }
  for (const e of requests) if (e.endpoint.startsWith('/api/gpu-worker/')) assert.equal(e.who, 'worker', nameOf(e));
});

test('the public list only names what every visitor may call', async () => {
  const res = await fetch(`${at}/api/api-catalog`);
  assert.equal(res.status, 200);
  const list = await res.json();
  assert.equal(list.total, list.entries.length);
  assert.ok(list.total > 150);
  const allowed = new Set(requests.filter((e) => e.who === 'everyone').map(nameOf));
  for (const e of list.entries) {
    assert.ok(allowed.has(nameOf(e)), nameOf(e));
    assert.doesNotMatch(e.endpoint, /^\/ws\/|^\/api\/(admin|gpu-worker|sentinel|agents)\b/, nameOf(e));
    for (const key of ['who', 'section', 'what', 'page', 'limit', 'service']) assert.ok(!(key in e), `${nameOf(e)} tells ${key}`);
    assert.equal(e.auth_required, false, nameOf(e));
    for (const key of ['endpoint', 'method', 'category', 'subcategory', 'description', 'upstream', 'upstream_name', 'rate_limit', 'cache_ttl_sec', 'params', 'example_url', 'tags']) assert.ok(key in e, `${nameOf(e)} lost ${key}`);
  }
  assert.equal(Object.values(list.countByCategory).reduce((a, b) => a + b, 0), list.total);
  const some = await (await fetch(`${at}/api/api-catalog?category=osint`)).json();
  assert.ok(some.total > 30 && some.entries.every((e) => e.category === 'osint'));
});

test('the guide is only for the owner', async () => {
  for (const address of ['/api/admin/api-guide', '/api/admin/api-live']) {
    assert.equal((await fetch(at + address)).status, 401, address);
    assert.equal((await fetch(at + address, { headers: { Authorization: 'Bearer made.up.key' } })).status, 401, address);
  }
  const { data } = await (await fetch(`${at}/api/admin/api-guide`, owner)).json();
  assert.deepEqual(Object.keys(data).sort(), ['entries', 'flow', 'sections']);
  assert.equal(data.entries.length, entries.length);
});

test('no key and no address of a person stands in the guide', () => {
  const text = JSON.stringify(guide());
  assert.doesNotMatch(text, /gsk_|eyJ[\w-]{10}|Bearer |api_key=|token=|only-for-this-test|the-secret-of-the-pc/);
  assert.doesNotMatch(text.replaceAll('8.8.8.8', ''), /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);
});
