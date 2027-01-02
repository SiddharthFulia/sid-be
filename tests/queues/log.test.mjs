// The log of an order: what its visitor reads while it waits, and who else may read it (services/queues/README.md).
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { person, sleep, stand, vault } from './stand.mjs';

let s, people = 500;
before(async () => { s = await stand('log', { consumer: false }); await s.until('the queues', () => s.broker.queues.has('ml_queue')); }, { timeout: 90_000 });
after(() => s?.close());
const head = (n) => ({ 'x-real-ip': `203.0.113.${n % 250}`, 'x-client-key': person(n) });
const mesh = async (n = ++people) => { const r = await s.call('POST', '/api/mesh/generate', { prompt: 'a boat', model: 'shap-e' }, head(n)); assert.equal(r.code, 200, r.text); return r.data.jobId; };
const claim = async (jobId, worker) => (await s.pc('POST', '/claim', { queue: 'mesh_queue', jobId, worker })).data;
const log = (id, who = head(people), more = '', queue = 'mesh') => s.call('GET', `/api/orders/${queue}/${id}/log${more}`, undefined, who);
const steps = (r) => r.data.lines.map((l) => l.step);

test('from the order to the end, in the same step as it happens', async () => {
  const first = await mesh(), id = await mesh(), who = head(people);
  let r = await log(id, who); assert.equal(r.code, 200, r.text);
  assert.deepEqual([r.data.state, r.data.end, steps(r)], ['queued', false, ['received', 'line']]); assert.ok(r.data.lines[1].before >= 1);
  await claim(first, 'w0'); assert.equal((await log(id, who)).data.lines[1].before, r.data.lines[1].before - 1, 'one less is before it');
  const a = await claim(id, 'w1'); assert.deepEqual(steps(await log(id, who)), ['received', 'line', 'taken']);
  for (let i = 1; i <= 30; i++) await s.pc('POST', '/mesh-progress', { jobId: id, attempt: a.attempt, message: `Shaping ${i}/30`, step: i, total: 30 });
  r = await log(id, who); assert.deepEqual(steps(r), ['received', 'line', 'taken', 'work'], 'it counts up in one line'); assert.deepEqual([r.data.lines[3].say, r.data.lines[3].part], ['Shaping 30/30', 1]);
  assert.deepEqual((await log(id, who, `?since=${r.data.lines[3].n}`)).data.lines.map((l) => l.step), ['work'], 'from there on, with it');
  await s.pc('POST', '/mesh-complete', { jobId: id, glbUrl: 'https://x.test/a.glb', attempt: a.attempt }); await s.pc('POST', '/mesh-failed', { jobId: id, error: 'late', attempt: a.attempt });
  r = await log(id, who); assert.deepEqual([r.data.state, r.data.end, steps(r).slice(-1)], ['finished', true, ['finished']]); assert.equal(steps(r).filter((x) => x === 'failed').length, 0);
});
test('given back, failed, and put into the line once more by the owner: each stands there, and why', async () => {
  const id = await mesh(), who = head(people), a = await claim(id, 'w1');
  await s.pc('POST', '/give-back', { queue: 'mesh', jobId: id, worker: 'w1', attempt: a.attempt });
  const b = await claim(id, 'w2'); await s.pc('POST', '/mesh-failed', { jobId: id, error: 'RuntimeError in /home/somebody/x/worker.py', attempt: b.attempt });
  let r = await log(id, who); assert.deepEqual(steps(r), ['received', 'line', 'taken', 'again', 'line', 'taken', 'failed']);
  assert.equal(r.data.end, true); assert.ok(!r.text.includes('somebody') && !r.text.includes('RuntimeError'), r.text);
  const message = s.db.prepare('SELECT id FROM messages WHERE key = ?').get(id).id;
  assert.equal((await s.call('POST', `/api/admin/queues/messages/${message}/again`, {}, vault())).code, 200);
  r = await log(id, who); assert.deepEqual([r.data.state, r.data.end, steps(r).slice(-2)], ['queued', false, ['again', 'line']]);
});
test('only the one who ordered and the owner: for everybody else it is an order that never was', async () => {
  const id = await mesh(), none = await log('mesh_never', head(1));
  assert.equal(none.code, 404);
  for (const who of [{}, head(people + 1), { 'x-client-key': 'x' }, { 'x-workspace-key': person(people) }, { authorization: 'Bearer x' }, { authorization: 'Bearer made-up-worker-token' }]) { const r = await log(id, who); assert.deepEqual([r.code, r.text], [404, none.text]); }
  for (const queue of ['image', 'audio', 'nope', '__proto__', 'constructor', 'deepfake', 'learning', 'program']) assert.equal((await log(id, head(people), '', queue)).code, 404, queue);
  assert.equal((await log(id)).code, 200); assert.equal((await log(id, vault())).code, 200);
  for (const more of ['?since=x', '?since=-4', '?since=99999999999999', '?since=1&since=2']) assert.equal((await log(id, head(people), more)).code, 200, more);
  assert.equal((await log('%00', vault())).code, 404); assert.equal((await log('x'.repeat(500), vault())).code, 404);
});
test('as a stream: everything first, then only what is new, and it closes at the end', async () => {
  const id = await mesh(), got = []; let closed = false;
  const res = await fetch(`${s.base}/api/orders/mesh/${id}/log`, { headers: { ...head(people), accept: 'text/event-stream' } });
  assert.match(res.headers.get('content-type'), /event-stream/);
  (async () => { let rest = ''; for await (const part of res.body) { rest += Buffer.from(part); const all = rest.split('\n\n'); rest = all.pop(); for (const f of all) if (f.startsWith('data:')) got.push(JSON.parse(f.slice(5))); } closed = true; })().catch(() => {});
  await s.until('the first', () => got.length === 1); assert.deepEqual(got[0].lines.map((l) => l.step), ['received', 'line']);
  await sleep(2500); assert.equal(got.length, 1, 'nothing while nothing happens');
  const a = await claim(id, 'w'); await s.until('the begin', () => got.length === 2); assert.deepEqual(got[1].lines.map((l) => [l.n, l.step]), [[2, 'line'], [3, 'taken']], 'nobody is before it any more'); assert.equal(got[1].lines[0].before, undefined);
  await s.pc('POST', '/mesh-complete', { jobId: id, glbUrl: 'https://x.test/a.glb', attempt: a.attempt });
  await s.until('the end', () => closed, 5000); assert.deepEqual([got.at(-1).end, got.at(-1).state, got.at(-1).lines.map((l) => l.step)], [true, 'finished', ['finished']]);
});
test('with its job everything that was said about it is gone', async () => {
  const id = await mesh(), a = await claim(id, 'w'), lines = () => s.db.prepare('SELECT count(*) AS n FROM message_lines WHERE message = ?').get(number).n, number = s.db.prepare('SELECT id FROM messages WHERE key = ?').get(id).id;
  await s.pc('POST', '/mesh-complete', { jobId: id, glbUrl: 'https://x.test/a.glb', attempt: a.attempt }); assert.ok(lines() > 2);
  s.db.prepare('DELETE FROM mesh_jobs WHERE jobId = ?').run(id);
  assert.equal(lines(), 0); assert.equal((await log(id, vault())).data?.lines?.length ?? 0, 0);
});
test('an answer of the agents and a film of the editor have a log too, from their own tables', async () => {
  const who = { 'x-workspace-key': person(900), 'x-real-ip': '198.51.100.90' }, r = await s.call('POST', '/api/swarm/messages', { text: 'hello there' }, who), id = r.data.run.runId;
  await s.until('its end', async () => (await log(id, who, '', 'agents')).data?.end, 30_000);
  const all = await log(id, who, '', 'agents'); assert.deepEqual(steps(all), ['received', 'taken', 'finished']);
  assert.equal((await log(id, { 'x-workspace-key': person(901) }, '', 'agents')).code, 404);
});
