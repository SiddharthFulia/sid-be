// Two processes, one of them after the other: a deploy, a crash of either side, a
// process that hangs, and visitors who come in the wrong moment. The API must not
// notice any of it.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { pauseAfter } from '../../services/rooms/handover.js';
import live from './games/test-live.js';
import { newKey, ticketFrom } from './client.mjs';
import { freePort, sleep, startServer, twoIn } from './server.mjs';

const lives = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const fileOf = (S) => path.join(S.cwd, 'data/rooms-running.json');
const health = async (S) => { const from = performance.now(); assert.ok((await fetch(`${S.root}/api/health`)).ok); return performance.now() - from; };
/** What a visitor gets: 101, a status, the code of an error; or that nobody ever answers. */
const statusOf = (S, options) => Promise.race([
  S.player(options).then((p) => { p.kill(); return 101; }, (err) => err.status || err.code || err.message),
  sleep(20_000).then(() => 'no answer'),
]);

/** Two players in a match, with something in its state to recognise it by. */
async function playing(S) {
  const { a, b } = await (await twoIn(S)).begun();
  a.input(live, { dir: 1, b: 1 });
  await b.until(() => b.state(live).x[0] > 2 && b.state(live).points[0] === 1);
  return { a, b, code: a.room.id, was: b.state(live) };
}
/** Both come back to the same match, further on than it was. */
async function goesOn(S, { a, b, code, was }) {
  const again = [];
  for (const p of [a, b]) {
    const q = await S.until('a player comes back', () => S.player({ name: p === a ? 'Ada' : 'Ben', key: p.key }));
    q.send('join', { code, seat: p.token });
    await q.until(() => q.picture);
    again.push(q);
  }
  const [c, d] = again;
  assert.deepEqual([c.seat, d.seat, c.room.id, c.room.key, c.room.round], [0, 1, code, a.last('room').key, 1]);
  assert.equal(c.room.status, 'countdown');
  assert.ok(c.state(live).n >= was.n && c.state(live).points[0] === 1);
  await Promise.all(again.map((p) => p.until(() => p.playing && p.begin.at - p.now() < 0, 10_000)));
  const x = d.state(live).x[0];
  c.input(live, { dir: 1 });
  await d.until(() => d.state(live).x[0] > x + 1);
  for (const p of again) p.kill();
}

test('a deploy: everybody gets the signal at once, and the match goes on afterwards', async () => {
  const S = await startServer();
  try {
    const match = await playing(S), pid = S.pid(), from = Date.now();
    S.api.signal();
    const [ended, first, second] = await Promise.all([S.api.ended, match.a.gone(), match.b.gone()]);
    assert.equal(ended, 0);
    assert.ok(Date.now() - from < 3000, `${Date.now() - from} ms with players connected`);
    assert.deepEqual([first.code, second.code], [1012, 1012]);
    assert.ok(!lives(pid), 'the rooms ended before the API');
    assert.ok(fs.existsSync(fileOf(S)));
    assert.deepEqual(fs.readdirSync(path.join(S.cwd, 'data')).filter((f) => f.endsWith('.tmp') || f === 'rooms.pid'), []);
    assert.equal(S.log.split('rooms written down').length, 2, 'once, although two reasons came together');
    assert.ok(!/next one starts/.test(S.log), 'no new rooms while the API ends');
    await S.start();
    await S.ready(2);
    assert.ok(!fs.existsSync(fileOf(S)));
    await goesOn(S, match);
  } finally { await S.stop(); }
});

test('the API is killed hard: the rooms notice, write themselves down and end', async () => {
  const S = await startServer({ env: { TEST_LIKE_LINUX: '1' } });
  try {
    const match = await playing(S), pid = S.pid();
    S.api.kill('SIGKILL');
    await S.api.ended;
    // PM2 starts the next API at once. Its rooms wait until the old ones have written the file.
    const next = S.start();
    await S.until('the rooms end', () => !lives(pid), 5000);
    assert.equal((await match.a.gone()).code, 1012);
    await next;
    await S.ready(2);
    await goesOn(S, match);
  } finally { await S.stop(); }
});

test('the rooms crash again and again: 503 at once, later and later starts, and an API that does not care', async () => {
  const S = await startServer();
  try {
    const { a, b } = await playing(S);
    assert.equal(await statusOf(S), 101);
    for (const [i, wait] of [1, 2, 4].entries()) {
      const from = Date.now();
      S.endRooms();
      if (!i) await Promise.all([a.gone(), b.gone()]);
      await S.until('the API knows', () => S.log.includes(`the next one starts in ${wait} s`));
      const asked = performance.now();
      assert.equal(await statusOf(S), 503);
      assert.ok(performance.now() - asked < 500);
      await health(S);
      await S.ready(i + 2);
      assert.ok(Date.now() - from >= wait * 1000);
    }
    assert.equal(await statusOf(S), 101);
    // Visitors and crashes in the same moment.
    const crowd = Array.from({ length: 80 }, async (_, i) => { await sleep(i); return statusOf(S); });
    await sleep(20);
    S.endRooms();
    const got = await Promise.all(crowd);
    assert.ok(got.every((s) => [101, 503, 'ECONNRESET'].includes(s)), [...new Set(got)].join());
    await health(S);
    assert.doesNotMatch(S.log, /uncaught|unhandled|ERR_IPC/i);
    assert.equal(S.api.exitCode, null);
    const from = Date.now();
    S.api.signal();
    assert.equal(await S.api.ended, 0);
    assert.ok(Date.now() - from < 3000);
  } finally { await S.stop(); }
});

test('however often they fall, the next ones start within 15 s, and one that lived for a minute begins anew', () => {
  const falls = (lives, pause = 0) => lives.map((lived) => (pause = pauseAfter(lived, pause)) / 1000);
  assert.deepEqual(falls([500, 500, 500, 500, 500, 500, 500]), [1, 2, 4, 8, 15, 15, 15]);
  assert.deepEqual(falls([500, 500, 20_000, 59_000, 61_000, 500]), [1, 2, 4, 8, 1, 2]);
});

test('too much memory: the rooms write themselves down, and the match goes on in the next process', async () => {
  const S = await startServer();
  try {
    const match = await playing(S);
    S.api.swell();
    const [first] = await Promise.all([match.a.gone(20_000), match.b.gone(20_000)]);
    assert.equal(first.code, 1012);
    assert.match(S.log, /1024 MB of memory, 1 rooms written down/);
    await S.ready(2);
    await goesOn(S, match);
    await health(S);
  } finally { await S.stop(); }
});

test('a rooms process that hangs is ended, and the next one works', async () => {
  const S = await startServer();
  try {
    const { a, b } = await twoIn(S, 'test-live', { options: { trouble: 'hang' } });
    await a.until(() => a.room.status === 'countdown');
    await S.until('the API notices', () => /does not answer any more/.test(S.log), 90_000);
    await Promise.all([a, b].map((p) => p.gone(30_000)));
    await health(S);
    await S.ready(2);
    assert.equal(await statusOf(S), 101);
  } finally { await S.stop(); }
});

test('a rooms process that gets very little time is alive, and is left alone', async () => {
  const S = await startServer({ env: { TEST_NO_TIME: '1' } });
  try {
    const pid = S.pid();
    await sleep(26_000);
    assert.doesNotMatch(S.log, /does not answer any more/);
    assert.ok(S.pid() === pid && lives(pid));
    await health(S);
  } finally { await S.stop(); }
});

test('a rooms process that never gets ready is replaced', async () => {
  const S = await startServer({ env: { TEST_STUCK_START: path.resolve('stuck-start') } });      // waits until the rooms are ready
  try {
    assert.match(S.log, /does not get ready/);
    assert.equal(await statusOf(S), 101);
    await health(S);
  } finally { await S.stop(); }
});

test('at the door: origin, size, ways that are not ours, and a first message in the same packet', async () => {
  const S = await startServer({ env: { SENTINEL_WS_TOKEN: 'worker', FRONTEND_URL: 'https://example.org' } });
  try {
    assert.equal(await statusOf(S, { origin: 'https://example.com' }), 403);
    assert.equal(await statusOf(S, { origin: null }), 403);
    assert.equal(await statusOf(S, { origin: 'https://example.org.evil.com' }), 403);
    assert.equal(await statusOf(S, { origin: 'https://example.org' }), 101);
    assert.equal(await statusOf(S, { origin: 'https://www.example.org' }), 101);
    assert.equal(await statusOf(S, { headers: { cookie: 'x'.repeat(9000) } }), 431);

    const talk = (text, ms = 700) => new Promise((done) => { let got = ''; const s = net.connect(S.port, '127.0.0.1', () => s.write(text)); s.on('data', (d) => { got += d.toString('latin1'); }); s.on('error', () => {}); s.on('close', () => done(got)); setTimeout(() => s.destroy(), ms); });
    const upgrade = (way, more = '') => `GET ${way} HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ${Buffer.alloc(16, 7).toString('base64')}\r\nOrigin: https://example.org\r\n${more}\r\n`;
    assert.match(await talk(upgrade('/ws/other')), /^HTTP\/1\.1 404 /);
    assert.match(await talk(upgrade('/ws/live-worker?token=wrong')), /^HTTP\/1\.1 401 /);
    assert.match(await talk(upgrade('/ws/live-worker?token=worker')), /^HTTP\/1\.1 101 /);
    assert.match(await talk(upgrade('/ws/rooms').replace('version: 13', 'version: 9').replace('Version: 13', 'Version: 9')), /^HTTP\/1\.1 4\d\d /);
    // hello right behind the request, before the answer came
    const hello = Buffer.from(JSON.stringify({ t: 'hello', p: 1, key: newKey(), name: 'Early', games: {} }));
    const frame = Buffer.concat([Buffer.from([0x81, 0x80 | 126, hello.length >> 8, hello.length & 255, 0, 0, 0, 0]), hello]);
    const said = await talk(Buffer.concat([Buffer.from(upgrade('/ws/rooms')), frame]));
    assert.match(said, /^HTTP\/1\.1 101 /);
    assert.match(said, /"t":"welcome".*"name":"Early"/);

    // More than the ceiling at once: some have to wait, nobody hangs, the API stays quick.
    const tickets = []; for (let i = 0; i < 700; i++) tickets.push(await ticketFrom(S.ws, `198.18.${i >> 8}.${i & 255}`));
    const many = await Promise.all(tickets.map((ticket) => statusOf(S, { origin: 'https://example.org', ticket })));
    const count = Object.groupBy(many, String);
    assert.ok(count['503']?.length > 100 && count['101']?.length > 100, JSON.stringify(Object.fromEntries(Object.entries(count).map(([k, v]) => [k, v.length]))));
    await health(S);
    const { data } = await (await fetch(`${S.root}/api/stats`)).json();
    assert.deepEqual(Object.keys(data.rooms), ['rooms', 'players', 'live', 'inLive', 'playing', 'connections', 'memory', 'full', 'late50', 'late99', 'longest', 'load', 'thinking', 'rate']);
  } finally { await S.stop(); }
});

test('an address that only looks like that of the rooms is answered as well, and a line that breaks off harms nobody', async () => {
  const S = await startServer({ env: { SENTINEL_WS_TOKEN: 'worker' } });
  try {
    const ask = (way, then) => new Promise((done) => {
      let got = '';
      const s = net.connect(S.port, '127.0.0.1', () => { s.write(`GET ${way} HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ${Buffer.alloc(16, 7).toString('base64')}\r\nOrigin: http://localhost:3000\r\n\r\n`); then?.(s); });
      s.on('data', (d) => { got += d.toString('latin1'); });
      s.on('error', () => {});
      s.on('close', () => done(got.split('\r\n', 1)[0] || 'closed'));
      setTimeout(() => { done(got.split('\r\n', 1)[0] || 'no answer'); s.destroy(); }, 3000);
    });
    const alike = ['/ws/./rooms', '/ws/x/../rooms', '/ws/%2e/rooms', '/ws/rooms#x', '//h/ws/rooms', '/ws\\rooms', '/ws/rooms/', '/WS/rooms', '/ws/rooms;x'];
    assert.deepEqual(await Promise.all(alike.map((way) => ask(way))), alike.map(() => 'HTTP/1.1 404 Not Found'));
    assert.match(await ask('/ws/rooms?from=here'), /^HTTP\/1\.1 101 /);
    // They reset the line at once, or a moment later.
    for (const wait of [0, 5, 60]) await Promise.all([...alike, '/ws/rooms', '/ws/other', '/ws/live-worker?token=wrong', 'http://[', '/ws/live-client/x'].map((way) => ask(way, (s) => setTimeout(() => s.resetAndDestroy(), wait))));
    await sleep(300);
    assert.equal(S.api.exitCode, null, S.log.slice(-600));
    await health(S);
  } finally { await S.stop(); }
});

test('two hundred who ask for such an address and never hang up do not hold up a stop', async () => {
  const S = await startServer();
  const lines = await Promise.all(Array.from({ length: 200 }, (_, i) => new Promise((done, fail) => {
    const s = net.connect({ port: S.port, host: '127.0.0.1', allowHalfOpen: true }, () => { s.write(`GET ${['/ws/./rooms', '/ws/x/../rooms', '/ws/rooms#x', '//h/ws/rooms'][i % 4]} HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n`); done(s); });
    s.once('error', fail);
  })));
  for (const s of lines) s.on('error', () => {});
  try {
    await sleep(1500);
    const from = performance.now();
    S.api.signal();
    assert.equal(await S.api.ended, 0, S.log.slice(-600));
    assert.ok(performance.now() - from < 6000, `${Math.round(performance.now() - from)} ms`);
    assert.match(S.log, /The server has ended after/);
  } finally { for (const s of lines) s.destroy(); await S.stop(); }
});

test('who tries again and again while the rooms are not there has nothing used up for it', async () => {
  const S = await startServer({ env: { ROOMS: 'off' } });
  try {
    const got = [];
    for (let i = 0; i < 30; i++) got.push(await statusOf(S, { ip: '203.0.113.9' }));
    assert.deepEqual([...new Set(got)], [503]);
  } finally { await S.stop(); }
});

test('one address that knocks without end keeps nobody else out', async () => {
  const S = await startServer();
  try {
    let on = true;
    const flood = [], ip = '203.0.113.9';
    const lane = async () => { while (on) flood.push(await statusOf(S, { ip })); };
    const lanes = Array.from({ length: 60 }, lane);
    await S.until('the flood', () => flood.length > 400);
    const others = [];
    for (let i = 0; i < 40; i++) others.push(await statusOf(S));
    on = false;
    await Promise.all(lanes);
    const count = (list) => Object.fromEntries(Object.entries(Object.groupBy(list, String)).map(([k, v]) => [k, v.length]));
    assert.deepEqual(count(others), { 101: 40 }, `the flood got ${JSON.stringify(count(flood))}`);
    assert.ok(count(flood)['429'] > 300, JSON.stringify(count(flood)));
    // A little later that address may come again as well.
    await sleep(1500);
    assert.equal(await statusOf(S, { ip }), 101);
  } finally { await S.stop(); }
});

test('while the API is busy, nothing a visitor says gets lost between the two processes', async () => {
  const S = await startServer({ env: { TEST_BUSY_API: '1' } });
  try {
    const all = await Promise.all(Array.from({ length: 5 }, () => S.player()));
    assert.deepEqual(all.map((p) => p.last('welcome')?.t || p.closed), Array(5).fill('welcome'));
    for (const p of all) p.kill();
  } finally { await S.stop(); }
});

test('the own port: the same doors there, and rooms that do without it while somebody else has it', async () => {
  const port = await freePort();
  const other = net.createServer().listen(port, '127.0.0.1');
  const S = await startServer({ env: { ROOMS_PORT: String(port) } });
  try {
    await S.until('it says so', () => S.log.includes(`port ${port}: EADDRINUSE`));
    assert.equal(await statusOf(S), 101);
    await sleep(6000);
    assert.equal(S.log.split(`port ${port}: EADDRINUSE`).length, 2, 'once, not with every try');
    other.close();
    const { connect } = await import('./client.mjs');
    const direct = (o) => connect(`ws://127.0.0.1:${port}`, o).then((p) => { p.kill(); return p.welcome.t; }, (err) => err.status || err.code);
    await S.until('it has the port now', async () => (await direct({})) === 'welcome', 15_000);
    assert.equal(await direct({ origin: 'https://example.com' }), 403);
  } finally { other.close(); await S.stop(); }
});
