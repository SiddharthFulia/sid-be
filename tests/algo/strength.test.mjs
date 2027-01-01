// Under load and when something breaks: what was answered is on the disk, a write never holds up the API, and the
// numbers are right after a restart, a thread that died, a full disk and a thousand things in any order.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { GB, SLUGS, atOnce, browser, close, config, disk, judged, keep, log, look, one, second, sleep, store, unlook, until, wrongNumbers } from './stand.mjs';
const { guestOwner } = await import('../../services/ml/who.js');

after(close);
const right = () => assert.deepEqual(wrongNumbers(), []);
let seed = 7; const random = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };

test('a thousand things in any order, twenty at once, and every number is what the rows say', async () => {
  const people = Array.from({ length: 14 }, () => browser()), few = SLUGS.slice(0, 9), ids = new Map(people.map((p) => [p, []]));
  for (let i = 0; i < 4; i++) await people[i].join(`anyorder${i}`);
  const things = [
    (me, slug) => me.star(slug), (me, slug) => me.star(slug, false), (me, slug) => me.star(slug),
    async (me, slug) => { const ok = random(2); const r = await me.run(slug, { verdict: ok ? 'accepted' : 'wrong-answer', passed: ok ? 9 : 0, code: `n = ${random(5)}`, error: random(3) ? null : `e${random(4)}`, kind: random(2) ? 'run' : 'submit' }); ids.get(me).push(r.data.id); return r; },
    async (me, slug) => { await keep(judged({ owner: guestOwner(me.key), from: me.from }, slug)); return { http: 200 }; },
    (me) => { const id = ids.get(me).splice(random(5), 1)[0]; return id ? me.drop(`/runs/${id}`).then((r) => ({ http: r.http === 404 ? 200 : r.http })) : me.get('/mine'); },
    (me) => (random(25) ? me.get('/mine') : me.drop('/mine', { sure: true, what: [['runs'], ['stars'], ['solved'], ['runs', 'solved', 'stars']][random(4)] })),
    (me) => me.put('/mine/solved', { solved: [{ slug: few[random(9)], at: 1_700_000_000_000 + random(1e6) }] }),
    (me) => { if (!me.cookie && !random(9)) me.cookie = people[random(4)].cookie; return me.get('/runs'); },        // a guest logs in
  ];
  for (let round = 0; round < 50; round++) {
    const all = await Promise.all(Array.from({ length: 20 }, () => things[random(things.length)](people[random(people.length)], few[random(few.length)])));
    for (const r of all) assert.ok([200, 201].includes(r.http), `${r.http} ${r.text}`);
    if (round % 10 === 9) right();
  }
  right();
  assert.ok(one('SELECT COUNT(*) FROM algo_runs') > 100);
  assert.deepEqual(log.filter((l) => /ERROR/.test(l)), []);
});

test('while 400 write at once, the API answers others at once', async () => {
  const before = look('SELECT runs FROM algo_totals')[0].runs, people = Array.from({ length: 400 }, () => browser());
  let over = false, longest = 0;
  const watch = (async () => { let last = performance.now(); while (!over) { await sleep(5); const now = performance.now(); longest = Math.max(longest, now - last - 5); last = now; } })();
  const all = await atOnce(people.map((me, i) => [me, 'POST', '/runs', { slug: SLUGS[i % 50], kind: 'submit', lang: 'cpp', verdict: 'accepted', passed: 1, total: 1, ms: 1, code: `int x = ${i};`.repeat(80) }]));
  over = true; await watch;
  assert.deepEqual([...new Set(all.map((r) => r.http))], [201]);
  assert.equal(look('SELECT runs FROM algo_totals')[0].runs - before, 400);
  right();
  // The disk alone would hold it up for 400 times 10 ms here. What is left is the work of 400 requests.
  assert.ok(longest < 1500, `${Math.round(longest)} ms`);
});

test('what is too much for one step is done in the next, and the log does not grow without an end', async () => {
  const size = () => fs.statSync(`${config.FILE}-wal`).size, slug = SLUGS[60], before = size();
  // Codes that take their time: 300 of them are more than one step.
  const round = (r) => Promise.all(Array.from({ length: 300 }, (_, i) => store.write('run', { who: { owner: `k:much${i}` }, ip: `much${i}`, question: store.idFor(slug), by: 0, now: Date.now(), run: { kind: 1, lang: 1, verdict: 0, passed: 1, total: 1, ms: 1, memory: 1, version: null, failed: null, failedIn: null, error: null, code: Array.from({ length: 6000 }, (_x, k) => (k * 7919 * (i + 1 + r)) % 9973).join(' ') } })));
  const all = await round(0);
  assert.equal(new Set(all.map((r) => r.id)).size > 0 && all.every((r) => r.solved), true);
  assert.equal(one('SELECT runs FROM algo_questions WHERE slug = ?', slug), 300);
  const grown = size(); assert.ok(grown > before);
  // At rest all of it goes into the file, and the next one writes at the beginning of the log again: two numbers in its head are new then.
  const head = () => { const f = fs.openSync(`${config.FILE}-wal`), b = Buffer.alloc(8); fs.readSync(f, b, 0, 8, 16); fs.closeSync(f); return b.toString('hex'); }, old = head(), latest = Date.now() + 20_000;
  for (let i = 0; head() === old; i++) { assert.ok(Date.now() < latest, 'the log only grows'); await sleep(2200); await browser().star(SLUGS[61]); }
  await round(400);
  assert.ok(size() <= grown * 1.4, `${size()} bytes after ${grown}`);
  right();
});

test('a thread that dies: nobody was told something that isn\'t there, and it goes on', async () => {
  const { Side } = await import('../../helpers/side.js');
  const people = Array.from({ length: 60 }, () => browser()), slug = SLUGS[20];
  const real = Side.prototype.run; let side = null, n = 0;
  Side.prototype.run = function run(what, ...rest) { const out = real.call(this, what, ...rest); if (what === 'batch' && (n += 1) === 2) { side = this; this.thread.terminate(); } return out; };
  let all; try { all = await Promise.all(people.map(async (me, i) => { await sleep(i); return me.star(slug); })); } finally { Side.prototype.run = real; }
  assert.ok(side, 'the thread was ended');
  const good = all.filter((r) => r.http === 200).length, bad = all.filter((r) => r.http !== 200);
  assert.ok(bad.length > 0 && bad.every((r) => r.http === 503 && r.code === 'BUSY' && r.retryAfterMs > 0), JSON.stringify(bad.map((r) => r.code)));
  const there = one('SELECT stars FROM algo_questions WHERE slug = ?', slug);
  assert.ok(there >= good, `${there} there, ${good} answered`);
  for (const [i, r] of all.entries()) if (r.http !== 200) assert.equal((await people[i].star(slug)).http, 200);
  assert.equal((await browser().get('/counts')).data.stars[slug], 60);
  right();
});

test('a disk that runs full: stars go on, runs are kept without their code, and old ones are still there', async () => {
  const me = browser(), first = (await me.run(SLUGS[21])).data.id;
  disk.free = 1 * GB;
  try {
    assert.equal((await me.star(SLUGS[21])).http, 200);
    const { data: { id } } = await me.run(SLUGS[21], { code: 'another = 1', error: 'a fault' });
    const { run } = (await me.get(`/runs/${id}`)).data;
    assert.deepEqual([run.code, run.error, run.hasCode, run.verdict], [null, null, false, 'accepted']);
    assert.ok((await me.get(`/runs/${first}`)).data.run.code);
  } finally { disk.free = 500 * GB; }
  right();
});

test('more than may wait in the line are told to come again, and are not counted', async () => {
  const most = config.LIMITS.line, me = browser(); config.LIMITS.line = 5;
  try {
    const all = await Promise.all(SLUGS.slice(100, 160).map((slug) => store.write('star', { who: { owner: guestOwner(me.key) }, ip: 'x', question: store.idFor(slug), on: true, now: Date.now() }).then(() => 'ok', (e) => e.code)));
    assert.ok(all.includes('BUSY') && all.includes('ok'), all.join());
    assert.equal((await me.get('/mine')).data.stars.length, all.filter((a) => a === 'ok').length);
  } finally { config.LIMITS.line = most; }
  right();
});

test('a server that is killed in the middle: every star it answered is there after the restart, and so is the number', async () => {
  const folder = path.resolve('killed'); fs.mkdirSync(folder);
  const env = { ALGO_DATA_DIR: folder };
  const begin = () => second(env), ask = (base, key, from, method, url) => fetch(`${base}/algo${url}`, { method, headers: { origin: 'http://localhost:3170', 'x-player': '1', 'content-type': 'application/json', 'x-client-key': key, 'x-real-ip': from }, body: method === 'GET' ? undefined : '{}' }).then((r) => r.json(), () => null);
  const one1 = await begin(), answered = [];
  const people = Array.from({ length: 300 }, (_, i) => ({ key: `${i}`.padStart(48, 'a'), from: `10.66.${i >> 8}.${i & 255}` }));
  const end = new Promise((r) => { one1.child.once('exit', r); });
  const all = Promise.all(people.map(async (p, i) => { await sleep(i * 3); const r = await ask(one1.base, p.key, p.from, 'PUT', `/stars/${SLUGS[0]}`); if (r?.data?.starred) { answered.push(p); if (answered.length === 80) one1.child.kill('SIGKILL'); } }));
  await all; await end;
  assert.ok(answered.length >= 80 && answered.length < 300, `${answered.length} answered`);
  const two = await begin();
  try {
    const n = (await ask(two.base, people[0].key, '10.1.1.1', 'GET', '/counts')).data.stars[SLUGS[0]];
    assert.ok(n >= answered.length, `${n} are there, ${answered.length} were answered`);
    let there = 0; for (const p of people) { const mine = (await ask(two.base, p.key, p.from, 'GET', '/mine')).data.stars.length; there += mine; if (answered.includes(p)) assert.equal(mine, 1); }
    assert.equal(there, n, 'the number is what the rows say');
  } finally { two.child.kill('SIGKILL'); }
});

test('without its file the section says so, and everything else runs', async () => {
  await store.close(); unlook();
  const kept = `${config.FILE}.kept`; for (const f of ['', '-wal', '-shm']) if (fs.existsSync(config.FILE + f)) fs.renameSync(config.FILE + f, kept + f);
  fs.writeFileSync(config.FILE, 'this is not a database, and it is long enough to be looked at as one. '.repeat(100));
  const me = browser(), no = await me.star(SLUGS[0]);
  assert.deepEqual([no.http, no.code], [503, 'NOT_AVAILABLE']);
  assert.equal((await me.get('/counts')).http, 503);
  assert.equal((await me.ask('GET', '/health')).http, 200);
  await me.join('withoutit');
  assert.equal((await me.ask('GET', '/player/me')).http, 200);
});
