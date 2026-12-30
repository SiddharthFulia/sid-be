// The counter behind the Lab's "Copy code": what is counted, what is refused and
// what the settings get to see.
import fs from 'node:fs';
import path from 'node:path';
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import jwt from 'jsonwebtoken';
import { startStack } from '../editor/stack.mjs';

const site = path.resolve(process.env.PORTFOLIO_DIR || fileURLToPath(new URL('../../../portfolio', import.meta.url)));
const today = new Date().toISOString().slice(0, 10);
let S; let people = 0;
before(async () => { S = await startStack({ worker: false }); });
after(() => S?.close());

const visitor = () => `198.18.7.${++people}`;
const vault = () => ({ authorization: `Bearer ${jwt.sign({ scope: 'vault' }, 'test-secret', { expiresIn: 60 })}` });
const copy = async (body, ip = visitor(), stack = S) => {
  const res = await fetch(`${stack.root}/api/lab/copies`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': ip }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  const text = await res.text();
  return { http: res.status, retry: res.headers.get('retry-after'), ...(text ? JSON.parse(text) : { empty: true }) };
};
const rows = () => S.db.prepare('SELECT * FROM lab_copies ORDER BY day, demo, framework').all();

test('copies add up in one row per day, demo and framework, with nothing about the visitor', async () => {
  for (const body of [{ demo: 'marquee', kit: 'vue' }, { demo: 'marquee', kit: 'vue', name: 'somebody' }, { demo: 'marquee', kit: 'react' }]) {
    const r = await copy(body);
    assert.deepEqual([r.http, r.empty], [204, true]);
  }
  assert.deepEqual(rows(), [{ day: today, demo: 'marquee', framework: 'react', count: 1 }, { day: today, demo: 'marquee', framework: 'vue', count: 2 }]);
});

test('only names of the Lab are taken', async () => {
  const before = rows();
  const wrong = [{}, [], { demo: 'marquee' }, { kit: 'vue' }, { demo: 'nothing', kit: 'vue' }, { demo: 'marquee', kit: 'cobol' }, { demo: ['marquee'], kit: 'vue' },
    { demo: '__proto__', kit: 'vue' }, { demo: 'constructor', kit: 'toString' }, { demo: "marquee'; DROP TABLE lab_copies; --", kit: 'vue' }, { demo: 'x'.repeat(5000), kit: 'vue' }, { demo: null, kit: 1 }];
  for (const body of wrong) {
    const r = await copy(body);
    assert.deepEqual([r.http, r.code], [400, 'NOT_KNOWN'], JSON.stringify(body).slice(0, 80));
  }
  assert.equal((await copy('{"demo":"marquee"')).http, 400);
  assert.deepEqual(rows(), before);
});

test('one visitor is counted 60 times in ten minutes, the next one still is', async () => {
  const ip = visitor(); const answers = [];
  for (let i = 0; i < 61; i++) answers.push(await copy({ demo: 'warp', kit: 'html' }, ip));
  const refused = answers.filter((r) => r.http === 429);
  // a new window of ten minutes may begin in the middle, then nobody is refused
  assert.ok(refused.length === 1 || answers.every((r) => r.http === 204));
  if (refused.length) assert.ok(Number(refused[0].retry) > 0);
  assert.equal((await copy({ demo: 'warp', kit: 'html' })).http, 204);
});

test('the settings read weeks that begin on Monday, only with the vault', async () => {
  const url = `${S.root}/api/admin/lab-copies`;
  assert.equal((await fetch(url)).status, 401);
  const ask = async (query = '') => (await (await fetch(url + query, { headers: vault() })).json()).data;

  const now = await ask();
  assert.equal(now.weeks.length, 12);
  assert.ok(now.weeks.every((w) => new Date(w).getUTCDay() === 1) && now.weeks.at(-1) <= today);
  assert.equal(now.rows.find((r) => r.demo === 'marquee' && r.framework === 'vue').count, 2);

  // Monday and Sunday of one week belong together, the Monday after does not
  const monday = new Date(`${now.weeks.at(-3)}T00:00:00Z`).getTime(), day = (n) => new Date(monday + n * 86_400_000).toISOString().slice(0, 10);
  const put = S.db.prepare('INSERT INTO lab_copies VALUES (?, ?, ?, ?)');
  for (const [n, count] of [[-1, 100], [0, 1], [6, 2], [7, 4]]) put.run(day(n), 'cube', 'svelte', count);
  const cube = (await ask()).rows.filter((r) => r.demo === 'cube').map((r) => [r.week, r.count]);
  assert.deepEqual(cube, [[day(-7), 100], [day(0), 3], [day(7), 4]]);
  assert.equal((await ask('?weeks=2')).weeks.length, 2);
  for (const odd of ['0', '-3', 'x', '9999']) assert.equal((await ask(`?weeks=${odd}`)).weeks.length, 12);
});

test('the table has its index and shows up in the database explorer with a hint', async () => {
  assert.ok(S.db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'index' AND name = 'idx_lab_copies_demo'").get());
  const res = await fetch(`${S.root}/api/admin/db/tables`, { headers: vault() });
  assert.match(JSON.stringify(await res.json()), /"lab_copies"/);
});

test('with less than 3 GB free nothing new is counted, and it goes on by itself', async () => {
  const free = (freeBytes) => new Promise((done) => { S.api.once('message', done); S.api.send({ freeBytes }); });
  const before = rows();
  await free(3 * 1024 ** 3 - 1);
  const r = await copy({ demo: 'cube', kit: 'html' });
  assert.deepEqual([r.http, r.code], [507, 'DISK_FULL']);
  assert.deepEqual(rows(), before);
  await free(3 * 1024 ** 3);
  assert.equal((await copy({ demo: 'cube', kit: 'html' })).http, 204);
});

test('rows older than 104 weeks go in batches, the oldest week of the settings stays', async () => {
  const own = await startStack({ worker: false });
  try {
    const put = own.db.prepare('INSERT INTO lab_copies VALUES (?, ?, ?, 1)');
    const oldest = (await (await fetch(`${own.root}/api/admin/lab-copies?weeks=104`, { headers: vault() })).json()).data.weeks[0];
    own.db.transaction(() => {
      for (let i = 0; i < 1200; i++) put.run(new Date(Date.UTC(2020, 0, 1 + i)).toISOString().slice(0, 10), 'warp', 'vue');
      put.run(oldest, 'warp', 'vue');
    })();
    const left = () => own.db.prepare('SELECT COUNT(*) FROM lab_copies WHERE day < ?').pluck().get(oldest);
    const steps = [left()];
    for (let i = 0; i < 4; i++) { assert.equal((await copy({ demo: 'cube', kit: 'html' }, visitor(), own)).http, 204); steps.push(left()); }
    assert.deepEqual(steps, [1200, 700, 200, 0, 0]);
    assert.ok(own.db.prepare('SELECT 1 FROM lab_copies WHERE day = ?').get(oldest));
  } finally { await own.close(); }
});

test('if the table can\'t be made, only the counter is missing', async () => {
  const own = await startStack({ worker: false, preload: [new URL('./table-in-the-way.mjs', import.meta.url).href] });
  try {
    assert.match(own.api.log, /lab_copies could not be made/);
    const r = await copy({ demo: 'cube', kit: 'html' }, visitor(), own);
    assert.deepEqual([r.http, r.code], [503, 'NOT_AVAILABLE']);
    const settings = await fetch(`${own.root}/api/admin/lab-copies`, { headers: vault() });
    assert.deepEqual([settings.status, (await settings.json()).code], [503, 'NOT_AVAILABLE']);
    assert.equal((await fetch(`${own.root}/api/admin/db/tables`, { headers: vault() })).status, 200);
  } finally { await own.close(); }
});

const kits = path.join(site, 'src/data/labKits.js');
test('the names are those of the site', { skip: !fs.existsSync(kits) && 'no portfolio folder with src/data/labKits.js' }, async () => {
  const { KITS, LAB_KITS } = await import(pathToFileURL(kits).href);
  await import('../ownFolder.mjs');
  const { DEMOS, FRAMEWORKS } = await import('../../services/lab/copies.js');
  assert.deepEqual(KITS.map((k) => k.id).filter((id) => !FRAMEWORKS.has(id)), []);
  assert.deepEqual(Object.keys(LAB_KITS).filter((id) => !DEMOS.has(id)), []);
});
