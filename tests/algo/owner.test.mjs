// What the owner sees: numbers that are the same as what happened, the newest runs, the tables and their sizes. And what
// he never sees: who it was and what they wrote. The same holds for the log.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { DAY, SLUGS, accounts, algo, browser, close, config, judged, keep, later, log, owner, questions, wrongNumbers } from './stand.mjs';
const { guestOwner } = await import('../../services/ml/who.js');
const { askGroqForSql, vetSql } = await import('../../services/admin/dbExplorer.js');
const { browseTable, listTables, runSelect } = await import('../../services/admin/dbTables.js');

after(close);
const vault = browser();
const ask = (url, headers = owner) => vault.ask('GET', `/admin/${url}`, undefined, { headers });

const SECRET = 'zebra_in_the_code', FAULT = 'zebra_in_the_error', NAME = 'zebra_of_a_test';
const people = [browser(), browser(), browser()];
const [S1, S2, S3, S4] = SLUGS;
await people[0].join('zebraowner');
for (let i = 0; i < 4; i++) await people[0].run(S1, { code: `${SECRET} = ${i}`, error: FAULT, verdict: i === 3 ? 'accepted' : 'runtime-error', passed: i === 3 ? 9 : 1, failed: i === 3 ? null : { name: NAME, group: 'own' }, lang: 'java' });
for (const me of people) { await me.star(S2); await me.run(S3, { verdict: 'wrong-answer', passed: 0, kind: 'run', failed: { name: NAME, group: 'hidden' } }); }
later(3 * DAY);
const judge = { ...people[1], owner: guestOwner(people[1].key) };
await keep(judged(judge, S4, { result: { verdict: 'time-limit', passed: 2, total: 5, ms: 900, memory: 5, tests: [{ name: 'ten thousand rows', group: 'hidden', status: 'slow' }] } }));
await keep(judged(judge, S4));
const everything = [...people.flatMap((p) => [p.key, guestOwner(p.key), guestOwner(p.key).slice(2)]), SECRET, FAULT, 'zebraowner', 'Ada zebraowner'];
const clean = (text, where) => { for (const word of everything) assert.ok(!String(text).includes(word), `${where}: ${word}`); };

test('only the owner gets in', async () => {
  for (const url of ['algo', 'algo/questions', 'algo/runs', 'algo/tables']) { assert.equal((await ask(url, {})).http, 401, url); assert.equal((await ask(url)).http, 200, url); }
});

test('the numbers are what happened', async () => {
  const { data } = await ask('algo?days=7');
  assert.deepEqual([data.days, data.byDay.length, data.byDay.at(-1).day], [7, 7, data.to]);
  assert.deepEqual([data.period.runs, data.period.accepted, data.period.stars, data.period.solved], [9, 2, 3, 1]);
  assert.deepEqual([data.now.runs, data.now.stars, data.now.solved, data.now.people, data.now.questions], [9, 3, 1, 3, SLUGS.length]);
  assert.deepEqual(data.byDay.filter((d) => d.runs).map((d) => [d.runs, d.accepted, d.stars, d.solved, d.guests, d.accounts]), [[7, 1, 3, 0, 2, 1], [2, 1, 0, 1, 1, 0]]);
  assert.deepEqual(data.byLang, [{ name: 'python', n: 5 }, { name: 'java', n: 4 }]);
  assert.deepEqual(Object.fromEntries(data.byVerdict.map((v) => [v.name, v.n])), { 'runtime-error': 3, 'wrong-answer': 3, accepted: 2, 'time-limit': 1 });
  assert.deepEqual(Object.fromEntries(data.by.map((v) => [v.name, v.n])), { browser: 7, judge: 2 });
  assert.equal(data.byTopic.reduce((n, t) => n + t.runs, 0), 9);
  assert.equal(data.byTopic.reduce((n, t) => n + t.questions, 0), SLUGS.length);
  const there = new Set([...questions().values()].map((q) => q.level));
  assert.deepEqual(data.byLevel.map((l) => l.name), ['easy', 'medium', 'hard', 'very-hard'].filter((l) => there.has(l)));
  assert.equal(data.byLevel.reduce((n, l) => n + l.questions, 0), SLUGS.length);
  for (const [days, runs] of [[4, 9], [3, 2]]) { const d = (await ask(`algo?days=${days}`)).data; assert.deepEqual([d.period.runs, d.byDay.reduce((n, x) => n + x.runs, 0)], [runs, runs], `${days} days, the first of them as well`); }
  assert.deepEqual(wrongNumbers(), []);
});

test('each question, and the ones nobody solves', async () => {
  const all = (await ask('algo/questions')).data.questions, of = (slug) => all.find((x) => x.slug === slug);
  assert.equal(all.length, SLUGS.length);
  assert.deepEqual(of(S1).ever, { stars: 0, solved: 0, tried: 1, done: 1, runs: 4, accepted: 1 });
  assert.deepEqual(of(S2).ever, { stars: 3, solved: 0, tried: 0, done: 0, runs: 0, accepted: 0 });
  assert.deepEqual(of(S3).ever, { stars: 0, solved: 0, tried: 3, done: 0, runs: 3, accepted: 0 });
  assert.deepEqual([of(S4).ever.solved, of(S4).section, of(S4).level], [1, questions().get(S4).section, questions().get(S4).level]);
});

test('the newest runs of everybody, with filters and pages, and without who', async () => {
  const first = await ask('algo/runs?limit=4');
  assert.deepEqual(first.data.runs.map((r) => [r.slug, r.verdict, r.by, r.who]), [[S4, 'accepted', 'judge', 'guest'], [S4, 'time-limit', 'judge', 'guest'], [S3, 'wrong-answer', 'browser', 'guest'], [S3, 'wrong-answer', 'browser', 'guest']]);
  assert.deepEqual(first.data.runs[1].failed, { name: 'ten thousand rows', group: 'hidden' });
  const rest = await ask(`algo/runs?limit=4&before=${first.data.next}`), last = await ask(`algo/runs?limit=4&before=${rest.data.next}`);
  assert.deepEqual([rest.data.runs.length, last.data.runs.length, last.data.next], [4, 1, null]);
  assert.deepEqual(rest.data.runs[0].failed, { name: null, group: 'hidden' }, 'a name that came from a page is not shown');
  assert.equal((await ask('algo/runs?verdict=runtime-error&lang=java')).data.runs.length, 3);
  assert.equal((await ask(`algo/runs?slug=${S3}`)).data.runs.length, 3);
  assert.equal((await ask('algo/runs?by=judge')).data.runs.length, 2);
  assert.equal((await ask('algo/runs?lang=klingon')).data.runs.length, 0);
  for (const r of [first, rest, last]) { clean(r.text, 'the newest runs'); assert.ok(!r.text.includes(NAME)); assert.ok(!/"(person|id|code|error)"/.test(r.text)); }
});

test('the tables with their rows, and their sizes when they are asked for', async () => {
  const without = (await ask('algo/tables')).data, row = (d, name) => d.tables.find((t) => t.name === name);
  assert.deepEqual(['algo_people', 'algo_runs', 'algo_questions', 'algo_newest', 'algo_judged'].map((n) => row(without, n).rows), [3, 9, SLUGS.length, 9, 2]);
  assert.equal(without.measuredAt, null); assert.equal(row(without, 'algo_runs').bytes, null);
  const { data } = await ask('algo/tables?sizes=yes');
  assert.ok(data.measuredAt > 0 && data.file > 0 && data.most === config.LIMITS.fileBytes);
  for (const t of data.tables) assert.ok(t.bytes >= 4096, t.name);
  assert.ok(data.tables.reduce((n, t) => n + t.bytes, 0) <= data.file + data.log);
});

test('the Database tab shows these tables in words, and not who it was or what they wrote', async (t) => {
  const listed = listTables({ force: true }).filter((x) => x.name.startsWith('algo'));
  assert.deepEqual(listed.map((x) => x.name), ['algo_counts', 'algo_days', 'algo_marks', 'algo_questions', 'algo_runs', 'algo_totals']);
  assert.equal(listed.find((x) => x.name === 'algo_runs').rowCount, 9);
  for (const { name } of listed) { const page = browseTable(name); assert.ok(page.rows.length, name); clean(JSON.stringify(page), name); assert.ok(!JSON.stringify(page).includes(NAME), name); for (const c of page.columns) assert.ok(!['person', 'who', 'failed', 'error', 'code'].includes(c.name), `${name}.${c.name}`); }
  const [best] = browseTable('algo_runs', { orderBy: 'at' }).rows;
  assert.deepEqual([best.question, best.lang, best.verdict, best.by, best.hasCode], [S4, 'python', 'accepted', 'judge', 1]);
  assert.match(best.at, /^2\d{3}-\d\d-\d\dT[\d:.]{12}Z$/);
  assert.equal(runSelect(vetSql("SELECT question, COUNT(*) AS n FROM algo_runs WHERE verdict <> 'accepted' GROUP BY question ORDER BY n DESC").sql).rows.length, 3);
  for (const name of ['algo_people', 'algo_texts', 'algo_used', 'algo_judged', 'algo_newest', 'algo_file.algo_runs', '"algo_file"."algo_runs"', 'ALGO_People']) {
    assert.deepEqual(vetSql(`SELECT * FROM ${name}`), { ok: false, reason: 'Who it was and what they wrote can\'t be looked at here.' }, name);
    assert.throws(() => runSelect(`SELECT * FROM ${name}`), { status: 403 });
    assert.throws(() => browseTable(name), { status: 404 });
  }
  assert.throws(() => runSelect('SELECT person FROM algo_runs'), /no such column/);
  // And what the model outside is told: the columns, and no row.
  const told = [], real = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async (url, o) => (String(url).startsWith('http://127') ? real(url, o) : (told.push(o.body), Response.json({ choices: [{ message: { content: '{"sql":"SELECT 1"}' } }] }))));
  for (const focusTable of [null, ...listed.map((x) => x.name)]) await askGroqForSql('Which question is the hardest?', { focusTable });
  assert.ok(told.length === 7 && told[0].includes('algo_runs') && told[0].includes('verdict'));
  clean(told.join(), 'the prompt'); assert.ok(!told.join().includes(S4), 'no row of it');
});

test('nothing of anybody is in the log, also when something goes wrong', async () => {
  const [me] = people;
  await me.run(S1, { code: `${SECRET}`.repeat(4000) }); await me.post('/runs', undefined, { raw: `{"code":"${SECRET}` }); await me.run(S1, { verdict: FAULT });
  const store = await import('../../services/algo/store.js');
  await assert.rejects(store.write('run', { who: { owner: guestOwner(people[1].key) }, ip: 'x', question: 1, by: 0, run: { code: SECRET, error: FAULT, verdict: null }, now: Date.now() }), { code: 'FAILED' });
  assert.deepEqual(wrongNumbers(), [], 'nothing of it is left');
  await algo.sweep();
  assert.ok(log.some((line) => /Algorithms: run did not work/.test(line)), 'the fault itself is there');
  clean(log.join('\n'), 'the log');
  assert.ok(accounts.open);
});
