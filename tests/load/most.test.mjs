// What nobody here decides the size of: answers from elsewhere, and the files in the tables the owner looks at.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { NODE_ENV: 'test', CRONS: 'off', ROOMS: 'off', VAULT_PASSWORD: 'a test password', VAULT_JWT_SECRET: 'a test session secret' });
const { atMost } = await import('../../helpers/atMost.js');
const MB = 1024 * 1024;

test('an answer without an end is given up, and the other side told', async () => {
  let sent = 0, stopped = false;
  const endless = new Response(new ReadableStream({ pull(c) { sent += 1; if (sent > 100) return c.close(); return c.enqueue(new Uint8Array(MB / 4)); }, cancel() { stopped = true; } }));
  await assert.rejects(atMost(endless, 2 * MB), /more than 2 MB/);
  assert.ok(stopped && sent < 12, `${sent} pieces`);
  assert.equal(Buffer.from(await atMost(new Response('ä whole answer'), 15)).toString(), 'ä whole answer');
  await assert.rejects(atMost(new Response('ä whole answer'), 14));
  assert.equal((await atMost(new Response(null), 10)).length, 0);
});

test('a page of large files is read one file at a time', async () => {
  const { runSelect } = await import('../../services/admin/dbExplorer.js');
  const { owning } = await import('../../services/database/threads.js');
  const files = (many, bytes) => runSelect(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${many}) SELECT i, zeroblob(${bytes}) AS file FROM n`);
  const { rows } = await files(60, 20_000_000);         // 1.2 GB together, and the thread may have 512 MB
  assert.equal(rows.length, 60);
  assert.ok(rows.every((r, i) => r.i === i + 1 && r.file.kind === 'blob' && r.file.bytes === 20_000_000));
  assert.equal((await files(300, 10)).rows.length, 200, 'never more than 200');
  owning.end();
});

test('a large city is in memory once, however many people open it', async () => {
  const { gzipSync } = await import('node:zlib');
  const { default: app } = await import('../../app.js');
  const { db } = await import('../../services/aiVideo/db.js');
  const { cities } = await import('../../services/cityGraphs/threads.js');
  const { heldAnswers } = await import('../../helpers/together.js');
  const json = JSON.stringify({ nodes: Array.from({ length: 200_000 }, (_, i) => [i, 12.9 + i / 1e6, 77.5 + i / 1e6]), edges: [] }), packed = gzipSync(json), now = Date.now();
  db.prepare('INSERT INTO city_graphs (slug, name, bbox, center_lat, center_lng, graph, node_count, edge_count, fetched_at, bytes, updated_at) VALUES (?, ?, ?, 1, 1, ?, 200000, 0, ?, ?, ?)').run('bangalore', 'Bangalore', '1,1,2,2', packed, now, packed.length, now);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((on) => { server.once('listening', on); });
  const open = (path, options) => fetch(`http://127.0.0.1:${server.address().port}/api/city-graphs/bangalore${path}`, options);
  try {
    await (await open('/meta')).text();
    for (const [path, whole] of [['', (t) => JSON.stringify(JSON.parse(t).data.graph) === json], ['/graph.json.gz', (t) => t === json]]) {
      const from = cities.no;
      const texts = await Promise.all(Array.from({ length: 12 }, async () => (await open(path)).text()));
      assert.ok(texts.every(whole), path);
      assert.ok(cities.no - from <= 4, `${cities.no - from} times for 12 people`);
      // Two leave at once, one stays: he still gets all of it.
      const left = new AbortController(), stays = open(path), leave = [open(path, { signal: left.signal }), open(path, { signal: left.signal })];
      setTimeout(() => left.abort(), 5);
      await Promise.allSettled(leave.map(async (r) => (await r).text()));
      assert.ok(whole(await (await stays).text()));
      for (let i = 0; i < 50 && heldAnswers(); i++) await new Promise((on) => { setTimeout(on, 20); });
      assert.equal(heldAnswers(), 0, 'nothing is kept');
    }
  } finally { server.closeAllConnections(); server.close(); cities.end(); }
});

test('the same thing is fetched once, and again when that failed', async () => {
  const { once } = await import('../../helpers/together.js');
  let made = 0;
  const make = async () => { made += 1; await new Promise((on) => { setTimeout(on, 20); }); if (made === 1) throw new Error('no luck'); return made; };
  const all = await Promise.allSettled([once('a', make), once('a', make)]);
  assert.deepEqual(all.map((r) => r.status), ['rejected', 'rejected']);
  assert.deepEqual(await Promise.all([once('a', make), once('a', make), once('b', async () => 'b')]), [2, 2, 'b']);
});

test('a shared answer is given up when the last one has left, not before', async () => {
  const { EventEmitter } = await import('node:events');
  const { heldAnswers, shared } = await import('../../helpers/together.js');
  const person = () => Object.assign(new EventEmitter(), { req: { socket: { destroyed: false } } });
  const [a, b, c] = [person(), person(), person()], signals = [];
  let done;
  const make = (signal) => { signals.push(signal); return new Promise((on) => { done = on; }); };
  const all = [shared(a, 'x', make), shared(b, 'x', make)];
  a.emit('close');
  assert.equal(signals[0].aborted, false, 'b still waits');
  all.push(shared(c, 'x', make));
  done('whole');
  assert.deepEqual([await Promise.all(all), signals.length], [['whole', 'whole', 'whole'], 1]);
  b.emit('close');
  assert.deepEqual([heldAnswers(), signals[0].aborted], [1, false], 'c is still being sent his');
  c.emit('close');
  assert.deepEqual([heldAnswers(), signals[0].aborted], [0, true]);
  const late = person(); late.req.socket.destroyed = true;
  await assert.rejects(shared(late, 'x', make), { code: 'GONE' });
  await assert.rejects(shared(person(), 'y', async () => { throw new Error('no luck'); }), /no luck/);
  assert.equal(heldAnswers(), 0);
});
