// Streams with much to tell, and readers that are slow, stop reading or come back. None of them may harm the server.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

process.env.ML_STILL_MS = '2500';
const { PAGE, base, browser, close, lanes, log, second, sleep, tables, until } = await import('./stand.mjs');
after(close);
const { port } = new URL(base), MB = 1024 * 1024;
// Linux takes 4 MB of a connection into buffers of its own, and more when it is read. Somebody who doesn't read is only seen when more than that waits for him.
const MUCH = 200;
process.on('uncaughtException', (err) => { process.exitCode = 1; console.error(err); throw err; });

/** A finished run with a diary of `n` events of `size` bytes. */
async function heavy(me, n = 38, size = 100_000) {
  const run = await me.ends((await me.slow({ steps: 1 })).id), { p } = tables();
  p.dropProgress.run({ id: run.id, upTo: 1e9, many: 1000 });
  const end = p.events.all({ id: run.id, after: 0, limit: 100 }).at(-1), body = JSON.stringify({ step: 1, views: { matrix: { rows: 'x'.repeat(size) } } });
  tables().own.prepare('DELETE FROM events WHERE id = ? AND seq = ?').run(run.id, end.seq);
  for (let i = 0; i < n; i++) p.addEvent.run({ id: run.id, seq: end.seq + i, at: 1, type: 'run.progress', body });
  p.addEvent.run({ id: run.id, seq: end.seq + n, at: 1, type: 'run.done', body: end.body });
  return { id: run.id, first: end.seq, last: end.seq + n };
}
/** Opens a stream and never reads from it. */
const silent = (me, id, at = port) => new Promise((resolve, reject) => { const q = http.get({ port: at, path: `/api/ml/runs/${id}/events`, headers: { origin: PAGE, 'x-client-key': me.key, 'x-real-ip': me.from } }, (res) => { res.pause(); res.on('error', () => {}); resolve({ res, end: () => q.destroy() }); }); q.on('error', reject); });

test('a run with 4 MB of events is opened again: all of them come, once and in order, in one go', async () => {
  const me = browser(), { id, first, last } = await heavy(me);
  for (let i = 0; i < 3; i++) {
    const ears = me.listen(id); await ears.done;
    assert.equal(ears.error, undefined);
    assert.deepEqual(ears.events.map((e) => e.seq).filter((s) => s >= first), Array.from({ length: last - first + 1 }, (_, k) => first + k));
    assert.equal(ears.events.at(-1).type, 'run.done');
  }
});
test('a slow reader gets all of it too, without being cut off', async () => {
  const me = browser(), { id, last } = await heavy(me), { res } = await silent(me, id);
  let text = ''; for (let quiet = 0; !res.readableEnded && quiet < 200;) { const part = res.read(64 * 1024) ?? res.read(); if (part) { text += part; quiet = 0; } else quiet += 1; await sleep(4); }
  assert.ok(text.includes(`id: ${last}\n`), `${Math.round(text.length / MB)} MB`);
});
test('200 readers who never read cost little memory, the server answers, and their places are free when they go', async () => {
  // In a process of its own, where the memory of the readers doesn't count.
  const server = await second(), at = new URL(server.base).port, me = browser({ base: server.base }), people = Array.from({ length: 20 }, () => browser()), { id } = await me.ends((await me.slow({ steps: 1 })).id);
  await server.in(`const all = tables().p.events.all({ id: '${id}', after: 0, limit: 100 }), end = all.at(-1); tables().own.prepare('DELETE FROM events WHERE id = ? AND seq = ?').run('${id}', end.seq);
    for (let i = 0; i < ${MUCH}; i++) tables().p.addEvent.run({ id: '${id}', seq: end.seq + i, at: 1, type: 'run.progress', body: JSON.stringify({ step: 1, views: { m: 'x'.repeat(100000) } }) }); tables().p.addEvent.run({ id: '${id}', seq: end.seq + ${MUCH}, at: 1, type: 'run.done', body: end.body });`);
  const rss = () => server.in('return process.memoryUsage.rss()'), before = await rss();
  const all = await Promise.all(Array.from({ length: 200 }, (_, i) => silent({ key: me.key, from: people[i % 20].from }, id, at)));
  await sleep(300);
  const grew = (await rss() - before) / MB, t = performance.now();
  assert.equal((await me.get('/status')).http, 200);
  assert.ok(performance.now() - t < 500);
  assert.ok(grew < 250, `${Math.round(grew)} MB for 200 streams`);
  me.from = people[0].from;
  for (let i = 0; i < 2; i++) all.push(await silent(me, id, at));
  const full = await me.get(`/runs/${id}/events`);
  assert.deepEqual([full.http, full.code], [429, 'RATE_MINUTE']);
  for (const one of all) one.end();
  await until('a place is free', async () => { const ears = me.listen(id); await ears.done; return ears.http === 200; }, 5000);
  await server.stop();
});
test('live: somebody who stops reading is cut off after a while and the run goes on, for the others as well', async () => {
  const me = browser(), { id } = await me.slow({ steps: 1800, ms: 5 }), dead = await silent(me, id), ears = me.listen(id);
  await me.runs(id);
  const { diary } = lanes.server.jobs[0], { note, openNow, say } = await import('../../services/ml/stream.js');
  for (let i = 0; i < 38; i++) { note(diary, 'run.progress', { step: 0, views: { m: { rows: 'x'.repeat(100_000) } } }); if (i % 8 === 7) await sleep(20); }
  // What is only told is not kept for him, so it fills nothing but the connection.
  for (let i = 0; i < MUCH; i++) { say(id, 'run.feed', { want: [], x: 'x'.repeat(100_000) }); await sleep(2); }
  await until('the run works on', async () => (await me.run(id)).step > 0);
  await until('the silent one is cut off', () => openNow() === 1, 6000);
  await ears.done;
  assert.equal(ears.events.at(-1).type, 'run.done');
  assert.deepEqual(ears.events.filter((e) => e.seq).map((e) => e.seq), Array.from({ length: ears.events.at(-1).seq }, (_, i) => i + 1));
  assert.equal((await me.run(id)).status, 'done');
  dead.end();
});
test('the account is deleted or the run goes to one while an old diary is read: the stream ends, nothing else happens', async () => {
  const me = browser(), { id } = await heavy(me, MUCH), slow = await silent(me, id);
  await me.del(`/runs/${id}`);
  await until('it ends', () => { slow.res.read(); return slow.res.destroyed || slow.res.readableEnded; }, 5000);
  const two = await heavy(me, MUCH), again = await silent(me, two.id);
  await me.join('ivy');
  await until('it ends', () => { again.res.read(); return again.res.destroyed || again.res.readableEnded; }, 5000);
  assert.equal((await browser().get('/status')).http, 200);
  assert.deepEqual(log.filter((l) => /ERROR/.test(l)), []);
});
