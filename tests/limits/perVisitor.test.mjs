// Each visitor is counted by themselves, by the address Nginx saw, and what keeps the
// machine busy has a limit for everybody together. No model is asked: the test stand
// has no network, so a request that gets through ends with 502 or an empty answer.
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { sleep, startStack } from '../editor/stack.mjs';
import { inTable } from './rates.mjs';

let S; let people = 0;
before(async () => { S = await startStack({ worker: false }); });
after(() => S?.close());
// The counters run by the clock's minute. A test begins with an empty table and time enough to end in the same one.
beforeEach(async () => { const left = 60_000 - (Date.now() % 60_000); if (left < 15_000) await sleep(left + 50); await inTable(S.api); S.db.prepare('DELETE FROM swarm_rate').run(); });

const visitor = () => `198.18.9.${++people}`;
const send = async (url, body, ip, headers = {}) => {
  const res = await fetch(`${S.root}/api${url}`, { method: 'POST', headers: { 'x-real-ip': ip, ...headers }, body });
  return { http: res.status, retry: Number(res.headers.get('retry-after')), ...(await res.json()) };
};
const picture = (bytes = 2000) => { const f = new FormData(); f.append('image', new Blob([Buffer.alloc(bytes, 7)], { type: 'image/png' }), 'a.png'); return f; };
const read = (kind, ip, headers, bytes) => send(`/vision/${kind}`, picture(bytes), ip, headers);
const place = (ip) => send('/pathfinding/recommend', JSON.stringify({ city: 'Mumbai', query: 'a quiet library' }), ip, { 'content-type': 'application/json' });
const codes = async (n, ask) => { const all = []; for (let i = 0; i < n; i++) all.push((await ask(i)).http); return all; };
const refused = (list) => list.filter((c) => c === 429).length;

test('one visitor reads three pictures a minute, and the next visitor still reads theirs', async () => {
  const ada = visitor(), ben = visitor();
  assert.deepEqual(refused(await codes(3, () => read('deep-analyze', ada))), 0);
  const no = await read('deep-analyze', ada);
  assert.deepEqual([no.http, no.code, no.message], [429, 'RATE_LIMIT', 'At most 3 pictures can be read in a minute. Try again in a minute.']);
  assert.ok(no.retry > 0 && no.retry <= 60, `retry after ${no.retry}`);
  assert.notEqual((await read('deep-analyze', ben)).http, 429);
  assert.notEqual((await read('extract-subject', ada)).http, 429, 'cutting out has a counter of its own');
});

test('a made-up X-Forwarded-For makes nobody a new visitor', async () => {
  const ada = visitor();
  const all = await codes(4, (i) => read('deep-analyze', ada, { 'x-forwarded-for': `203.0.113.${i + 1}` }));
  assert.equal(all[3], 429);
});

test('everybody together reads six pictures a minute, and it says that others are busy here', async () => {
  assert.equal(refused(await codes(6, () => read('deep-analyze', visitor()))), 0);
  const no = await read('deep-analyze', visitor());
  assert.deepEqual([no.http, no.message], [429, 'Many people are using this right now. Try again in a minute.']);
});

test('who is refused with a large picture reads the answer, not a broken connection', async () => {
  const ada = visitor();
  await codes(5, () => read('extract-subject', ada));
  const no = await read('extract-subject', ada, {}, 7 * 1024 * 1024);
  assert.deepEqual([no.http, no.message], [429, 'At most 5 pictures can be read in a minute. Try again in a minute.']);
});

test('eight visitors ask for places in one minute, and nobody is refused because of the others', async () => {
  assert.equal(refused(await codes(8, () => place(visitor()))), 0);
  const ada = visitor(), all = await codes(13, () => place(ada));
  assert.deepEqual([refused(all.slice(0, 12)), all[12]], [0, 429]);
});
