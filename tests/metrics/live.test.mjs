// The live figures of Settings, APIs: what is counted, under which name, and what never gets into them.
process.env.VAULT_PASSWORD = 'only-for-this-test';
process.env.VAULT_JWT_SECRET = 'only-for-this-test-too';
import '../ownFolder.mjs';
import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const { default: app } = await import('../../app.js');
const { counted, forget, live } = await import('../../services/metrics/live.js');
const { countLine } = await import('../../services/metrics/lines.js');
const { API_CATALOG, guide, sectionOf } = await import('../../services/apiCatalog/index.js');
const { endpointOf } = await import('../../services/apiCatalog/names.js');
const { signVaultToken } = await import('../../services/auth/vault.js');

const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
const at = `http://127.0.0.1:${server.address().port}`;
after(() => { server.closeAllConnections(); server.close(); });
beforeEach(forget);

const owner = { headers: { Authorization: `Bearer ${signVaultToken()}` } };
const all = { sections: guide().sections.map((s) => s.id), sectionOf, owner: 'owner' };
const NOON = Date.UTC(2026, 11, 31, 12, 0, 30), MIN = 60_000;
const ask = async (address, how) => { const res = await fetch(at + address, how); await res.arrayBuffer(); return res.status; };
// The answer is counted when the connection to the visitor is done with it, a moment after they have it.
const settled = async (ready) => { for (let i = 0; i < 100; i++) { const now = live(all); if (ready(now)) return now; await new Promise((r) => { setTimeout(r, 10); }); } return live(all); };
const callsOf = (now, endpoint, method = 'GET') => now.endpoints.find((e) => e.endpoint === endpoint && e.method === method)?.calls60 ?? 0;

test('calls, errors and times of the last minute, five and sixty', () => {
  const at = (ago, status, ms) => counted('GET', '/api/health', status, ms, NOON - ago);
  at(61 * MIN, 200, 9999); at(40 * MIN, 404, 100); at(3 * MIN, 200, 20); at(20_000, 500, 30); at(0, 200, 10);
  const now = live(all, NOON), [one] = now.endpoints;
  assert.equal(now.endpoints.length, 1);
  assert.deepEqual([one.calls1, one.calls5, one.calls60, one.errors60, one.avgMs, one.maxMs], [2, 3, 4, 2, 40, 100]);
  assert.equal(one.minutes.length, 60);
  assert.deepEqual([one.minutes[59], one.minutes[56], one.minutes[19]], [2, 1, 1]);
  assert.equal(now.minutes.length, 60);
  assert.deepEqual(now.minutes[59], { at: '2026-12-31T12:00:00.000Z', calls: 2, errors: 1 });
  assert.equal(now.minutes[0].at, '2026-12-31T11:01:00.000Z');
  assert.deepEqual(now.sections.find((s) => s.id === 'site'), { id: 'site', calls1: 2, calls5: 3, calls60: 4, errors60: 2 });
  assert.equal(now.sections.length, all.sections.length);
});

test('what is older than an hour is forgotten, also in the same place of the ring', () => {
  counted('GET', '/api/health', 200, 5, NOON);
  assert.equal(live(all, NOON + 59 * MIN).endpoints[0].calls60, 1);
  assert.equal(live(all, NOON + 60 * MIN).endpoints.length, 0);
  counted('GET', '/api/health', 200, 5, NOON + 60 * MIN);
  assert.equal(live(all, NOON + 60 * MIN).endpoints[0].calls60, 1);
});

test("the owner's own requests are counted in their section, but not as use by visitors", () => {
  counted('GET', '/api/health', 200, 5, NOON);
  for (let i = 0; i < 7; i++) counted('GET', '/api/admin/api-live', 500, 5, NOON);
  const now = live(all, NOON);
  assert.equal(now.sections.find((s) => s.id === 'owner').calls60, 7);
  assert.equal(now.minutes.reduce((n, m) => n + m.calls, 0), 1);
  assert.equal(now.minutes.reduce((n, m) => n + m.errors, 0), 0);
});

test('requests to the running app count under the pattern of their address', async () => {
  assert.equal(await ask('/api/health?token=secret-word'), 200);
  await ask('/api/chess/games/secret-id');
  await ask('/api/qr-saves/secret-id');
  await ask('/api/swarm/chats/secret-id');                                   // turned away before a route was looked for
  await ask('/api/admin/rooms/secret-id', { method: 'DELETE' });             // no key
  await ask('/api/admin/server-stats', owner);
  await ask('/api/secret-place/secret-id');
  await ask('/api/other-secret-place', { method: 'POST' });
  const now = await settled((n) => n.endpoints.reduce((sum, e) => sum + e.calls60, 0) >= 8);
  assert.equal(callsOf(now, '/api/health'), 1);
  assert.equal(callsOf(now, '/api/chess/games/:id'), 1);
  assert.equal(callsOf(now, '/api/qr-saves/:id'), 1);
  assert.equal(callsOf(now, '/api/swarm/chats/:chatId'), 1);
  assert.equal(callsOf(now, '/api/admin/rooms/:id', 'DELETE'), 1);
  assert.equal(callsOf(now, '/api/*', 'ANY'), 2);
  assert.equal(now.sections.find((s) => s.id === 'owner').calls60, 2);
  assert.doesNotMatch(JSON.stringify(now), /secret/);
});

test('routes that are open at their end count by source, the lookups together', () => {
  const asked = (path, originalUrl) => endpointOf({ baseUrl: '/api', route: { path }, originalUrl });
  assert.equal(asked('/proxy/{*endpoint}', '/api/proxy/iss?x=1'), '/api/proxy/iss');
  assert.equal(asked('/proxy/{*endpoint}', '/api/proxy/something/secret'), '/api/proxy/*');
  assert.equal(asked('/nasa/{*endpoint}', '/api/nasa/EPIC/api/natural/date/2024-10-01'), '/api/nasa/EPIC/api/natural/date/:date');
  assert.equal(asked('/nasa/{*endpoint}', '/api/nasa/techtransfer/patent'), '/api/nasa/*');
  assert.equal(asked('/osint/tool/:name/:a/:b', '/api/osint/tool/exchangerate/USD/EUR'), '/api/osint/tool/:name');
  assert.equal(endpointOf({ originalUrl: '/api/osint/tool/ipwho/8.8.8.8' }), '/api/osint/tool/:name');
  assert.equal(endpointOf({ originalUrl: '/api/%00/x' }), '/api/*');
});

test('lines that stay open count when they are asked for, without a time', () => {
  countLine({ url: '/ws/rooms' });
  countLine({ url: '/ws/live-client/secret-id?x=secret' });
  countLine({ url: '/ws/secret' });
  const now = live(all);
  assert.equal(callsOf(now, '/ws/rooms', 'SOCKET'), 1);
  assert.equal(callsOf(now, '/ws/live-client/:sid', 'SOCKET'), 1);
  assert.equal(now.endpoints.length, 2);
  assert.deepEqual([now.endpoints[0].avgMs, now.endpoints[0].maxMs, now.endpoints[0].errors60], [null, null, 0]);
  assert.doesNotMatch(JSON.stringify(now), /secret/);
});

test('names have an end: a flood of new ones goes together', () => {
  for (let i = 0; i < 5000; i++) counted('GET', `/api/made-up/${i}`, 200, 1, NOON);
  const now = live(all, NOON);
  assert.ok(now.endpoints.length <= 601, `${now.endpoints.length} endpoints`);
  assert.equal(callsOf(now, '/api/*', 'ANY'), 4400);
  assert.equal(now.sections.reduce((n, s) => n + s.calls60, 0), 5000);
});

test('the answer stays under 60 KB, also when everything is busy', async () => {
  for (const e of API_CATALOG) for (let m = 0; m < 60; m++) for (let i = 0; i < 12; i++) counted(e.method, e.endpoint, 200, 123, NOON - m * MIN);
  const now = live(all, NOON);
  assert.ok(now.endpoints.length > 300);
  assert.ok(now.endpoints.slice(0, 15).every((e) => e.minutes), 'the busiest keep their minutes');
  forget();
  for (const e of API_CATALOG) for (let m = 0; m < 60; m++) for (let i = 0; i < 12; i++) counted(e.method, e.endpoint, 200, 123, Date.now() - m * MIN);
  const text = await (await fetch(`${at}/api/admin/api-live`, owner)).text();
  assert.ok(Buffer.byteLength(text) < 60 * 1024, `${Buffer.byteLength(text)} bytes`);
});

test('the answer has the fields that were agreed, and no rooms while their process is not there', async () => {
  await ask('/api/health');
  const { data } = await (await fetch(`${at}/api/admin/api-live`, owner)).json();
  assert.deepEqual(Object.keys(data).sort(), ['endpoints', 'minutes', 'now', 'rooms', 'sections', 'since']);
  assert.equal(data.rooms, null);
  assert.ok(Date.parse(data.since) <= Date.parse(data.now));
  const one = data.endpoints.find((e) => e.endpoint === '/api/health');
  assert.deepEqual(Object.keys(one).sort(), ['avgMs', 'calls1', 'calls5', 'calls60', 'endpoint', 'errors60', 'maxMs', 'method', 'minutes']);
});
