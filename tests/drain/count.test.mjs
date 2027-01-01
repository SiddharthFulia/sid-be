// The stress test itself: does it count what it says it counts? It runs on GitHub's machine only, so its own faults
// show here: an order that is never found again, a check that takes the server's absence for a lost answer.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { MARK, markOf, startOutside } from './outside.mjs';
import { forPage, seenThrough } from './front.mjs';
import { pausesIn, startsIn } from './pm2.mjs';
import { visitor } from './work.mjs';

process.env.STRESS_HERE = 'yes';            // only its functions are wanted, nothing is started
const { bookOf, verdict } = await import('./stress.mjs');

const plan = fs.readFileSync(new URL('../../.github/workflows/linux-drain.yml', import.meta.url), 'utf8'), seeds = [...plan.matchAll(/--seed (\S+?)['\s}]/g)].map((m) => m[1]);

test('every seed of the workflow gives marks that are found again in a request', () => {
  const runs = plan.match(/run: 'stress\.mjs /g).length;
  assert.equal(seeds.length, runs, 'every job of the stress test has a seed, and it is found');
  for (const seed of [...seeds, '7f3a', 'A-b_C']) for (const tag of [seed, `${seed}c`, `${seed}pd150x`]) {
    const mark = markOf(tag, 105);
    assert.deepEqual(`make it warmer ${mark}, please`.match(MARK), [mark]);
    assert.notEqual(mark, markOf(tag, 10));
  }
});

test('an order of a book is counted outside by its mark, and one that is done but was never seen is no "once"', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'count-')), clip = path.join(folder, 'one.mp4');
  fs.writeFileSync(clip, 'x');
  const outside = await startOutside({ clips: { one: clip }, slow: 0.01 });
  try {
    const S = { visitor: () => ({}), kinds: { drawing: { async order(v) {
      await fetch(`http://127.0.0.1:${outside.port}/`, { method: 'POST', headers: { 'x-outside': 'https://generativelanguage.googleapis.com/x' }, body: JSON.stringify({ prompt: `warmer ${v.mark}` }) }).then((r) => r.text());
      return { id: 1 };
    }, look: async () => ({ state: 'done' }), times: (_o, v) => outside.count('drawing', v.mark), asked: (_o, v) => outside.asked('drawing', v.mark) } } };
    const book = bookOf(S, { tag: 'linux-s1c' }), one = book.give('drawing'), other = book.give('drawing');
    await book.settle(5000); await book.close();
    assert.deepEqual([one.times, other.times], [1, 1]);
    assert.equal(verdict(one), 'once');
    assert.equal(verdict({ ...one, times: 2 }), 'twice');
    assert.equal(verdict({ ...one, times: 0 }), 'done but never seen');
    assert.equal(verdict({ state: 'done' }), 'once');                // a kind nobody can count
  } finally { await outside.close(); fs.rmSync(folder, { recursive: true, force: true }); }
});

test('a look at a result while the server is away waits for it', { timeout: 20_000 }, async () => {
  let n = 0;
  const server = http.createServer((req, res) => { n += 1; if (n === 1) { req.socket.destroy(); return; } res.writeHead(n === 2 ? 503 : 200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ success: n > 2, data: { messages: [{ role: 'assistant' }] } })); });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  try {
    const r = await visitor({ base: `http://127.0.0.1:${server.address().port}`, vault: () => '' }).read('/api/swarm/chats/1');
    assert.equal(r.data.messages.length, 1);
    assert.equal(n, 3);
  } finally { server.closeAllConnections(); await new Promise((r) => { server.close(r); }); }
});

test('the wait PM2 adds is read out of its log, for one program', () => {
  const log = '2027-01-01T16:10:19: PM2 log: App [sid-be:0] will restart in 100ms\nx: PM2 log: App [sid-be-consumer:1] will restart in 5743ms\nx: PM2 log: App [sid-be:0] will restart in 225ms\n';
  assert.equal(pausesIn(log, 'sid-be'), 325);
  assert.equal(pausesIn(log, 'sid-be-editor'), 0);
});

test('a start after a stop counts too, which the counter of PM2 leaves out', () => {
  const log = 'x: PM2 log: Stopping app:sid-be-consumer id:1\nx: PM2 log: App [sid-be-consumer:1] starting in -fork mode-\nx: PM2 log: App [sid-be-consumer:1] online\nx: PM2 log: App [sid-be:0] online\nx: PM2 log: App [sid-be-consumer:1] exited with code [0] via signal [SIGKILL]\n';
  assert.equal(startsIn(log, 'sid-be-consumer'), 1);
  assert.equal(startsIn(log, 'sid-be'), 1);
  assert.equal(startsIn(log, 'sid-be-editor'), 0);
});

test('what a page sees through Nginx: an answer without the CORS header is none, and the gap ends with the first good one', () => {
  const good = (at, ms = 5) => ({ status: 200, cors: true, first: false, at, ms }), bad = (at, more = {}) => ({ status: 502, cors: false, first: false, at, ms: 2, ...more });
  assert.equal(forPage(good(0)), '200');
  assert.equal(forPage(bad(0)), 'no answer');
  assert.equal(forPage({ status: 503, cors: true }), '503');
  const seen = seenThrough([good(0), bad(50), good(75), bad(100, { first: true }), bad(150, { status: 0, why: 'ECONNRESET' }), good(200), good(250)]);
  assert.deepEqual([seen.all, seen.bad, seen.away], [7, 3, 155]);
  assert.deepEqual(seen.kinds, { '502 without CORS, the page sees no answer': 1, 'before a POST: 502 without CORS, the page sees no answer': 1, 'ECONNRESET without CORS, the page sees no answer': 1 });
  assert.equal(seenThrough([good(0)]).away, 0);
  assert.equal(seenThrough([good(0), bad(50)]).away, Infinity);      // it never came back
});
