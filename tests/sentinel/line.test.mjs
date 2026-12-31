// The line on which a page watches a session: whoever has the id looks on, and only the
// browser that made the session and the owner send commands to the PC over it.

import '../ownFolder.mjs';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { WebSocket } from 'ws';

Object.assign(process.env, { SENTINEL_WS_TOKEN: 'test-token', VAULT_JWT_SECRET: 'a test session secret' });
const { closeRelay, initSentinelRelay } = await import('../../services/sentinel/relay.js');
const { createSession, getSession } = await import('../../services/sentinel/store.js');
const { ownerHash } = await import('../../services/auth/clientKey.js');
const { signVaultToken } = await import('../../services/auth/vault.js');

const key = 'k1'.repeat(24); const vault = `?vault=${signVaultToken()}`;
let server, pc;
const got = [];   // what reaches the PC
const line = async (path) => {
  const ws = new WebSocket(`ws://127.0.0.1:${server.address().port}${path}`); const heard = [];
  ws.on('message', (data) => heard.push(JSON.parse(data)));
  await new Promise((done, fail) => { ws.once('open', done); ws.once('error', fail); });
  return { ws, heard, say: (msg) => ws.send(JSON.stringify(msg)), end: () => ws.close() };
};
const until = async (is, what) => { for (let n = 0; n < 200; n += 1) { if (is()) return; await new Promise((done) => setTimeout(done, 10)); } assert.fail(what); };
/** Everything sent before has arrived when the PC's own words come back. */
const settled = async (client, sid) => { const before = client.heard.length; pc.say({ t: 'log', sid, msg: 'here' }); await until(() => client.heard.length > before, 'nothing heard'); };

before(async () => {
  server = http.createServer(); initSentinelRelay(server);
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  pc = await line('/ws/live-worker?token=test-token'); pc.ws.on('message', (data) => got.push(JSON.parse(data)));
});
after(async () => { closeRelay(); await new Promise((done) => server.close(done)); });

test('whoever has the id looks on, and what they send stops at the server', async () => {
  const { id: sid } = createSession({ mode: 'upload', maker: ownerHash('sentinel', key) });
  for (const more of ['', `?k=${'x'.repeat(48)}`, '?k=short', '?vault=nonsense']) {
    const eve = await line(`/ws/live-client/${sid}${more}`);
    eve.say({ t: 'stop' }); eve.say({ t: 'start' });
    await until(() => eve.heard.filter((m) => m.t === 'error').length === 2, 'no answer'); await settled(eve, sid);
    assert.deepEqual(eve.heard.map((m) => m.t), ['worker_status', 'error', 'error', 'log'], more);
    assert.equal(eve.heard[1].message, 'Only the browser that made this session can control it.');
    eve.end();
  }
  assert.deepEqual(got, []); assert.equal(getSession(sid).status, 'created');
});

test('the browser that made it and the owner send commands, for this session only', async () => {
  const { id: sid } = createSession({ mode: 'upload', maker: ownerHash('sentinel', key) });
  for (const more of [`?k=${key}`, vault]) {
    const me = await line(`/ws/live-client/${sid}${more}`); got.length = 0;
    me.say({ t: 'stop', sid: 'another' }); await until(() => got.length === 1, 'nothing reached the PC');
    assert.deepEqual(got, [{ t: 'stop', sid }]); me.end();
  }
});

test('the live camera and the sessions of the vault hear only the owner', async () => {
  for (const { id: sid } of [createSession({ mode: 'live', maker: ownerHash('sentinel', key) }), createSession({ mode: 'upload', vault: true, maker: ownerHash('sentinel', key) })]) {
    got.length = 0;
    const me = await line(`/ws/live-client/${sid}?k=${key}`); me.say({ t: 'start' }); await until(() => me.heard.some((m) => m.t === 'error'), 'no answer'); me.end();
    const owner = await line(`/ws/live-client/${sid}${vault}`); owner.say({ t: 'start' }); await until(() => got.length === 1, 'nothing reached the PC'); owner.end();
    assert.deepEqual([got[0].t, got[0].sid], ['start', sid]);
  }
});
