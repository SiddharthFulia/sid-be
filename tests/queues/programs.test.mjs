// The programs of visitors in the owner's list of all lines (services/judge/ownerLine.js): what each state is called, what is
// counted for the day, and that nothing but words of ours comes out of the judge's file. Over HTTP: tests/judge/ownerLine.test.mjs.
import assert from 'node:assert/strict';
import path from 'node:path';
import { after, test } from 'node:test';
import '../ownFolder.mjs';

process.env.JUDGE_DATA_DIR = path.resolve('data/judge');
const store = await import('../../services/judge/store.js'), { ownerLine } = await import('../../services/judge/ownerLine.js');
const { LANGUAGES } = await import('../../services/judge/languages.js');
const { lineNow, one, page } = await import('../../services/queues/view.js'), { story } = await import('../../services/queues/story.js');
after(() => store.closeTables());

const SLUG = 'missing-number-from-zero-to-n', DAY = 86_400_000, T = Date.now() - 60_000;
const result = { verdict: 'accepted', passed: 1, total: 1, ms: 1, memory: 1, tests: [] };
let nth = 0;
const add = (more = {}) => { const id = store.newId(); nth += 1; store.add({ id, owner: 'k:o', ip: 'i', kind: 'submit', lang: 'cpp', version: 'gcc15-23', slug: SLUG, same: `s${nth}`, guess: 900, queuedAt: T + nth, ...more }, { files: [] }); return id; };
const begun = (more) => { const id = add(more); assert.ok(store.claim(id, 'j') && store.begin(id, 'j', T + 500)); return id; };
const ended = (how, more) => { const id = begun(more); assert.ok(store.end(id, 'j', { result, ...how }, T + 1500)); return id; };
const look = (id) => one(`program-${id}`), line = (since = T - 1000) => lineNow('program', since);
const list = (filter) => page({ queue: 'program', ...filter }).items;

test('before anybody has pressed there is a line with nothing in it, and no file is made for it', () => {
  assert.deepEqual([store.isThere(), line().waiting, line().working, line().finishedToday, list().length, look('x'.repeat(22)), store.isThere()], [false, 0, 0, 0, 0, null, false]);
});

test('each state has its word, and an attempt is one that was really begun', () => {
  const say = (id) => { const m = look(id); return [m.state, m.attempt, list({ state: m.state }).some((i) => i.id === m.id)]; };
  const id = add();
  assert.deepEqual(say(id), ['queued', 0, true]);
  store.claim(id, 'j'); assert.deepEqual(say(id), ['queued', 0, true], 'only prepared');
  store.giveBack(id, 'j', { free: true }); assert.deepEqual(say(id), ['queued', 0, true]);
  store.claim(id, 'j'); store.begin(id, 'j'); assert.deepEqual(say(id), ['processing', 1, true]);
  store.giveBack(id, 'j', { free: true }); assert.deepEqual(say(id), ['queued', 1, true], 'cut off by a restart');
  store.claim(id, 'j'); assert.deepEqual(say(id), ['queued', 1, true]);
  store.begin(id, 'j'); assert.deepEqual(say(id), ['processing', 2, true]);
  store.end(id, 'j', { result }); assert.deepEqual(say(id), ['finished', 2, true]);
  const same = add({ status: 'done', made: id, finishedAt: Date.now() }); assert.deepEqual(say(same), ['finished', 0, true], 'it got the result of another one');
  const broken = ended({ status: 'failed', code: 'BROKEN', result: null }); assert.deepEqual(say(broken), ['failed', 1, true]); assert.match(look(broken).error, /not the program's fault/);
  const waiting = add(); store.endWaiting(waiting, 'done', null, result); assert.deepEqual(say(waiting), ['stopped', 0, true], 'by its visitor, before it began');
  const busy = begun(); store.askStop(busy); store.end(busy, 'j', { result }); assert.deepEqual(say(busy), ['stopped', 1, true]);
  const left = add({ kind: 'run' }); store.endWaiting(left, 'failed', 'LEFT'); assert.deepEqual(say(left), ['stopped', 0, true]); assert.match(look(left).error, /Nobody was listening/);
  const { finishedToday, failedToday, waiting: waits, working, typicalMs, lastError } = line();
  assert.deepEqual([finishedToday, failedToday, waits, working, lastError.text === look(broken).error], [2, 1, 0, 0, true]); assert.ok(typicalMs >= 0);
  for (const state of ['queued', 'processing', 'finished', 'failed', 'stopped']) assert.ok(list({ state }).every((m) => m.state === state), state);
});

test('the day is counted beyond the hour that a run is kept, and only since it began', () => {
  const was = line().finishedToday, id = ended();
  assert.equal(line().finishedToday, was + 1);
  store.tables().db.prepare('DELETE FROM runs').run();
  assert.deepEqual([look(id), list().length, line().finishedToday, line().failedToday, line().typicalMs], [null, 0, was + 1, 1, null]);
  assert.deepEqual([line(Date.now() + DAY).finishedToday, line().keptMs], [0, 3_600_000]);
  store.tidy(Date.now() + 2 * DAY); assert.equal(line().finishedToday, was + 1);
  while (store.tidy(Date.now() + 4 * DAY)); assert.equal(line().finishedToday, 0);
});

test('what somebody deletes is out of the list, and one that ran until then is not called finished', () => {
  const was = line().finishedToday, ids = [begun({ owner: 'k:gone' }), add({ owner: 'k:gone' }), ended({}, { owner: 'k:gone' })];
  store.dropAll('k:gone');
  assert.deepEqual([...ids.map(look), list().length, line().working, line().waiting, line().finishedToday], [null, null, null, 0, 0, 0, was + 1]);
});

test('only words of ours come out, also when something else stands in the table', () => {
  const id = ended({ status: 'failed', code: 'BROKEN', result: null }), BAD = 'zebra-violin-7714', { db } = store.tables();
  const keys = ['attempt', 'body', 'can', 'error', 'finishedAt', 'id', 'job', 'label', 'order', 'own', 'queue', 'queuedAt', 'startedAt', 'state', 'tookMs', 'worker'];
  db.prepare('UPDATE runs SET owner = @bad, ip = @bad, same = @bad, judge = @bad, saved = @bad, made = @bad, slug = @bad, code = @bad, kind = @bad, lang = @bad, version = @bad WHERE id = @id').run({ id, bad: BAD });
  db.prepare('UPDATE orders SET body = @bad').run({ bad: BAD });
  const whole = look(id), all = JSON.stringify([whole, list(), list({ state: 'failed' }), line(), story('program', id)]);
  assert.ok(!all.includes('zebra'), all);
  assert.deepEqual([Object.keys(whole).sort(), whole.order], [keys, { kind: null, model: null, size: null, seconds: null, text: null }]);
  assert.deepEqual(Object.keys(ownerLine.fields).sort(), ['attempt', 'error', 'kind', 'lang', 'queuedAt', 'text', 'version'], 'nothing else is asked for');
  for (const word of ['owner', 'ip', 'same', 'judge', 'saved', 'made']) assert.ok(!Object.values(ownerLine.fields).some((sql) => new RegExp(`\\b${word}\\b`).test(sql)), word);
});

test('the question and the language are in words', () => {
  const order = (more) => look(add(more)).order, language = (lang, version) => order({ lang, version }).language;
  assert.deepEqual(order({ kind: 'run' }), { kind: 'Run', model: null, size: null, seconds: null, text: 'Missing number from zero to n', language: 'C++23, GCC 15' });
  assert.deepEqual([order({ slug: null, kind: 'program' }).text, order({ slug: null, kind: 'program' }).kind, order({ slug: 'no-such-question' }).text], [null, 'Own program', null]);
  assert.deepEqual([language('js', '24'), language('python', '3.14'), language('python', 'pypy3.12'), language('csharp', '14'), language('java', '21')], ['JavaScript, Node.js 24', 'Python 3.14', 'Python, PyPy 3.12', 'C# 14, .NET 10', 'Java 21']);
  for (const l of LANGUAGES) for (const v of l.versions) assert.ok(language(l.id, v.id).startsWith(l.name), `${l.id} ${v.id}`);
});

test('they stand apart: without their line chosen only a search finds one', () => {
  const id = add(), has = (filter) => page(filter).items.some((m) => m.queue === 'program');
  assert.deepEqual([has({}), has({ state: 'queued' }), has({ queue: 'program' }), has({ q: id.slice(0, 8) }), line().apart, lineNow('agents', T).apart, lineNow('mesh', T).keptMs], [false, false, true, true, true, undefined, null]);
});

test('its log: no place in the line is told, because the next one isn\'t the oldest', () => {
  const log = (id) => story('program', id), steps = (id) => log(id).lines.map((l) => l.step), id = add();
  assert.deepEqual([steps(id), log(id).lines[1].say, 'before' in log(id).lines[1]], [['received', 'line'], 'It waits for its turn.', false]);
  store.claim(id, 'j'); store.begin(id, 'j'); store.end(id, 'j', { result }); assert.deepEqual([steps(id), log(id).end], [['received', 'taken', 'finished'], true]);
});

test('a file of the judge that can\'t be read hides only its own line', () => {
  add(); const { db } = store.tables(), names = ['runs', 'ended'];
  for (const n of names) db.exec(`ALTER TABLE ${n} RENAME TO ${n}_gone`);
  assert.deepEqual([line().waiting, line().finishedToday, list().length, look('x'.repeat(22)), lineNow('agents', T).waiting], [0, 0, 0, null, 0]);
  for (const n of names) db.exec(`ALTER TABLE ${n}_gone RENAME TO ${n}`);
  assert.ok(line().waiting > 0);
});

test('with an hour full of runs no question reads the whole table, and a look takes a moment', () => {
  const { db } = store.tables(), asked = new Set(), prepare = db.prepare.bind(db);
  db.transaction(() => { for (let i = 0; i < 10_000; i++) add({ status: i % 50 ? 'done' : 'failed', made: i % 3 ? null : 'x', finishedAt: T + i }); })();
  db.exec('ANALYZE');
  db.prepare = (sql) => { asked.add(sql); return prepare(sql); };
  const from = performance.now(), ROUNDS = 5;
  for (let i = 0; i < ROUNDS; i++) { page({ queue: 'program' }); line(); }
  const ms = (performance.now() - from) / ROUNDS;
  page({ queue: 'program', q: 'a' }); look('a'.repeat(22)); db.prepare = prepare;
  const names = { since: 1, at: 1, limit: 1, q: 'a', key: 'a', from: 1 };
  const slow = [...asked].flatMap((sql) => prepare(`EXPLAIN QUERY PLAN ${sql}`).all(Object.fromEntries(Object.entries(names).filter(([n]) => sql.includes(`@${n}`)))).filter((r) => /^SCAN (t|runs)\b(?!.*USING (COVERING )?INDEX)/.test(r.detail)).map((r) => `${r.detail} <- ${sql}`));
  assert.ok(asked.size > 8, `${asked.size} questions`); assert.deepEqual(slow, []);
  console.log(`a look at 10,000 runs: ${ms.toFixed(1)} ms`);
  assert.ok(ms < 400, `${ms} ms`);
});
