// The guide of all endpoints in Settings knows every route of the accounts, and no
// other: what it says is read by the owner.
import test from 'node:test';
import assert from 'node:assert/strict';
const { close } = await import('./stand.mjs');
const { default: players } = await import('../../routes/player/index.js');
const { default: admin } = await import('../../routes/admin/index.js');
const { API_CATALOG } = await import('../../services/apiCatalog/index.js');
test.after(close);

test('each route has its entry, and each entry its route', () => {
  const routes = [...players.stack, ...admin.stack].filter((l) => /^\/(admin\/players|player)\b/.test(l.route?.path)).flatMap((l) => Object.keys(l.route.methods).map((m) => `${m.toUpperCase()} /api${l.route.path}`));
  const entries = API_CATALOG.filter((e) => /^\/api\/(admin\/players|player)\b/.test(e.endpoint));
  assert.equal(routes.length, 21);
  assert.deepEqual(entries.map((e) => `${e.method} ${e.endpoint}`).sort(), routes.sort());
  for (const e of entries) {
    assert.ok(e.description.endsWith('.') && [e.page].flat().every((p) => p.startsWith('/')) && ['everyone', 'player', 'vault'].includes(e.who), e.endpoint);
    assert.equal(e.who === 'vault', e.endpoint.startsWith('/api/admin/'));
  }
});
