// Runs: what comes in stands in the history as it was, lists and filters, the limits, and what counts for everybody.
import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
process.env.ALGO_GUEST_RUNS = '40'; process.env.ALGO_GUEST_TEXTS = '20'; process.env.ALGO_GUEST_RUNS_PER_DAY = '90';
const { DAY, RUN, SLUGS, accounts, address, browser, clock, close, config, judged, keep, later, look, one, questions, wrongNumbers } = await import('./stand.mjs');

after(close);
beforeEach(() => later(DAY));
const right = () => assert.deepEqual(wrongNumbers(), []);
const solvedBy = async (slug) => (await browser().get('/counts')).data.solved[slug] ?? 0;
const { guestOwner } = await import('../../services/ml/who.js');
const guest = () => { const me = browser(); me.owner = guestOwner(me.key); return me; };

test('a run comes back with everything that was sent, its code and its error', async () => {
  const me = browser(), code = 'def solve(n):\n    return "ä" * n  # 漢字 🙂\n' + 'x = 1\n'.repeat(200);
  const { http, data: { id, solved } } = await me.run(SLUGS[0], { kind: 'run', verdict: 'Wrong answer', passed: 3, version: '3.12.4', failed: { name: 'two equal', group: 'hidden' }, error: 'IndexError: list index out of range', code });
  assert.deepEqual({ http, solved }, { http: 201, solved: false });
  const { run } = (await me.get(`/runs/${id}`)).data;
  const { at, ...rest } = run;
  assert.deepEqual(rest, { id, slug: SLUGS[0], kind: 'run', lang: 'python', version: '3.12.4', verdict: 'wrong-answer', passed: 3, total: 9, ms: 12, memory: 3_000_000, failed: { name: 'two equal', group: 'hidden' }, hasError: true, hasCode: true, by: 'browser', code, error: 'IndexError: list index out of range' });
  assert.ok(Math.abs(at - Date.now()) < 5000);
  const [line] = (await me.get('/runs')).data.runs;
  assert.ok(!('code' in line) && !('error' in line), 'a list has neither');
  assert.deepEqual((await me.get('/mine')).data, { stars: [], solved: [], tried: [{ slug: SLUGS[0], at, runs: 1 }] });
});

test('somebody else\'s run is not there', async () => {
  const me = browser(), { data: { id } } = await me.run(SLUGS[0]);
  for (const who of [browser(), browser({ from: me.from })]) {
    assert.equal((await who.get(`/runs/${id}`)).code, 'NOT_FOUND');
    assert.equal((await who.drop(`/runs/${id}`)).code, 'NOT_FOUND');
    assert.equal((await who.get('/runs')).data.total, 0);
  }
  for (const bad of ['1', 'zzzzzzzzzz', '../mine', "' OR 1=1", 'MYD3RL5N']) assert.equal((await me.get(`/runs/${encodeURIComponent(bad)}`)).http, 404, bad);
  assert.equal((await me.get(`/runs/${id}`)).http, 200);
});

test('solved is a submit that was accepted, with the last one\'s language and the first one\'s day', async () => {
  const me = browser();
  await me.run(SLUGS[1], { kind: 'run' });
  assert.equal((await me.get('/mine')).data.solved.length, 0, 'trying out is not solving');
  await me.run(SLUGS[1], { lang: 'java', ms: 80 });
  const first = (await me.get('/mine')).data.solved[0];
  later(2 * DAY);
  await me.run(SLUGS[1], { lang: 'c++', ms: 3 });
  await me.run(SLUGS[1], { verdict: 'time-limit', passed: 1 });
  assert.deepEqual((await me.get('/mine')).data.solved, [{ slug: SLUGS[1], at: first.at, lang: 'cpp', langs: ['java', 'cpp'], ms: 3 }]);
  assert.equal(await solvedBy(SLUGS[1]), 0, 'what a browser says doesn\'t count for everybody');
  right();
});

test('a run of our own judge counts for everybody, each person once, and the same one is written once', async () => {
  const me = guest(), one1 = judged(me, SLUGS[2]), ids = await Promise.all([keep(one1), keep(one1), keep(one1)]);
  assert.equal(new Set(ids.map((r) => r.id)).size, 1);
  assert.deepEqual(await keep(one1), ids[0]);
  const { runs, total } = (await me.get('/runs')).data;
  assert.equal(total, 1);
  assert.equal(runs[0].by, 'judge');
  await keep(judged(me, SLUGS[2], { lang: 'java' }));
  assert.equal(await solvedBy(SLUGS[2]), 1);
  assert.deepEqual(await keep(judged(me, 'no-such-question')), { id: null });
  assert.deepEqual(await keep(judged({ owner: 'a:99999', from: '10.1.1.1' }, SLUGS[2])), { id: null }, 'an account that is gone');
  const wrong = { verdict: 'Runtime error', passed: 1, total: 4, ms: 5, memory: null, tests: [{ name: 'empty', group: 'sample', status: 'right' }, { name: 'one row', group: 'hidden', status: 'error', fault: 'ZeroDivisionError' }, { name: 'later', group: 'hidden', status: 'skipped' }] };
  const { id } = await keep(judged(me, SLUGS[3], { result: wrong }));
  const { run } = (await me.get(`/runs/${id}`)).data;
  assert.deepEqual([run.verdict, run.failed, run.error], ['runtime-error', { name: 'one row', group: 'hidden' }, 'ZeroDivisionError']);
  right();
});

test('300 people solve the same question at once, and ten of one address count', async () => {
  await Promise.all(Array.from({ length: 300 }, () => { const me = guest(); return keep(judged(me, SLUGS[4])); }));
  assert.equal(await solvedBy(SLUGS[4]), 300);
  const from = address();
  await Promise.all(Array.from({ length: 30 }, () => { const me = guest(); return keep(judged({ ...me, from }, SLUGS[5])); }));
  assert.equal(await solvedBy(SLUGS[5]), 10);
  right();
});

test('the filters, page after page, give exactly what fits', async () => {
  const me = browser(), made = [], words = ['accepted', 'wrong-answer', 'time-limit'], langs = ['python', 'java', 'cpp'];
  for (let i = 0; i < 36; i++) {
    const run = { verdict: words[i % 3], passed: i % 3 ? 1 : 9, lang: langs[(i >> 1) % 3], kind: i % 2 ? 'run' : 'submit' }, slug = SLUGS[i % 7];
    made.push({ slug, ...run, id: (await me.run(slug, run)).data.id });
  }
  const all = async (filter, limit = 5) => { const out = []; for (let after = ''; after !== null;) { const r = await me.get(`/runs?${filter}&limit=${limit}&after=${after}`); assert.equal(r.http, 200); out.push(...r.data.runs.map((x) => x.id)); assert.ok(r.data.runs.length <= limit); after = r.data.next; if (after === null) assert.equal(r.data.total, out.length); } return out; };
  const expect = async (filter, fits) => assert.deepEqual(await all(filter), made.filter(fits).map((m) => m.id).reverse(), filter);
  const q = questions();
  await expect('', () => true);
  await expect('verdict=accepted', (m) => m.verdict === 'accepted');
  await expect('verdict=wrong-answer,time-limit&lang=java', (m) => m.verdict !== 'accepted' && m.lang === 'java');
  await expect(`slug=${SLUGS[3]}`, (m) => m.slug === SLUGS[3]);
  const { section, level } = q.get(SLUGS[0]);
  await expect(`section=${section}`, (m) => q.get(m.slug).sections.includes(section));
  await expect(`level=${level}&lang=python,cpp`, (m) => q.get(m.slug).level === level && m.lang !== 'java');
  for (const bad of ['verdict=best', 'lang=klingon', 'level=1', 'section=A%20B', 'after=-5']) assert.ok((await me.get(`/runs?${bad}`)).http >= 400, bad);
  assert.equal((await me.get('/runs?slug=no-such')).code, 'NO_QUESTION');
});

test('what makes no sense is refused, and nothing of it is kept', async () => {
  const me = browser(), before = one('SELECT runs FROM algo_totals');
  const bad = [{ verdict: 'great' }, { kind: 'test' }, { lang: 'klingon' }, { passed: 10, total: 9 }, { passed: 2 }, { passed: -1 }, { passed: '9' }, { code: '' }, { code: 5 }, { code: null }, { total: 1e999 }];
  for (const more of bad) { const r = await me.run(SLUGS[0], more); assert.deepEqual([r.http, r.code], [400, 'VALIDATION'], JSON.stringify(more)); }
  assert.equal((await me.run('no-such')).code, 'NO_QUESTION');
  assert.equal((await me.run(SLUGS[0], { code: 'x'.repeat(50_001) })).code, 'TOO_LARGE');
  assert.equal((await me.run(SLUGS[0], { code: 'x'.repeat(400_000) })).http, 413);
  assert.equal((await me.post('/runs', undefined, { raw: '{"slug":' })).http, 400);
  assert.equal(one('SELECT runs FROM algo_totals'), before);
  assert.equal((await me.run(SLUGS[0], { code: '\u0001'.repeat(50_000), error: 'y'.repeat(9000) })).http, 201, 'the longest code fits, however it is written');
  const [{ id }] = (await me.get('/runs')).data.runs;
  assert.equal((await me.get(`/runs/${id}`)).data.run.error.length, 2000);
});

test('a guest keeps the newest runs and codes, and solved ones and tries stay', async () => {
  const me = browser();
  for (let i = 0; i < 60; i++) await me.run(SLUGS[i % 30], { code: `print(${i})`, error: i % 2 ? `error ${i}` : null, verdict: i < 30 ? 'accepted' : 'wrong-answer', passed: i < 30 ? 9 : 0 });
  const [{ id, runs, texts }] = look('SELECT id, runs, texts FROM algo_people ORDER BY id DESC LIMIT 1');
  assert.ok(runs <= 42 && runs >= 40, `${runs} runs`);
  assert.ok(texts <= 21 && texts >= 15, `${texts} texts`);
  const list = (await me.get('/runs?limit=100')).data.runs;
  assert.equal(list.length, runs);
  assert.ok(list[0].hasCode && !list.at(-1).hasCode, 'the newest have their code, the oldest don\'t');
  assert.equal((await me.get(`/runs/${list.at(-1).id}`)).data.run.code, null);
  assert.equal((await me.get('/mine')).data.solved.length, 30);
  assert.equal(one('SELECT SUM(runs) FROM algo_marks WHERE person = ?', id), 60);
  right();
});

test('the same code sent a hundred times lies there once', async () => {
  const me = browser(), before = one('SELECT texts FROM algo_totals');
  for (let i = 0; i < 20; i++) await me.run(SLUGS[i], { code: 'same = True' });
  assert.equal(one('SELECT texts FROM algo_totals') - before, 1);
});

test('the limit of a day, and it begins anew', async () => {
  const me = browser();
  const all = []; for (let i = 0; i < 92; i++) all.push((await me.run(SLUGS[i % 9])).http);
  assert.deepEqual(all.slice(88), [201, 201, 429, 429]);
  const no = await me.run(SLUGS[0]);
  assert.equal(no.code, 'RATE_DAY'); assert.ok(no.headers.get('retry-after') > 0);
  // Emptying doesn't begin the day anew.
  await me.drop('/mine', { sure: true });
  assert.equal((await me.run(SLUGS[0])).http, 429);
  assert.equal((await me.star(SLUGS[9])).http, 200, 'stars go on');
  later(DAY);
  assert.equal((await me.run(SLUGS[0])).http, 201);
  right();
});

test('runs by day, as the day is where somebody lives', async () => {
  const me = browser(), noon = Math.floor((Date.now() + 2 * DAY) / DAY) * DAY + 20 * 3_600_000;       // 20:00 UTC is 01:30 the next day in India
  later(noon - Date.now());
  await me.run(SLUGS[0]); await me.run(SLUGS[0], { verdict: 'wrong-answer', passed: 0 });
  const day = (ms) => new Date(ms).toISOString().slice(0, 10);
  assert.deepEqual((await me.get('/mine/days')).data.days, [{ day: day(noon), runs: 2, accepted: 1 }]);
  assert.deepEqual((await me.get('/mine/days?offset=330')).data.days, [{ day: day(noon + DAY / 2), runs: 2, accepted: 1 }]);
  later(8 * DAY);
  assert.deepEqual((await me.get('/mine/days?weeks=1')).data.days, []);
});

test('solved ones from before come along once, and don\'t count for everybody', async () => {
  const me = browser(), at = Date.now() - 40 * DAY, list = SLUGS.slice(0, 700).map((slug) => ({ slug, at }));
  await me.run(SLUGS[0], { lang: 'java' });
  const r = await me.put('/mine/solved', { solved: [...list, { slug: 'gone', at }, null, 5, { slug: SLUGS[701], at: 'yesterday' }] });
  assert.equal(r.data.solved.length, 701);
  const first = r.data.solved.find((s) => s.slug === SLUGS[0]);
  assert.deepEqual([first.at, first.lang], [at, 'java'], 'the earlier day, and the language that is known');
  assert.deepEqual((await me.put('/mine/solved', { solved: list.map((x) => ({ ...x, at: at + DAY })) })).data, r.data, 'later ones change nothing');
  assert.equal(await solvedBy(SLUGS[300]), 0);
  assert.equal((await me.put('/mine/solved', { solved: Array(3001).fill(list[0]) })).http, 400);
  right();
});

test('runs of two browsers in the same millisecond both stay when they become one person', async () => {
  const pc = browser(), phone = browser();
  await pc.join('samemoment');
  const real = Date.now, frozen = real();
  Date.now = () => frozen;
  try { for (const me of [pc, phone]) for (let i = 0; i < 5; i++) await me.run(SLUGS[i], { code: `${me.key} ${i}` }); } finally { Date.now = real; }
  phone.cookie = pc.cookie;
  const { runs, total } = (await phone.get('/runs')).data;
  assert.equal(total, 10);
  assert.equal(new Set(runs.map((r) => r.id)).size, 10);
  const codes = []; for (const { id } of runs) codes.push((await phone.get(`/runs/${id}`)).data.run.code);
  assert.deepEqual(codes.sort(), [pc, phone].flatMap((me) => Array.from({ length: 5 }, (_, i) => `${me.key} ${i}`)).sort());
  assert.equal(accounts.prepare('SELECT COUNT(*) FROM player_accounts').pluck().get(), 1);
  assert.ok(clock.ahead > 0 && config.LIMITS.runs.guest === 40);
  right();
});
