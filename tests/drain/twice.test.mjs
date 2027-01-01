// An order for the PC goes out once: only one process sends again, and it looks anew before each.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'drain-test-'));
const was = process.cwd(); process.chdir(home); delete process.env.RABBITMQ_URL; process.env.ORDERS_AGAIN_MS = '10';
const from = (f) => import(pathToFileURL(path.join(was, f)).href);
let O, db;
before(async () => { ({ db } = await from('services/aiVideo/db.js')); O = await from('services/queues/send.js'); });
after(() => { db.close(); process.chdir(was); fs.rmSync(home, { recursive: true, force: true }); });
const fields = () => db.prepare("SELECT name, \"notnull\" n, dflt_value d, type t, pk FROM pragma_table_info('enhanced_images')").all().filter((c) => (c.n && c.d === null) || c.pk || c.name === 'status');
function picture(id) {
  const cols = fields(), value = (c) => (c.name === 'imageId' ? id : c.name === 'status' ? 'queued' : c.t === 'INTEGER' ? 1 : 'x');
  db.prepare(`INSERT INTO enhanced_images (${cols.map((c) => c.name)}) VALUES (${cols.map((c) => `@${c.name}`)})`).run(Object.fromEntries(cols.map((c) => [c.name, value(c)])));
}
const soon = (ms = 30) => new Promise((r) => { setTimeout(r, ms); });

test('a process that does not look after the orders sends none when the broker is back', async () => {
  picture('c'); const sent = [];
  O.sendWith(async () => false); await O.order('image', 'c', { n: 'c' });
  O.sendWith(async (q, m, done) => { sent.push(m.n); setImmediate(done, null); return true; });
  await O.sendAgain(); assert.deepEqual(sent, []);
  await soon(20); O.startQueues(); await soon(); assert.deepEqual(sent, ['c']);
});

test('an order confirmed while another one is being sent goes out once', async () => {
  picture('a'); picture('b');
  const sent = []; let broken = true, goOn;
  O.sendWith(async () => false);
  await O.order('image', 'a', { n: 'a' }); await O.order('image', 'b', { n: 'b' }); await soon(20);
  // a has to wait for a new connection, and meanwhile b is ordered again by its own request and gets through.
  O.sendWith(async (q, m, done) => { if (m.n === 'a' && broken) { broken = false; await new Promise((r) => { goOn = r; }); } sent.push(m.n); setImmediate(done, null); return true; });
  const round = O.sendAgain();
  await new Promise((r) => { setImmediate(r); });
  await O.order('image', 'b', { n: 'b' });
  await soon();
  goOn(); await round;
  assert.deepEqual(sent.sort(), ['a', 'b']);
});
