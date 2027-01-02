// One press in a room without walls: what every way to end looks like, in both kinds of presses.
import '../ownFolder.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test, { after } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.JUDGE_FENCE_MS ??= '300';
process.env.JUDGE_MAKE_MS ??= '12000';
process.env.JUDGE_START_MS ??= '12000';
const { DATA_DIR, PRESS } = await import('../../services/judge/config.js');
const { answerer, readBack } = await import('../../services/judge/answers.js');
const { stdinOf } = await import('../../services/judge/shared/code/judged.js');
const { withoutMarks } = await import('../../services/judge/shared/code/languages.js');
const { Maker } = await import('../../services/judge/maker.js');
const { Broken, Refused, Stopped, fateOf, press } = await import('../../services/judge/press.js');
const { Built } = await import('../../services/judge/built.js');
const { Budget, briefOf, finished, short } = await import('../../services/judge/short.js');
const { crashSaid } = await import('../../services/judge/shared/code/mistakes.js');
const rooms = await import('./room.mjs');
const code = await import('./code.mjs');

const MANY = Array.from({ length: 60 }, (_, i) => i);
const theirs = new Maker(), { ARG, SLUG } = code;
after(() => theirs.close());
fs.mkdirSync(DATA_DIR, { recursive: true });
const go = async (order, signal = new AbortController().signal, maker = theirs) => {
  const events = [], file = rooms.LANGUAGES.find((l) => l.id === (order.lang ?? 'js')).file;
  const result = await press({ order: { lang: 'js', version: '24', slug: SLUG, kind: 'submit', file, ...order }, rooms, maker, signal, tell: (e) => events.push(e) });
  return { result, events };
};
const statuses = ({ result }) => result.tests.map((t) => t.status);
const trouble = (what) => fs.writeFileSync(path.join(DATA_DIR, 'trouble.json'), JSON.stringify(what));

test('a good solution passes every test, in both languages, and hidden tests show nothing of themselves', async () => {
  for (const order of [{ code: code.GOOD }, { lang: 'python', version: '3.14', code: code.GOOD_PY }]) {
    const { result, events } = await go(order);
    assert.equal(result.verdict, 'accepted', JSON.stringify(result).slice(0, 600));
    assert.ok(result.total > 15 && result.passed === result.total);
    assert.equal(events[0].type, 'compiling');
    assert.deepEqual(events.slice(1).map((e) => e.n), result.tests.map((_, n) => n), 'each test is told once, in order');
    assert.ok(result.tests.some((t) => t.group === 'sample') && result.tests.some((t) => t.group === 'hidden'));
    for (const t of result.tests) {
      assert.ok(t.ms >= 0 && t.ms < 500 && t.memory === 1 && t.limit >= 1000 && t.name, JSON.stringify(t));
      if (t.group === 'hidden') assert.ok(!('got' in t || 'want' in t || 'gotCut' in t || 'output' in t || 'breaks' in t), 'a hidden test stays hidden');
      else assert.deepEqual(t.got, t.want);
    }
  }
});

test('a wrong solution is wrong everywhere and a submit still goes on to the end', async () => {
  const { result } = await go({ code: code.WRONG });
  assert.equal(result.verdict, 'wrong');
  assert.equal(result.passed, 0);
  assert.ok(!statuses({ result }).includes('skipped'));
  const open = await go({ code: code.WRONG, open: true });
  assert.ok(open.result.tests.every((t) => t.got === -5 && typeof t.want === 'number'), 'opened, the hidden ones show what was asked');
  assert.ok(open.result.tests.some((t) => t.group === 'hidden' && t.breaks));
});

test('a loop without an end: it is stopped, and nothing more is tried', async () => {
  const submit = await go({ code: code.untilMany('for (;;) {}') });
  assert.equal(submit.result.verdict, 'time');
  const at = statuses(submit).indexOf('slow');
  assert.ok(at > 0 && submit.result.tests[at].ms >= 2000 && submit.result.tests[at].fault.fault === 'cut', JSON.stringify(submit.result.tests[at]));
  assert.ok(statuses(submit).slice(at + 1).every((s) => s === 'skipped'));
  assert.equal(submit.events.filter((e) => e.type === 'test').length, at + 1, 'skipped ones are not told one by one');
  const run = await go({ kind: 'run', code: code.ENDLESS, only: ['Only the 0', 'Only the 1'] });
  assert.deepEqual([run.result.total, run.result.verdict, ...statuses(run)], [2, 'time', 'slow', 'skipped']);
  const own = await go({ kind: 'program', slug: undefined, code: 'for (;;) {}', tests: Array(3).fill({ input: '' }), time: 1000, memory: 64 });
  assert.deepEqual([statuses(own), own.result.tests[0].fault.fault], [['slow', 'skipped', 'skipped'], 'cut']);
});

test('a right answer that comes after the limit is too slow, and nothing more is tried', async () => {
  const run = await go({ kind: 'run', code: code.late(3300), only: ['Only the 0', 'Only the 1'], open: true });
  assert.deepEqual([...statuses(run), run.result.tests[0].fault.fault, run.result.tests[0].got], ['slow', 'skipped', 'slow', 1]);
  const { result } = await go({ code: code.late(2300) });
  assert.deepEqual([result.verdict, result.tests[0].status, result.tests[0].fault.fault, result.passed], ['time', 'slow', 'slow', 0]);
  assert.ok(result.tests[0].ms > result.tests[0].limit);
  assert.ok(result.tests.slice(1).every((t) => t.status === 'skipped'));
});

test('a test that is only a little too slow gets a second try, and the better time counts', async () => {
  // The first process takes 2.3 s, and the second one doesn't: it finds a sign of the first.
  const sign = path.join(DATA_DIR, 'second-try'), once = code.GOOD.replace('{', `{ const fs = require('fs'); if (!fs.existsSync(${JSON.stringify(sign)})) { fs.writeFileSync(${JSON.stringify(sign)}, ''); for (const end = Date.now() + 2300; Date.now() < end;); }`);
  const { result, events } = await go({ kind: 'run', code: once, only: ['Only the 0', 'Only the 1'] });
  assert.ok(fs.existsSync(sign));
  assert.deepEqual([result.verdict, ...statuses({ result })], ['accepted', 'right', 'right'], JSON.stringify(result.tests));
  assert.equal(events.length, 3, 'nobody hears of the first try');
});

test('however much a program prints, its result stays small', async () => {
  const zeros = "process.stdout.write('\\0'.repeat(60000)); process.stderr.write('\\0'.repeat(5000))";
  const { result } = await go({ kind: 'program', slug: undefined, code: zeros, tests: Array(3).fill({ input: '' }), time: 9000, memory: 64 });
  const bytes = (v) => Buffer.byteLength(JSON.stringify(v)), { first, other, all, most } = PRESS.result;
  assert.ok(result.tests[0].output.length > 3000 && bytes(result.tests[0]) < first + 3000 && result.tests.slice(1).every((t) => t.output.length > 500 && bytes(t) < other + 3000), result.tests.map(bytes).join());
  // However many tests, and whatever a program says about itself.
  const evil = '\0'.repeat(60_000), test = (status) => ({ name: 'a', group: 'own', status, ms: 1, memory: 1, limit: 1, output: evil, stderr: evil, got: 'g'.repeat(1900), want: 'w'.repeat(1900), changed: evil, fault: { fault: evil, text: evil, line: 3 } });
  for (const list of [Array(40).fill('wrong'), [...Array(39).fill('right'), 'wrong']]) {
    const budget = new Budget(), tests = list.map((s) => budget.take(test(s))), worst = tests[list.indexOf('wrong')];
    assert.ok(bytes(tests) < all + 40 * 600, `${bytes(tests)}`);
    assert.ok(worst.output.length > 3000 && worst.got && worst.fault.text, 'the first wrong one always has room');
    assert.ok(tests.every((t) => t.name && t.status && (t.output || t.short)));
    assert.ok(finished({ verdict: 'wrong', tests }).length < most);
  }
  assert.ok(finished({ verdict: 'wrong', error: evil, tests: Array(300).fill({ ...test('wrong'), output: evil.slice(0, 3000), stderr: '' }) }).length < 1.5 * most, 'also when somebody forgot the limits');
  for (const text of ['', 'grüße', '\0'.repeat(500), 'a\ud83d\ude00'.repeat(200), '"'.repeat(900)]) {
    const is = short(text, 600);
    assert.ok(Buffer.byteLength(JSON.stringify(is)) <= 606 && !is.includes('\0') && is.isWellFormed() && (is === text || is.endsWith('…')));
  }
});

test('a program that ends by itself in the middle', async () => {
  const { result } = await go({ kind: 'run', code: code.untilMany("process.stderr.write('I am going\\n'); process.exit(7)"), only: undefined, own: [{ [ARG]: MANY }, { [ARG]: [1] }] });
  const [bad, good] = result.tests.slice(-2);
  assert.equal(bad.status, 'error');
  assert.deepEqual([bad.fault.fault, bad.fault.code], ['error', 7]);
  assert.match(bad.fault.text, /ended by itself with the number 7/);
  assert.equal(good.status, 'right', 'the next one has a new process');
  assert.equal(result.verdict, 'error');
});

test('a function that gives nothing back: the page can show it', async () => {
  const { result } = await go({ kind: 'run', code: code.GOOD.replace(/return [^\n;]+/g, 'return'), only: ['Only the 0'], open: true });
  assert.deepEqual([result.verdict, 'got' in result.tests[0], result.tests[0].got, result.tests[0].want], ['wrong', true, null, 1], JSON.stringify(result.tests[0]));
});

test('the history gets what the language itself said, with its line, and no words of ours', () => {
  const brief = (fault, more) => briefOf({ verdict: 'error', passed: 0, total: 1, ms: null, tests: [{ name: 'a', group: 'sample', status: 'error', ms: null, fault }], ...more });
  assert.equal(brief({ fault: 'error', text: 'x is not defined', line: 3 }).error, 'Line 3: x is not defined');
  assert.equal(brief({ fault: 'error', text: 'main.py, line 3: no', line: 3 }).error, 'main.py, line 3: no');
  assert.equal(brief(null, { verdict: 'compile', tests: [], error: 'expected ;', line: 9 }).error, 'Line 9: expected ;');
  for (const fault of ['cut', 'slow', 'deep', 'missing', 'whole', 'memory', 'loud']) { const b = brief({ fault }); assert.ok(!('error' in b) && !('ms' in b) && b.failed.name === 'a', fault); }
});

test('errors and endless recursion are told with their text', async () => {
  const thrown = await go({ kind: 'run', code: code.untilMany("throw new TypeError('not with me')"), only: [], own: [{ [ARG]: MANY }] });
  assert.equal(thrown.result.tests[0].status, 'error');
  assert.match(thrown.result.tests[0].fault.text, /not with me/);
  const deep = await go({ kind: 'run', code: code.DEEP });
  assert.equal(deep.result.verdict, 'error');
  assert.equal(deep.result.tests[0].fault.fault, 'deep');
});

test('a program that prints for ever', async () => {
  const from = Date.now(), { result } = await go({ code: code.LOUD });
  assert.equal(result.verdict, 'output');
  assert.equal(result.tests[0].status, 'loud');
  assert.ok(result.tests[0].output.length <= PRESS.result.first);
  assert.ok(Date.now() - from < 12_000);
});

test('what is printed comes with its own test', async () => {
  const { result } = await go({ kind: 'run', code: code.CHATTY });
  assert.ok(result.tests.every((t) => /^hello \d+\n?$/.test(t.output)), JSON.stringify(result.tests.map((t) => t.output)));
  assert.equal(result.verdict, 'accepted');
});

test('an answer that is too deep to be written down is wrong, not our trouble', async () => {
  const { result } = await go({ kind: 'run', code: code.ABYSS });
  assert.equal(result.verdict, 'wrong', JSON.stringify(result).slice(0, 400));
});

test('the right answer is worked out from the line the room gets: what was -0 is 0 for both', () => {
  const int = { type: 'int' }, ours = (js, call) => { const problem = { call, approaches: [{ code: { js } }] }, answer = answerer(problem); return (input, ms) => answer(readBack(problem, stdinOf(problem, input)), ms); };
  const turn = ours('function turn(x, [y]) { return [Math.atan2(y, x), y === 0 && 1 / y > 0] }', { name: 'turn', takes: { x: int, ys: { type: 'int[]' } }, gives: 'double[]' });
  assert.equal(turn({ x: -5, ys: [-0] }, 1000), JSON.stringify([Math.PI, true]));
  const clock = ours('class Clock { constructor(x) { this.x = x } at(y) { return Math.atan2(y, this.x) } }', { kind: 'class', name: 'Clock', takes: { x: int, calls: { type: 'calls' } }, does: { at: { takes: { y: 'int' }, gives: 'double' } } });
  assert.equal(clock({ x: -5, calls: [['at', -0], ['at', 0]] }, 1000), JSON.stringify([Math.PI, Math.PI]));
  const round = ours('function round(first) { return [first.next.next === first, 1 / first.value > 0] }', { name: 'round', takes: { first: { type: 'ring' } }, gives: 'bool[]' });
  assert.equal(round({ first: { cells: [-0, 2], back: 0 } }, 1000), '[true,true]');
  const list = [3, 1, 2];
  assert.equal(ours('function least(list) { return list.sort()[0] }', { name: 'least', takes: { list: { type: 'int[]' } }, gives: 'int' })({ list }, 1000), '1');
  assert.deepEqual(list, [3, 1, 2], 'and our solution changes nobody\'s input');
});

test('and the thread compares with the answer to that line', async () => {
  const slug = 'what-does-the-lamp-light', { default: lamp } = await import(`../../services/judge/shared/problems/geometry/${slug}.js`);
  // The second wall ends straight to the left of the lamp, where a turn begins and ends, and hides the first one.
  const own = [{ lamp: [0, 0], walls: [[-6, -0, -2, 6], [5, 6, -2, 0]] }];
  const { result } = await go({ slug, kind: 'run', only: [], own, code: withoutMarks(lamp.approaches.at(-1).code.js).text });
  assert.deepEqual(result.tests.map(({ status, got, want }) => ({ status, got, want })), [{ status: 'right', got: [false, true], want: [false, true] }]);
});

test('a function that is not there', async () => {
  for (const order of [{ code: 'const other = 1' }, { lang: 'python', version: '3.14', code: 'other = 1' }]) {
    const { result } = await go(order);
    assert.deepEqual([result.verdict, result.tests[0].fault.fault, result.tests[0].status, result.tests[1].status], ['error', 'missing', 'error', 'skipped']);
    assert.deepEqual([result.ms, result.tests[0].ms], [null, null], 'it never ran');
  }
});

test('one process for all tests, or one for each: the same answers', async () => {
  PRESS.apart.add('js');
  try {
    const { result } = await go({ code: code.GOOD });
    assert.deepEqual([result.verdict, result.passed], ['accepted', result.total]);
    const counts = await go({ kind: 'run', only: ['Only the 0', 'Only the 1'], open: true, code: `let nth = 0;\n${code.CHATTY.replace("'hello'", '++nth')}` });
    assert.ok(counts.result.tests.every((t) => t.output.startsWith('1 ')), 'nothing of the test before is left');
  } finally { PRESS.apart.delete('js'); }
});

test('code that does not compile', async () => {
  for (const order of [{ code: code.TYPO }, { lang: 'python', version: '3.14', code: code.TYPO_PY }]) {
    const { result, events } = await go(order);
    assert.equal(result.verdict, 'compile');
    assert.match(result.error, /SyntaxError|expected ':'/);
    assert.ok(!/sid-judge-room/.test(result.error) && result.total > 15 && result.tests.length === 0);
    assert.deepEqual(events.map((e) => e.type), ['compiling']);
  }
  const { result: whole } = await go({ kind: 'program', slug: undefined, code: code.TYPO, tests: [{ input: '' }], time: 1000, memory: 64 });
  assert.deepEqual([whole.verdict, /SyntaxError/.test(whole.error), 'why' in whole], ['compile', true, false], 'the compiler came to its end by itself');
});

test('inputs of somebody: what the task does not take is refused, and the answer to the others is known', async () => {
  const { result } = await go({ kind: 'run', code: code.GOOD, only: [], own: [{ [ARG]: [0, 1, 3] }] });
  assert.deepEqual([result.total, result.tests[0].got, result.tests[0].want, result.tests[0].group], [1, 2, 2, 'own']);
  for (const own of [[{ [ARG]: 'abc' }], [{}], [{ [ARG]: [0], more: 1 }], [{ [ARG]: [0.5] }]]) await assert.rejects(go({ kind: 'run', code: code.GOOD, own }), (err) => err instanceof Refused && /^Your input 1: /.test(err.message));
  assert.equal((await go({ code: code.GOOD })).result.verdict, 'accepted', 'the thread goes on after that');
});

test('our own work for inputs of somebody has an end', async () => {
  const own = [1, 2, 3, 4].map((n) => ({ [ARG]: Array.from({ length: n }, (_, i) => i) })), order = { kind: 'run', code: code.GOOD, only: [], own };
  const poor = (name) => { const maker = new Maker(); process.env[name] = '0'; maker.warm(); delete process.env[name]; after(() => maker.close()); return maker; };   // a thread gets the environment of this moment
  await assert.rejects(go(order, undefined, poor('JUDGE_OWN_ALL_MS')), (err) => err instanceof Refused && /too long to check/.test(err.message));
  const none = await go(order, undefined, poor('JUDGE_OWN_MS'));
  assert.deepEqual([none.result.verdict, ...statuses(none)], ['unknown', 'unknown', 'unknown', 'unknown', 'unknown']);
});

test('when our part of a test takes long, nobody is too slow for that', async () => {
  const late = { begin: (o, hear, fail) => theirs.begin(o, (m) => { if (m.t === 'input' && m.n === 1) setTimeout(() => hear(m), 6000); else hear(m); }, fail), send: (m) => theirs.send(m), out: (b) => theirs.out(b), end: () => theirs.end(), drop: () => theirs.drop() };
  const { result } = await go({ kind: 'run', code: code.GOOD, only: ['Only the 0', 'Only the 1'] }, undefined, late);
  assert.deepEqual(statuses({ result }), ['right', 'right']);
});

test('a press that is taken back leaves nothing behind that could disturb the next one', async () => {
  const was = PRESS.makeMs, heard = [], stop = new AbortController();
  // Taken back at the moment when its program has just been given to the thread.
  const maker = {
    begin: (o, hear, fail) => theirs.begin(o, (m) => { if (m.t === 'token') { stop.abort(); PRESS.makeMs = 400; } hear(m); }, fail),
    send: (m) => { heard.push(m.t); theirs.send(m); }, out: (b) => theirs.out(b), end: () => { heard.push('end'); theirs.end(); }, drop: () => heard.push('drop'),
  };
  try {
    await assert.rejects(go({ code: code.GOOD }, stop.signal, maker), Stopped);
    await new Promise((ok) => setTimeout(ok, 900));
  } finally { PRESS.makeMs = was; }
  assert.equal(heard.at(-1), 'end', `nothing comes after the end: ${heard}`);
});

test('a program that does nothing is ended soon', async () => {
  const { result } = await go({ kind: 'run', code: code.straw(30_000, 'asleep'), only: ['Only the 0', 'Only the 1', 'Sample 1'] });
  assert.deepEqual(result.tests.map((t) => [t.status, t.fault?.fault]), [['slow', 'idle'], ['skipped', undefined], ['skipped', undefined]]);
  assert.equal(result.tests[0].fault.text, 'Your program waited for 2 seconds without doing anything.');
  assert.ok(result.took < 10_000, `${result.took}`);
  assert.equal((await go({ kind: 'run', code: code.straw(4000), only: ['Only the 0'] })).result.verdict, 'accepted', 'one that works may take its time');
});

test('a whole program with inputs of its own', async () => {
  const echo = "let s = ''; process.stdin.on('data', (d) => { s += d }).on('end', () => { if (s === 'bad') process.exit(3); console.log(s.length, s.toUpperCase()) })";
  const { result, events } = await go({ kind: 'program', slug: undefined, code: echo, tests: [{ input: 'abc' }, { input: '' }, { input: 'bad' }, { input: 'grüße' }], time: 9000, memory: 64 });
  assert.deepEqual(result.tests.map((t) => t.status), ['unknown', 'unknown', 'error', 'unknown']);
  assert.deepEqual([result.tests[0].output, result.tests[1].output, result.tests[3].output], ['3 ABC\n', '0 \n', '5 GRÜSSE\n']);
  assert.equal(result.tests[2].fault.code, 3);
  assert.equal(events.length, 5);
});

test('what was compiled for a Run starts again for the Submit, and is thrown away when it does not fit any more', async () => {
  const built = new Built({ alive: () => true }), text = code.straw(5), file = path.join(DATA_DIR, 'compiled.txt'), before = PRESS.builtMs;
  const times = async (kind, owner, more = {}) => {
    fs.writeFileSync(file, '');
    const result = await press({ order: { lang: 'js', version: '24', slug: SLUG, kind, file: 'main.js', code: text, ...more }, rooms, maker: theirs, signal: new AbortController().signal, tell: () => {}, keeper: built.of({ id: 'x', owner, lang: 'js', version: '24' }, rooms.builtKey) });
    assert.equal(result.verdict, 'accepted');
    if (process.env.JUDGE_TEST_TELL) console.log(kind, owner, result.took, result.total);
    const n = fs.readFileSync(file, 'utf8').split('\n').length - 1;
    assert.equal(result.compileMs === null, n === 0, 'nothing was compiled, so no time of it is told');
    return n;
  };
  try {
    assert.deepEqual([await times('run', 'k:a'), await times('submit', 'k:a'), await times('submit', 'k:b')], [1, 0, 1], 'somebody else with the same text has it compiled anew');
    assert.equal(await times('submit', 'k:a', { code: code.straw(5) }), 1);
    for (const how of ['bad', 'broken']) {
      trouble({ built: how });
      assert.equal(await times('submit', 'k:a'), 1, how);
      trouble({});
      assert.equal(await times('submit', 'k:a'), 0, 'what was made then is good again');
    }
    trouble({ built: 'never' });
    PRESS.builtMs = 50;
    assert.equal(await times('run', 'k:c'), 2, 'a room that does not answer is left, and the press goes on in a new one');
  } finally { trouble({}); PRESS.builtMs = before; }
});

test('stopping ends it at once', async () => {
  const stop = new AbortController();
  let from = null;
  // In the middle of the endless loop, however long the start of it took.
  const maker = { begin: (o, hear, fail) => theirs.begin(o, (m) => { if (m.t === 'ready') setTimeout(() => { from = Date.now(); stop.abort(); }, 300); hear(m); }, fail), send: (m) => theirs.send(m), out: (b) => theirs.out(b), end: () => theirs.end(), drop: () => theirs.drop() };
  await assert.rejects(go({ kind: 'run', code: code.ENDLESS }, stop.signal, maker), Stopped);
  assert.ok(from && Date.now() - from < 1000, `${Date.now() - from} ms`);
});

test('trouble with the room is ours and says nothing about the program', async () => {
  trouble({ open: 'NO_ROOM' });
  await assert.rejects(go({ code: code.GOOD }), (err) => err instanceof Broken && err.message === 'NO_ROOM');
  trouble({ compiles: true });
  await assert.rejects(go({ code: code.GOOD }), (err) => err instanceof Broken && err.detail === 'a test says so');
  trouble({ dies: true });
  await assert.rejects(go({ code: code.ENDLESS }), (err) => err instanceof Broken);
  trouble({});
  assert.equal((await go({ code: code.GOOD })).result.verdict, 'accepted');
  assert.ok(PRESS.attempts > 1);
});

test('no room of a press is left behind', () => {
  assert.deepEqual(fs.readdirSync(path.dirname(DATA_DIR)).filter((n) => n.startsWith('sid-judge-room')), []);
});

test('a program that ended by a signal: a full stack in Rust, and in C and C++ both that can be meant', () => {
  const both = 'Segmentation fault. It used memory that is not its own, or it calls itself without end.', full = 'Segmentation fault. Its stack is full, so it probably calls itself without end.';
  const falls = 'fn f(n: u64) -> u64 { 1 + f(n + 1) }\nfn main() { println!("{}", f(0)); }\n', sign = (lang, code, signal = 'SIGSEGV') => fateOf({ end: signal ? 'signal' : 'exit', signal, code: 1, cpuMs: 5 }, 3000, { lang, code }).text;
  assert.deepEqual([sign('rust', falls), sign('rust', `unsafe ${falls}`), sign('c', ''), sign('cpp', '')], [full, both, both, both]);
  assert.deepEqual([sign('c', '', 'SIGABRT'), sign('c', '', 'SIGFPE'), sign('c', '', null)], ['Aborted', 'Division by zero', undefined]);
  // The same in a question, where a full stack has a sentence of its own.
  const ended = (lang, text) => { const { fault, text: words } = crashSaid(lang, { exit: null, signal: 'SIGSEGV', text: '', ready: true }, text); return [fault, words]; };
  assert.deepEqual(ended('rust', falls), ['deep', '']);
  assert.deepEqual([ended('rust', `unsafe ${falls}`), ended('c', '')], Array(2).fill(['error', 'It used memory that is not its own, or it calls itself without end.']));
});
