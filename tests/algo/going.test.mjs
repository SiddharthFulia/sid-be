// What goes, goes: one run, everything of mine, an account, guests after their time, and the oldest when the file is full.
// Afterwards nothing of it is in the files either.
process.env.ALGO_MOST_MB = '1';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
const { DAY, PASS, SLUGS, accounts, algo, browser, close, config, ended, judged, keep, later, lieIn, look, one, second, until, wrongNumbers } = await import('./stand.mjs');
const { guestOwner } = await import('../../services/ml/who.js');

after(close);
const right = () => assert.deepEqual(wrongNumbers(), []);
/** A word that stands in the file as it is: what is this short isn't packed. */
const word = () => `w${crypto.randomBytes(8).toString('hex')}`;
const gone = (what) => until(`${what} is out of the files`, () => lieIn(what).length === 0);

test('one run, with its code and its error, and the mark of the question stays', async () => {
  const me = browser(), [code, error, other] = [word(), word(), word()];
  const { data: { id } } = await me.run(SLUGS[0], { code, error });
  await me.run(SLUGS[0], { code: other });
  assert.ok(lieIn(code).length > 0 && lieIn(error).length > 0, 'this test can find them');
  assert.deepEqual((await me.drop(`/runs/${id}`)).data, { deleted: true });
  assert.equal((await me.get(`/runs/${id}`)).http, 404);
  assert.equal((await me.drop(`/runs/${id}`)).http, 404);
  await gone(code); await gone(error);
  assert.ok(lieIn(other).length > 0, 'the other run stays');
  assert.equal((await me.get('/mine')).data.solved.length, 1);
  right();
});

test('the same code of two runs stays until the second is deleted', async () => {
  const me = browser(), code = word(), ids = [];
  for (let i = 0; i < 2; i++) ids.push((await me.run(SLUGS[i], { code })).data.id);
  await me.drop(`/runs/${ids[0]}`);
  assert.equal((await me.get(`/runs/${ids[1]}`)).data.run.code, code);
  await me.drop(`/runs/${ids[1]}`);
  await gone(code);
  right();
});

test('everything of mine, or a part of it, and only mine', async () => {
  const me = browser(), you = browser(), code = word();
  for (const who of [me, you]) { await who.star(SLUGS[2]); await who.run(SLUGS[2], { code: who === me ? code : 'pass' }); await who.run(SLUGS[3], { verdict: 'wrong-answer', passed: 0 }); }
  assert.equal((await me.drop('/mine', {})).code, 'VALIDATION');
  assert.equal((await me.drop('/mine', { sure: true, what: ['everything'] })).code, 'VALIDATION');
  assert.deepEqual((await me.drop('/mine', { sure: true, what: ['runs'] })).data, { deleted: { runs: 2, solved: 0, stars: 0 } });
  let mine = (await me.get('/mine')).data;
  assert.deepEqual([mine.stars.length, mine.solved.length, mine.tried.length], [1, 1, 0]);
  await gone(code);
  assert.deepEqual((await me.drop('/mine', { sure: true, what: ['stars'] })).data.deleted, { runs: 0, solved: 0, stars: 1 });
  assert.equal((await me.get('/counts')).data.stars[SLUGS[2]], 1);
  assert.deepEqual((await me.drop('/mine', { sure: true })).data.deleted, { runs: 0, solved: 1, stars: 0 });
  mine = (await you.get('/mine')).data;
  assert.deepEqual([mine.stars.length, mine.solved.length, mine.tried.length, (await you.get('/runs')).data.total], [1, 1, 1, 2]);
  right();
});

test('an account that is deleted takes everything along, and the number of everybody goes down', async () => {
  const me = browser(), code = word();
  await me.join('goingaway');
  const row = accounts.prepare("SELECT id FROM player_accounts WHERE handle = 'goingaway'").get();
  await me.star(SLUGS[4]); await me.run(SLUGS[4], { code });
  await keep(judged({ owner: `a:${row.id}`, from: me.from }, SLUGS[4]));
  let n = (await me.get('/counts')).data; assert.deepEqual([n.stars[SLUGS[4]], n.solved[SLUGS[4]]], [1, 1]);
  const file = (await me.ask('GET', '/player/export')).algorithms;
  assert.deepEqual([file.questions.length, file.runs.length, file.runs.some((r) => r.code === code)], [1, 2, true]);
  assert.equal((await me.ask('DELETE', '/player/me', { password: PASS })).http, 200);
  await until('it is gone', () => !look('SELECT 1 FROM algo_people WHERE who = ?', `a:${row.id}`).length);
  n = (await me.get('/counts')).data; assert.deepEqual([n.stars[SLUGS[4]], n.solved[SLUGS[4]]], [undefined, undefined]);
  await gone(code);
  assert.deepEqual(await keep(judged({ owner: `a:${row.id}`, from: me.from }, SLUGS[4])), { id: null }, 'a late answer of the judge doesn\'t bring it back');
  right();
});

test('an account that went while nobody heard it goes with the next clean-up, and its number begins anew', async () => {
  const me = browser(); await me.join('unheard'); await me.star(SLUGS[5]);
  const row = accounts.prepare("SELECT id, createdAt FROM player_accounts WHERE handle = 'unheard'").get();
  // sid.db went back to an older copy, and somebody else has this number now.
  accounts.prepare("UPDATE player_accounts SET createdAt = '2020-02-02T02:02:02.000Z' WHERE id = ?").run(row.id);
  assert.deepEqual((await me.get('/mine')).data.stars, [], 'the new one sees nothing of the old one');
  await me.star(SLUGS[6]);
  assert.deepEqual((await me.get('/mine')).data.stars.map((s) => s.slug), [SLUGS[6]]);
  assert.equal((await me.get('/counts')).data.stars[SLUGS[5]], undefined);
  accounts.pragma('foreign_keys = OFF'); accounts.prepare('DELETE FROM player_accounts WHERE id = ?').run(row.id); accounts.pragma('foreign_keys = ON');
  assert.equal((await algo.sweep()).accounts, 1);
  right();
});

test('guests after their time: the runs after 90 days, after a year whoever has nothing, and a star and a solved question stay for good', async () => {
  const old = browser(), back = browser(), player = browser(), empty = browser(), solver = browser(), code = word();
  await player.join('stayshere');
  for (const me of [old, back, player]) { await me.star(SLUGS[7]); await me.run(SLUGS[7], { code: me === old ? code : 'pass' }); }
  await empty.run(SLUGS[7], { verdict: 'wrong-answer', passed: 1 }); await empty.star(SLUGS[7]); await empty.star(SLUGS[7], false);
  await keep(judged({ owner: guestOwner(solver.key), from: solver.from }, SLUGS[7]));
  const here = (me) => one('SELECT COUNT(*) FROM algo_people WHERE who = ?', guestOwner(me.key));
  later(60 * DAY); await back.get('/mine');
  await until('the visit is known', () => one('SELECT seen FROM algo_people WHERE who = ?', guestOwner(back.key)) === config.dayNo(Date.now()));
  later(31 * DAY); await algo.sweep();
  await gone(code);
  assert.equal(here(old), 1, 'the star is still there');
  assert.equal((await back.get('/runs')).data.total, 1, 'who was here in between keeps the runs');
  await until('the visit is known', () => one('SELECT seen FROM algo_people WHERE who = ?', guestOwner(back.key)) === config.dayNo(Date.now()));
  later(275 * DAY); await algo.sweep();
  assert.deepEqual([old, back, empty, solver].map(here), [1, 1, 0, 1]);
  for (let i = 0; i < 4; i++) { later(100 * DAY); await algo.sweep(); }
  assert.deepEqual([old, back, solver].map(here), [1, 1, 1]);
  assert.deepEqual([(await old.get('/mine')).data.stars.length, (await solver.get('/mine')).data.solved.length, (await old.get('/runs')).data.total], [1, 1, 0]);
  await player.login('stayshere');                              // a login ends after half a year, the account doesn't
  assert.equal((await player.get('/runs')).data.total, 1);
  const all = (await player.get('/counts')).data;
  assert.deepEqual([all.stars[SLUGS[7]], all.solved[SLUGS[7]]], [3, 1]);
  assert.equal(one('SELECT COUNT(*) FROM algo_used'), 0);
  assert.equal(one('SELECT COUNT(*) FROM algo_judged'), 0);
  right();
});

test('when the file is full, the codes of who was away longest go, never a run or a star, and nobody who was here yesterday loses anything', async () => {
  const many = Array.from({ length: 6 }, () => browser());
  const fill = async (me) => { await me.star(SLUGS[8]); for (let i = 0; i < 8; i++) await me.run(SLUGS[i], { code: crypto.randomBytes(18_000).toString('base64') }); };
  for (const me of many) { await fill(me); later(2 * DAY); }
  const today = browser(); await fill(today);
  const { most } = await import('../../services/algo/write.js').then(() => ({ most: config.LIMITS.fileBytes }));
  const used = () => (one('PRAGMA page_count') - one('PRAGMA freelist_count')) * one('PRAGMA page_size');
  assert.ok(used() > most, `${used()} bytes are not more than ${most}`);
  const done = await algo.sweep();
  assert.ok(done.codes >= 1 && !done.histories, JSON.stringify(done));
  const codes = []; for (const me of [...many, today]) { const { runs, total } = (await me.get('/runs')).data; assert.equal(total, 8, 'every run stays'); codes.push(runs.filter((r) => r.hasCode).length); }
  assert.deepEqual([codes[0], codes.at(-1)], [0, 8]);
  assert.deepEqual([...codes].sort((a, b) => a - b), codes, 'the oldest first');
  const first = (await many[0].get('/runs')).data.runs[0], one1 = (await many[0].get(`/runs/${first.id}`)).data.run;
  assert.deepEqual([one1.code, one1.verdict, first.hasCode], [null, first.verdict, false]);
  assert.equal((await many[0].get('/mine')).data.stars.length, 1, 'the star stays');
  assert.ok(used() < most || codes.slice(0, -1).every((n) => n === 0));
  right();
});

test('full, and only people are left who were here just now: new runs are written down without their code, until there is room again', async () => {
  const people = Array.from({ length: 5 }, () => browser()), runs = async (me, n) => { for (let i = 0; i < n; i++) assert.equal((await me.run(SLUGS[i], { code: crypto.randomBytes(18_000).toString('base64') })).http, 201); };
  const account = browser(); await account.join('longago'); await runs(account, 8); later(40 * DAY);
  for (const me of people) await runs(me, 9);
  await algo.sweep();
  const withCode = async (me) => (await me.get('/runs')).data.runs.filter((r) => r.hasCode).length;
  assert.equal(await withCode(people[0]), 9);
  assert.equal(await withCode(account), 8, 'an account that was here in the last months keeps its codes');
  const id = (await people[0].run(SLUGS[20])).data.id, now = (await people[0].get(`/runs/${id}`)).data.run;
  assert.deepEqual([now.code, now.verdict], [null, 'accepted']);
  assert.equal((await people[0].star(SLUGS[20])).data.starred, true);
  later(60 * DAY); await algo.sweep();                          // the guests have been away meanwhile, and the account for 100 days
  assert.equal((await people[0].get(`/runs/${(await people[0].run(SLUGS[21])).data.id}`)).data.run.code.length > 0, true);
  right();
});

test('every day a copy of who starred and solved what, without a word of code, and it is a whole one', async () => {
  const folder = path.join(config.DATA_DIR, 'copies'), code = word();
  for (let i = 0; i < 4; i++) { later(DAY); await browser().run(SLUGS[9], { code }); assert.equal((await algo.sweep()).copies, 1); assert.equal((await algo.sweep()).copies, 0, 'one a day'); }
  const there = fs.readdirSync(folder).sort();
  assert.equal(there.length, 2);
  const { default: Database } = await import('better-sqlite3'), db = new Database(path.join(folder, there.at(-1)), { readonly: true });
  assert.equal(db.pragma('integrity_check', { simple: true }), 'ok');
  for (const t of ['algo_marks', 'algo_people', 'algo_questions', 'algo_days']) assert.equal(db.prepare(`SELECT COUNT(*) FROM ${t}`).pluck().get(), one(`SELECT COUNT(*) FROM ${t}`), t);
  assert.deepEqual(db.prepare('SELECT runs, texts, bytes FROM algo_totals').get(), { runs: 0, texts: 0, bytes: 0 });
  db.close();
  assert.ok(!fs.readFileSync(path.join(folder, there.at(-1))).includes(code));
  // Put in the place of the file, a server goes on with it.
  const folder2 = path.resolve('restored'); fs.mkdirSync(folder2);
  fs.copyFileSync(path.join(folder, there.at(-1)), path.join(folder2, 'algo.db'));
  const { child, base } = await second({ ALGO_DATA_DIR: folder2 });
  try {
    const ask = (method, url) => fetch(`${base}/algo${url}`, { method, headers: { origin: 'http://localhost:3170', 'x-player': '1', 'content-type': 'application/json', 'x-client-key': 'b'.repeat(48) }, body: method === 'GET' ? undefined : '{}' }).then((r) => r.json());
    assert.deepEqual((await ask('GET', '/counts')).data, (await browser().get('/counts')).data);
    assert.equal((await ask('PUT', `/stars/${SLUGS[9]}`)).data.starred, true);
  } finally { await ended(child); }
  const back = new Database(path.join(folder2, 'algo.db'), { readonly: true }); assert.equal(back.pragma('auto_vacuum', { simple: true }), 2); back.close();
});
