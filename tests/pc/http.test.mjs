// The whole way, over HTTP: the owner presses, the PC gets the order, its word ends the job. And everybody
// who is not the PC or the owner stays outside.
process.env.GPU_WORKER_TOKEN = 'the-secret-of-the-pc';
process.env.VAULT_PASSWORD = 'only-for-this-test';
process.env.VAULT_JWT_SECRET = 'only-for-this-test-too';
import '../ownFolder.mjs';
import { test, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { careKey } from './careKey.mjs';
import { fakePc } from './fakePc.mjs';

const TOKEN = process.env.GPU_WORKER_TOKEN;
const { default: app } = await import('../../app.js');
const { pc } = await import('../../services/pc/index.js');
const { signVaultToken } = await import('../../services/auth/vault.js');
const server = http.createServer(app);
await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
const port = server.address().port, at = `http://127.0.0.1:${port}`;
after(() => { pc.close(); server.closeAllConnections(); server.close(); });
const owner = { authorization: `Bearer ${signVaultToken()}` };
const key = await careKey(at, owner, process.env.VAULT_PASSWORD);
const press = async (body, headers = { ...owner, 'x-care-key': key }) => {
  const res = await fetch(`${at}/api/admin/care/pc`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { ...(await res.json()), status: res.status };
};
const view = async () => (await (await fetch(`${at}/api/admin/care/pc`, { headers: owner })).json()).data;
const me = fakePc(at, TOKEN);
beforeEach(() => me.say());
const idle = async (it, ms = 150) => Promise.race([it, new Promise((r) => setTimeout(() => r('waits'), ms))]);

test('the owner presses, the PC hears it within a moment, and its word ends the job', async () => {
  const waits = me.ask();
  assert.equal(await idle(waits), 'waits');
  const began = performance.now();
  const { status, data } = await press({ do: 'stop', program: 'learning', mode: 'normal', path: '../../x', command: 'del' });
  assert.equal(status, 202);
  const answer = await waits;
  assert.ok(performance.now() - began < 1000);
  assert.deepEqual([answer.status, answer.ask, answer.orders.length], [200, answer.asked, 1]);
  const [order] = answer.orders;
  assert.deepEqual(Object.keys(order).sort(), ['do', 'mode', 'n', 'program', 'until'], 'nothing else of what was sent goes to the PC');
  assert.ok(order.until - answer.now > 55_000 && order.until - answer.now <= 60_000);
  assert.equal((await view()).programs.find((p) => p.name === 'learning').job, data.job.id);
  await me.step(order, 'done');
  assert.equal((await view()).programs.find((p) => p.name === 'learning').job, null);
  assert.equal(await idle(me.ask()), 'waits', 'once is once');
});

test('without the secret of the PC nobody gets an order or can say what runs there', async () => {
  const tries = [{}, { authorization: 'Bearer ' }, { authorization: 'Bearer wrong' }, { authorization: `Basic ${TOKEN}` }, owner];
  for (const headers of tries) {
    assert.equal((await fetch(`${at}/api/gpu-worker/orders?after=0&token=${TOKEN}`, { headers: { 'x-watcher': me.id, ...headers } })).status, 401);
    assert.equal((await fetch(`${at}/api/gpu-worker/state`, { method: 'POST', headers: { 'x-watcher': me.id, 'content-type': 'application/json', ...headers }, body: JSON.stringify({ watcher: false, programs: [] }) })).status, 401);
  }
  assert.equal((await view()).programs[0].state, 'running');
});

test('without the login nobody sees it, and without the second key nobody presses', async () => {
  for (const headers of [{}, { authorization: `Bearer ${TOKEN}` }]) {
    assert.equal((await fetch(`${at}/api/admin/care/pc`, { headers })).status, 401);
    assert.equal((await press({ do: 'stop', program: 'learning' }, { ...headers, 'x-care-key': key })).status, 401);
  }
  for (const headers of [owner, { ...owner, 'x-care-key': 'wrong' }]) {
    const no = await press({ do: 'stop', program: 'learning' }, headers);
    assert.deepEqual([no.status, no.code], [403, 'CARE_KEY']);
  }
  assert.equal(await idle(me.ask()), 'waits', 'nothing of it went out');
});

test('a wrong request is a calm no', async () => {
  const get = (query, more = {}) => fetch(`${at}/api/gpu-worker/orders${query}`, { headers: { ...me.headers, ...more } });
  for (const query of ['?after=-1', '?after=x', '?after=1e9', '?after=1&after=2', `?after=${'9'.repeat(40)}`]) assert.equal((await get(query)).status, 400, query);
  for (const more of [{ 'x-watcher': '' }, { 'x-watcher': 'me' }, { 'x-watcher': 'A'.repeat(32) }, { 'x-watcher': 'a'.repeat(65) }, { 'x-ask': '-1' }, { 'x-ask': 'x' }]) assert.equal((await get('?after=0', more)).status, 400, JSON.stringify(more));
  assert.equal((await press({ do: 'format', program: 'learning' })).status, 400);
  const post = (body, type = 'application/json') => fetch(`${at}/api/gpu-worker/state`, { method: 'POST', headers: { ...me.headers, 'content-type': type }, body });
  assert.equal((await post('{')).status, 400);
  assert.equal((await post(JSON.stringify({ programs: 'x'.repeat(40_000) }))).status, 413);
  assert.equal((await post(`{"programs":${'['.repeat(2000)}${']'.repeat(2000)}}`)).status, 400);
  assert.equal((await post('programs=all', 'application/x-www-form-urlencoded')).status, 200, 'a form is an empty state, and no fault');
});

test('a second window takes over, the first one hears that', async () => {
  const mine = me.ask(), other = fakePc(at, TOKEN);
  assert.equal(await idle(mine), 'waits');
  assert.equal((await other.say()).status, 200);
  assert.deepEqual((await mine).orders, []);
  const no = await me.ask();
  assert.deepEqual([no.status, no.code], [409, 'OTHER_WATCHER']);
  assert.equal((await me.say()).status, 409);
  await press({ do: 'start', program: 'sound' });
  const { orders } = await other.ask();
  assert.equal(orders.length, 1);
  await other.step(orders[0], 'done');
  await other.say({ bye: true });
  assert.equal((await view()).on, false);
  assert.equal((await other.ask()).code, 'OTHER_WATCHER', 'a request that comes in after the goodbye');
  assert.equal((await view()).on, false);
});

test('the connection is cut while the order is on its way: the same window gets it again', async () => {
  // A raw connection that says it is there and then reads nothing of the answer.
  const socket = net.connect(port, '127.0.0.1');
  await new Promise((r) => socket.once('connect', r));
  socket.pause();
  socket.write(`GET /api/gpu-worker/orders?after=0 HTTP/1.1\r\nHost: a\r\n${Object.entries(me.headers).map(([k, v]) => `${k}: ${v}\r\n`).join('')}\r\n`);
  await new Promise((r) => setTimeout(r, 100));
  const { data } = await press({ do: 'restart', program: 'downloads' });
  socket.destroy();
  const { orders } = await me.ask();
  assert.deepEqual(orders.map((o) => [o.do, o.program]), [['restart', 'downloads']]);
  assert.equal(await idle(me.ask()), 'waits');
  await me.step(orders[0], 'done');
  assert.equal((await view()).programs.find((p) => p.name === 'downloads').job, null);
  assert.ok(data.job.id);
});

test('a PC that hangs up and asks again all the time leaves nothing behind', async () => {
  for (let i = 0; i < 200; i += 1) {
    const stop = new AbortController(), it = me.ask({ signal: stop.signal, lost: true }).catch(() => null);
    setTimeout(() => stop.abort(), 1);
    await it;
  }
  await press({ do: 'start', program: 'comfyui' });
  const { orders } = await me.ask();
  assert.equal(orders.length, 1);
  await me.step(orders[0], 'failed');
});

test('a thousand presses in a moment: one order, and a calm no to the rest', async () => {
  const answers = [];
  await Promise.all(Array.from({ length: 50 }, async () => { for (let i = 0; i < 20; i += 1) answers.push(await press({ do: 'start', program: 'sentinel' })); }));
  const count = (status) => answers.filter((a) => a.status === status).length;
  assert.equal(count(202), 1);
  assert.equal(count(409) + count(429), 999);
  const { orders } = await me.ask();
  assert.equal(orders.length, 1);
  await me.step(orders[0], 'done');
});

test('neither the token nor an id of the PC shows anywhere', async () => {
  const said = JSON.stringify([await view(), await press({ do: 'start', program: 'nothing' })]);
  assert.ok(!said.includes(TOKEN) && !said.includes(me.id));
  const guide = JSON.stringify(await (await fetch(`${at}/api/api-catalog`)).json());
  assert.doesNotMatch(guide, /gpu-worker\/(orders|state|logs)|admin\/(care|pc)/);
});

// ── The lines of the programs ──
const lines = async (body, headers = me.headers) => {
  const res = await fetch(`${at}/api/gpu-worker/logs`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  return { ...(await res.json()), status: res.status };
};
/** A page that looks: everything it got as text, and a way to wait for a piece of it. */
async function look(query = '', headers = { ...owner, 'x-care-key': key }) {
  const stop = new AbortController(), res = await fetch(`${at}/api/admin/pc/logs${query}`, { headers, signal: stop.signal });
  const page = { status: res.status, type: res.headers.get('content-type'), text: '', ended: false, leave: () => stop.abort() };
  if (!page.type.startsWith('text/event-stream')) return { ...(await res.json()), ...page };
  (async () => { const decode = new TextDecoder(); for await (const part of res.body) page.text += decode.decode(part, { stream: true }); page.ended = true; })().catch(() => {});
  page.until = async (piece) => { for (let i = 0; i < 300; i += 1) { if (page.text.includes(piece)) return true; await new Promise((ok) => setTimeout(ok, 10)); } throw new Error(`${piece} did not come: ${page.text}`); };
  return page;
}

test('the owner looks: the PC hears it within a moment, its lines come through, and it is over when the page is gone', async () => {
  me.headers['x-can'] = 'logs script more';
  await me.say();
  const waits = me.ask();
  assert.equal(await idle(waits), 'waits');
  const began = performance.now(), page = await look();
  const { watch, orders } = await waits;
  assert.ok(performance.now() - began < 1000);
  assert.deepEqual([page.status, page.type, orders], [200, 'text/event-stream; charset=utf-8', []]);
  await page.until('"watching":false,"can":true,"listens":"script"');
  const said = await lines({ watch: watch.id, i: 1, more: false, skipped: {}, lines: [{ n: 7, at: 1_800_000_000, program: 'sound', level: 'warn', text: 'a\n\nevent: gone\ndata: {}' }] });
  assert.deepEqual([said.status, said.data.watch.id], [200, watch.id]);
  await page.until('"level":"warn"');
  assert.match(page.text, /^retry: 2000\n\nevent: state\n/);
  assert.doesNotMatch(page.text, /^event: gone/m, 'a line can not become an event');
  assert.ok(!page.text.includes(TOKEN) && !page.text.includes(me.id));
  page.leave();
  for (let i = 0; i < 100 && (await lines({ watch: watch.id, i: 2 + i, lines: [] })).data?.watch; i += 1) await new Promise((ok) => setTimeout(ok, 150));
  assert.equal((await lines({ watch: watch.id, i: 500, lines: [] })).data.watch, null);
});

test('only the owner with the second key looks, and only the PC sends', async () => {
  for (const [headers, status, code] of [[{}, 401], [{ 'x-care-key': key }, 401], [{ authorization: `Bearer ${TOKEN}`, 'x-care-key': key }, 401], [owner, 403, 'CARE_KEY'], [{ ...owner, 'x-care-key': 'x' }, 403, 'CARE_KEY']]) {
    const no = await look('', headers);
    assert.equal(no.status, status);
    if (code) assert.equal(no.code, code);
  }
  for (const query of ['?program=cmd', '?program=all&program=sound', '?after=-1', '?after=1e3', '?after=1&after=2', `?after=${'9'.repeat(16)}`]) assert.equal((await look(query)).status, 400, query);
  for (const headers of [{ 'x-watcher': me.id }, { ...me.headers, authorization: 'Bearer wrong' }, { 'x-watcher': me.id, ...owner }]) assert.equal((await lines({ lines: [] }, headers)).status, 401);
  assert.equal((await lines({ lines: 'x'.repeat(70_000) })).status, 413);
  assert.equal((await lines(`{"lines":${'['.repeat(500)}${']'.repeat(500)}}`)).status, 400);
  assert.equal((await lines({ lines: [] }, { ...me.headers, 'x-watcher': 'me' })).status, 400);
});

test('three pages look, the fourth hears why not, and when this server ends all of them end', async () => {
  const pages = [await look('?program=sound'), await look('?program=script&after=5'), await look()];
  const no = await look();
  assert.deepEqual([no.status, no.code, no.retryAfterMs > 0], [429, 'TOO_MANY_OPEN', true]);
  pages[0].leave();
  let again = null;
  for (let i = 0; i < 50 && again?.status !== 200; i += 1) { again = await look(); await new Promise((ok) => setTimeout(ok, 20)); }
  assert.equal(again.status, 200);
  pc.close();
  for (let i = 0; i < 100 && ![pages[1], pages[2], again].every((p) => p.ended); i += 1) await new Promise((ok) => setTimeout(ok, 20));
  assert.deepEqual([pages[1], pages[2], again].map((p) => p.ended), [true, true, true]);
});
