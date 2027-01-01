// From the press to the last event, over HTTP, with an API and a judge in processes of their own. Most programs are of straw
// (room.mjs): what real ones do is tested in press.test.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test, { after, before } from 'node:test';
import Database from 'better-sqlite3';
import '../ownFolder.mjs';
import * as code from './code.mjs';
import { quit, sleep, startStack } from './stack.mjs';
import { stateHere } from '../../services/judge/questions.js';

const { SLUG } = code;
const submit = (text, more = {}) => ({ lang: 'js', slug: SLUG, kind: 'submit', code: text, ...more });
const run = (text, more = {}) => submit(text, { kind: 'run', ...more });
const types = (events) => events.map((e) => e.type);
const last = (events) => events.findLast((e) => e.type === 'done' || e.type === 'failed');
const fine = (end) => assert.equal(end?.verdict, 'accepted', JSON.stringify(end)?.slice(0, 700));
let stack;
before(async () => { stack = await startStack(); });
after(() => stack.close());

test('GET /languages says what runs here, and the limits', async () => {
  const { http, data } = await stack.person().call('GET', '/languages');
  assert.equal(http, 200);
  assert.equal(data.ready, true);
  assert.deepEqual(data.languages.map((l) => [l.id, l.ready, l.versions.filter((v) => v.default).map((v) => v.id).join()]), [['js', true, '24'], ['python', true, '3.14'], ['cpp', false, '']]);
  assert.deepEqual(Object.keys(data.queue).sort(), ['running', 'slots', 'waiting']);
  assert.ok(data.limits.perMinute > 0 && data.limits.left.runs === data.limits.perDay && data.limits.left.seconds === data.limits.secondsPerDay);
});

test('a submit comes live, test by test, and ends with the result', async () => {
  const me = stack.person(), { id, position, estimateMs } = await me.post(submit(code.straw(5)));
  assert.match(id, /^[\w-]{22}$/);
  assert.ok(position >= 1 && estimateMs >= 0);
  const events = await me.watch(id), told = events.filter((e) => e.seq), end = told.at(-1);
  assert.ok(events.ended);
  assert.deepEqual([told[0].type, end.type, end.verdict, events.at(-1).type], ['compiling', 'done', 'accepted', 'saved']);
  assert.equal(told.filter((e) => e.type === 'test').length, end.total);
  assert.deepEqual(told.map((e) => e.seq), [...told.map((e) => e.seq)].sort((a, b) => a - b));
  assert.ok(told[1].came < end.came, 'not everything at once');
  // Coming back when it is over: the end has everything in it.
  const [again, saved] = await me.watch(id);
  assert.deepEqual([again.seq, again.type, again.tests, saved.type], [end.seq, 'done', end.tests, 'saved']);
  assert.deepEqual(types(await me.watch(id, { after: told[3].seq })), ['done', 'saved']);
  assert.deepEqual(told.filter((e) => e.type === 'test').map(({ seq, type, n, at, came, ...t }) => t), end.tests);
  assert.deepEqual(types(await me.watch(id, { after: end.seq })), ['saved']);
});

test('the same program with the same tests is answered from memory', async () => {
  const text = code.straw(), first = (await stack.person().press(submit(text))).find((e) => e.type === 'done'), me = stack.person(), from = Date.now();
  const { id, position } = await me.post(submit(text)), events = await me.watch(id);
  assert.equal(position, 0);
  assert.ok(Date.now() - from < 3000);
  const done = events.find((e) => e.type === 'done');
  assert.deepEqual([done.verdict, done.same, done.ms], [first.verdict, true, first.ms]);
  assert.equal(done.tests.length, done.total);
  assert.ok(!(await stack.person().press(run(text))).find((e) => e.type === 'done').same, 'other tests are another question');
  const slow = code.straw(0, 'slow'), order = run(slow, { only: ['Only the 0'] });
  await stack.person().press(order);
  assert.ok(!(await stack.person().press(order)).find((e) => e.type === 'done').same, 'who was too slow may try again');
});

test('a connection that is lost in the middle', async () => {
  const me = stack.person(), { id } = await me.post(run(code.straw(1000), { only: ['Only the 0', 'Only the 1'] }));
  const first = await me.watch(id, { stopAt: (e) => e.type === 'test' }), rest = await me.watch(id, { after: first.at(-1).seq });
  assert.equal(first.ended, false);
  assert.deepEqual(rest.filter((e) => e.type === 'test').map((e) => e.n), [1]);
  assert.equal(rest.find((e) => e.type === 'done').verdict, 'accepted');
});

test('stopping while it waits and while it runs', async () => {
  const me = stack.person(), busy = [stack.person(), stack.person()];
  const held = await Promise.all(busy.map((p) => p.post(run(code.straw(50_000)))));
  await stack.until('both at work', () => stack.ask("SELECT id FROM runs WHERE status = 'running' AND startedAt IS NOT NULL").length === 2);
  const { id, position } = await me.post(submit(code.straw())), watched = me.watch(id);
  assert.equal(position, 1);
  assert.equal((await me.call('DELETE', `/runs/${id}`)).data.stopped, true);
  const done = (await watched).find((e) => e.type === 'done');
  assert.deepEqual([done.verdict, done.stopped, done.total], ['stopped', true, 0]);
  const from = Date.now(), last = busy[0].watch(held[0].id);
  await Promise.all(busy.map((p, i) => p.call('DELETE', `/runs/${held[i].id}`)));
  const end = (await last).at(-1);
  assert.deepEqual([end.type, end.verdict, end.stopped], ['done', 'stopped', true]);
  assert.ok(Date.now() - from < 8000, `stopped after ${Date.now() - from} ms`);
  await stack.until('nothing at work', () => !stack.ask("SELECT id FROM runs WHERE status IN ('queued', 'running')").length);
});

test('nobody sees or stops the run of somebody else', async () => {
  const { id } = await stack.person().post(submit(code.straw())), other = stack.person();
  assert.equal((await other.watch(id)).http, 404);
  assert.equal((await other.call('DELETE', `/runs/${id}`)).http, 404);
  assert.equal((await other.watch('x'.repeat(22))).http, 404);
  assert.equal((await other.watch('../../etc')).http, 404);
});

test('orders that make no sense are sent back with a sentence', async () => {
  const me = stack.person(), good = submit(code.GOOD), bad = [
    ['lang', { lang: 'cobol' }], ['lang', { lang: 'cpp' }], ['version', { version: '99' }], ['code', { code: '  ' }], ['code', { code: 5 }], ['code', { code: 'x'.repeat(65 * 1024) }], ['slug', { slug: 5 }], ['slug', { slug: null }],
    ['kind', { kind: 'all' }], ['kind', { only: ['Only the 0'] }], ['own', { kind: 'run', own: 'x' }], ['own', { kind: 'run', own: Array(13).fill({}) }], ['only', { kind: 'run', only: [] }],
    ['tests', { slug: undefined }], ['tests', { slug: undefined, tests: [{}] }], ['time', { slug: undefined, tests: [{ input: '' }], time: 60000 }], ['memory', { slug: undefined, tests: [{ input: '' }], memory: 1 }],
  ];
  for (const [field, change] of bad) {
    const r = await me.call('POST', '/runs', { ...good, ...change });
    assert.deepEqual([r.http, r.code, r.field], [400, 'VALIDATION', field], JSON.stringify(change).slice(0, 80));
    assert.match(r.message, /^[A-Z].*\.$/);
  }
  const end = (await me.press(run(code.GOOD, { own: [{ [code.ARG]: 'abc' }] }))).at(-1);
  assert.deepEqual([end.type, end.code], ['failed', 'INPUT']);
  assert.match(end.message, /^Your input 1: /);
});

test('the page has another version of a question than the server, newer or older, or one the server doesn\'t have', async () => {
  const me = stack.person(), good = submit(code.GOOD), count = () => stack.ask('SELECT COUNT(*) AS n FROM runs')[0].n, before = count(), state = stateHere(good.slug, 'js');
  for (const change of [{ state: 'abc.2000.256' }, { state: state.replace(/\d+$/, '64') }, { state: stateHere(good.slug, 'cpp') }, { state: null }, { slug: 'no-such-question', state }, { slug: 'no-such-question' }, { slug: '__proto__' }]) {
    const r = await me.call('POST', '/runs', { ...good, ...change });
    assert.deepEqual([r.http, r.code], [409, 'QUESTION'], JSON.stringify(change));
    assert.match(r.message, /^This question is not the same .* load the page again\./);
  }
  const left = async () => (await me.call('GET', '/languages')).data.limits.left.runs, had = await left();
  assert.equal(count(), before, 'nothing of it stands in the line');
  fine(last(await me.press({ ...good, state })));
  assert.equal(await left(), had - 1, 'and only the one that ran was counted');
});

test('the server gets new questions while somebody waits: the press ends with that, and its page knows what to do', async () => {
  const busy = [stack.person(), stack.person()], held = await Promise.all(busy.map((p) => p.post(run(code.straw(50_000)))));
  await stack.until('both at work', () => stack.ask("SELECT id FROM runs WHERE status = 'running' AND startedAt IS NOT NULL").length === 2);
  // What a server with the other questions has written down.
  const changes = [{ state: 'abc.2000.256' }, { slug: 'a-question-that-was-removed' }], people = changes.map(() => stack.person()), ids = [];
  for (const p of people) ids.push((await p.post(submit(code.straw()))).id);
  const heard = people.map((p, i) => p.watch(ids[i])), file = new Database(path.join(stack.cwd, 'data', 'judge', 'judge.db'));
  try {
    for (const [i, change] of changes.entries()) {
      const order = JSON.parse(file.prepare('SELECT body FROM orders WHERE id = ?').get(ids[i]).body);
      assert.equal(order.state, stateHere(SLUG, 'js'), 'the line knows which version it was meant for, also when the page said none');
      file.prepare('UPDATE orders SET body = ? WHERE id = ?').run(JSON.stringify({ ...order, ...change }), ids[i]);
    }
  } finally { file.close(); }
  for (const [i, { id }] of held.entries()) await busy[i].call('DELETE', `/runs/${id}`);
  for (const events of await Promise.all(heard)) {
    const end = last(events);
    assert.deepEqual([end.type, end.code], ['failed', 'QUESTION'], JSON.stringify(end));
    assert.match(end.message, /load the page again/);
  }
  assert.deepEqual(ids.map((id) => stack.ask('SELECT attempt FROM runs WHERE id = ?', id)[0].attempt), [1, 1], 'nobody tries it again');
  assert.ok(!/a press broke/.test(stack.judge.log), stack.judge.log.slice(-1500));
});

test('only our own page comes in', async () => {
  const me = stack.person(), order = submit(code.GOOD);
  assert.equal((await me.call('POST', '/runs', order, { origin: 'https://somewhere.example' })).http, 403);
  assert.equal((await me.call('POST', '/runs', order, { 'x-player': '' })).http, 403);
  assert.equal((await me.call('POST', '/runs', order, { 'x-client-key': 'short' })).http, 400);
});

test('with one place nobody runs beside somebody else, and the next one is ready at once', async () => {
  const own = await startStack({ env: { JUDGE_SLOTS: '1' } });
  try {
    const all = await Promise.all([1, 2, 3].map(async () => (await own.person().press(run(code.straw(700), { only: ['Only the 0', 'Only the 1'] }))).filter((e) => e.seq)));
    const turns = all.map((events) => [events[0].at, events.at(-2).at, events.map((e) => e.type).join()]).sort((a, b) => a[0] - b[0]);
    for (const [i, [begun, , told]] of turns.entries()) { assert.equal(told, 'compiling,test,test,done'); if (i) assert.ok(begun >= turns[i - 1][1], 'one after the other'); }
    assert.equal(own.ask('SELECT id FROM runs WHERE turn > 1').length, 0);
  } finally { await own.close(); }
});

test('too many requests are told no before anything of them is read', async () => {
  const own = await startStack({ judge: false, env: { JUDGE_IP_CALLS_PER_MINUTE: '4' } });
  try {
    const me = own.person({ ip: '203.0.113.30' }), said = [];
    for (let i = 0; i < 10; i++) said.push((await me.call('GET', '/languages')).http);
    // The minute may end in between, once.
    assert.ok(said.includes(200) && said.filter((s) => s === 429).length >= 2, said.join());
    await own.until('no', async () => (await me.call('GET', '/languages')).http === 429);
    const no = await fetch(`${own.base}/runs`, { method: 'POST', headers: { origin: 'http://localhost:3170', 'x-player': '1', 'content-type': 'application/json', 'x-real-ip': '203.0.113.30' }, body: '{ this is no JSON' });
    assert.deepEqual([no.status, (await no.json()).code, Number(no.headers.get('retry-after')) > 0], [429, 'RATE_MINUTE', true]);
    assert.equal((await own.person().call('GET', '/languages')).http, 200, 'somebody else');
  } finally { await own.close(); }
});

test('who came first gets the place first, also when the room of the next one is ready sooner', async () => {
  const own = await startStack({ env: { JUDGE_SLOTS: '1' } });
  try {
    const first = await own.person().post(run(`${code.straw(50)}\n// late 900`, { only: ['Only the 0'] })), second = await own.person().post(run(code.straw(2500), { only: ['Only the 0'] }));
    await own.until('both are over', () => own.ask("SELECT id FROM runs WHERE status = 'done'").length === 2);
    const [a, b] = [first, second].map(({ id }) => own.ask('SELECT startedAt, finishedAt FROM runs WHERE id = ?', id)[0]);
    assert.ok(a.finishedAt <= b.startedAt, JSON.stringify([a, b]));
  } finally { await own.close(); }
});

test('one that was only prepared lets somebody go first who had less of the place', async () => {
  const own = await startStack({ env: { JUDGE_SLOTS: '1', JUDGE_ROUND_MS: '300' } });
  try {
    const ip = '203.0.113.20', busy = Array.from({ length: 3 }, () => own.person({ ip })), began = [];
    const long = busy.map((p, i) => p.press(run(code.straw(2500), { only: ['Only the 0'] })).then((events) => { began.push([`busy ${i}`, events.find((e) => e.type === 'compiling').at]); return events; }));
    await own.until('prepared', () => own.ask("SELECT id FROM runs WHERE status = 'running'").length === 2);
    assert.equal(own.ask("SELECT id FROM runs WHERE status = 'done'").length, 0, 'while the first one runs, also right after the judge has started');
    await sleep(400);
    const other = await own.person().press(run(code.straw(50), { only: ['Only the 0'] }));
    const all = await Promise.all(long);
    const second = began.sort((a, b) => a[1] - b[1])[1][1];
    assert.ok(other.find((e) => e.type === 'compiling').at < second, 'the other one goes before the second of them');
    for (const events of [...all, other]) { assert.equal(events.at(-1).verdict, 'accepted'); assert.ok(!events.some((e) => e.type === 'compiling' && e.again), 'nobody hears of a second beginning that was none'); }
  } finally { await own.close(); }
});

test('a Submit uses what the compiler made for the Run, until its visitor deletes what they have here', async () => {
  const own = await startStack();
  try {
    const me = own.person(), text = code.straw(5), times = () => fs.readFileSync(path.join(own.cwd, 'data', 'judge', 'compiled.txt'), 'utf8').split('\n').length - 1;
    const first = await me.post(run(text, { only: ['Only the 0'] }));
    await me.watch(first.id);
    assert.equal(times(), 1);
    assert.equal((await me.press(submit(text))).find((e) => e.type === 'done').verdict, 'accepted');
    assert.equal(times(), 1);
    await own.person().press(run(text, { only: ['Only the 1'] }));
    assert.equal(times(), 2, 'another visitor');
    own.api.send({ forget: first.id });
    await own.until('deleted', () => !own.ask("SELECT id FROM runs WHERE id = ? AND owner <> ''", first.id).length);
    await me.press(run(text, { only: ['Sample 1'] }));
    assert.equal(times(), 3);
    // The switch turns it off.
    await quit(own.judge);
    await own.startJudge({ JUDGE_KEEP_BUILT: '0' });
    for (const only of [['Only the 0'], ['Only the 1']]) await me.press(run(code.straw(6), { only }));
    assert.equal(times(), 5);
  } finally { await own.close(); }
});

test('whoever leaves a run gives up the place, a submit goes on', async () => {
  const own = await startStack({ env: { JUDGE_AWAY_MS: '1200', JUDGE_SLOTS: '1' } });
  try {
    const [busy, leaves, stays] = [own.person(), own.person(), own.person()];
    const long = busy.press(run(code.straw(6000), { only: ['Only the 0'] }));
    await own.until('at work', () => own.ask("SELECT id FROM runs WHERE status = 'running'").length === 1);
    // The next one is prepared already, so it is the one behind that waits.
    const second = own.person().press(run(code.straw(1000), { only: ['Only the 0'] }));
    await own.until('prepared', () => own.ask("SELECT id FROM runs WHERE status = 'running'").length === 2);
    const gone = await leaves.post(run(code.straw())), kept = await stays.post(submit(code.straw()));
    await Promise.all([long, second]);
    await own.until('the submit is done', () => own.ask("SELECT status FROM runs WHERE id = ? AND status = 'done'", kept.id).length);
    assert.deepEqual(own.ask('SELECT status, code FROM runs WHERE id = ?', gone.id), [{ status: 'failed', code: 'LEFT' }], JSON.stringify(own.ask('SELECT status, code, turn, guess, queuedAt, startedAt, finishedAt FROM runs ORDER BY queuedAt')));
    const end = (await leaves.watch(gone.id)).at(-1);
    assert.deepEqual([end.type, end.code], ['failed', 'LEFT']);
  } finally { await own.close(); }
});

test('nothing of a program is in a log', async () => {
  const me = stack.person(), word = 'a-word-that-is-only-in-my-program';
  await me.press(run(code.fresh(code.untilMany('') + `\nconsole.log("${word}"); throw new Error("${word}")`)));
  await sleep(100);
  for (const { log } of [stack.api, stack.judge]) assert.ok(!log.includes(word) && !log.includes(me.key) && !log.includes(me.ip));
});
