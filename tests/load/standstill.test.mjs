// Nobody waits for somebody else's request: no route of the API may hold its one thread for longer than this. It asks every
// route of the catalog, at an ordinary and at the largest size (calls.mjs), on a server with a fifth of the live data.
//
// Red? `node tests/load/standstill.mjs <a word of the route>` says where in the code the time goes. What takes long belongs
// into a thread (helpers/side.js); the ways there: services/database/threads.js, services/limits/readLarge.js.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { measure, notInside, notThere, requests, start, stop } from './standstill.mjs';

// Windows hands over many megabytes of a large body in one turn of the loop, and that alone takes 40 ms there. The server is Linux.
const ALLOWED = Number(process.env.STANDSTILL_MS || (process.platform === 'win32' ? 75 : 25)), AGAIN = 4;     // ms; a busy computer gets so many more tries
const PARTS = Number(process.env.STANDSTILL_FULL || 0.2);
let server;
before(async () => { server = await start({ full: PARTS }); }, { timeout: 120_000 });
after(async () => { if (server) await stop(server); });

test('every route of the catalog is asked', () => {
  assert.deepEqual(notInside(server), [], 'a new route needs a line in calls.mjs, or a reason in LEFT_OUT there');
  assert.deepEqual(notThere(server), [], 'these routes are gone');
  assert.ok(requests(server, 0).length > 150);
});

test(`none holds the event loop for more than ${ALLOWED} ms`, { timeout: 240_000 }, async () => {
  const slow = (found) => [...found].filter(([, l]) => l.least.ms > ALLOWED);
  const first = await measure(server, { rounds: 1 });
  let left = slow(first);
  // Only what was too long is asked again. The least counts: what the computer does besides is not the route's fault.
  for (let i = 0; i < AGAIN && left.length; i++) {
    const now = await measure(server, { rounds: 1, from: i + 1, words: [...new Set(left.map(([, l]) => l.at))] });
    left = slow(now).filter(([name]) => left.some(([old]) => old === name));
  }
  assert.ok(first.size > 200, `${first.size} requests`);
  // Some say 500, because the world outside is made up. But each has to answer.
  assert.deepEqual([...first].filter(([, l]) => !l.status[0]).slice(0, 5).map(([name, l]) => `${name}: ${l.said}`), []);
  assert.deepEqual(left.slice(0, 20).map(([name, l]) => `${l.least.ms.toFixed(0)} ms ${name.slice(0, 80)}: ${l.least.where}`), []);
});
