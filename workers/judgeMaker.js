// The thread beside one slot of the judge (services/judge/maker.js). It does what takes the processor for longer: it builds
// the program around a visitor's code, makes the inputs, reads what the program said, works out the right answers and
// compares. The judge itself only passes bytes on and watches the clock, so a large input never makes it late.
//
// Nothing of a visitor runs in here. Their code is a text, and so is what their program prints.

import { randomBytes } from 'node:crypto';
import { parentPort, workerData } from 'node:worker_threads';
import { PRESS } from '../services/judge/config.js';
import { short } from '../services/judge/short.js';
import { answerer, hasShape, readBack, within } from '../services/judge/answers.js';
import { questionOf, stateHere } from '../services/judge/questions.js';
import { judged, reader, stdinOf } from '../services/judge/shared/code/judged.js';
import { compileSaid, crashSaid } from '../services/judge/shared/code/mistakes.js';
import { inputOf, isRight, testsOf } from '../services/judge/shared/code/tests.js';
import { problemWith } from '../services/judge/shared/code/values.js';
import { limitsOf } from '../services/judge/shared/run/limits.js';

const SHARED = new URL('../services/judge/shared/', import.meta.url);
const KNOWN = workerData?.answers ?? 64 * 1024 * 1024;

// ── Right answers, kept while there is room ─────────────────────

const answers = new Map();                              // slug and name of the test → JSON
let held = 0;
function keep(key, json) {
  answers.set(key, json);
  held += json.length;
  for (const [oldest, text] of answers) { if (held <= KNOWN) break; answers.delete(oldest); held -= text.length; }
}

const problems = new Map();
async function problemOf(slug) {
  if (!problems.has(slug)) {
    const { default: problem } = await import(new URL(`problems/${questionOf(slug).section}/${slug}.js`, SHARED).href);
    problems.set(slug, { problem, answer: answerer(problem) });
    if (problems.size > 200) problems.delete(problems.keys().next().value);
  }
  return problems.get(slug);
}

// ── One press ───────────────────────────────────────────────────

let now = null;                                         // { job, slug, problem, lang, code, answer, tests, limits, open, token, reader, decode, printed, at, spent }
const say = (message, transfer) => parentPort.postMessage({ job: now?.job, ...message }, transfer);
const mayShow = (test) => now.open || test.group !== 'hidden';

/** A value for the page: itself when it is short, else its beginning as text and how long it is. */
function shown(name, json) {
  if (json === undefined) return {};
  return json.length <= PRESS.shown && Buffer.byteLength(json) <= PRESS.shown ? { [name]: JSON.parse(json) } : { [`${name}Cut`]: { text: short(json.slice(0, PRESS.shown), 1.5 * PRESS.shown), long: json.length } };
}

/** Time of this thread for somebody's own inputs. There is only so much of it for one press (PRESS.ownMs). */
function spend(ms) { now.spent += ms; }
const left = () => PRESS.ownMs.all - now.spent;

/** A sentence when somebody's own inputs are not what the task takes. The page has said it before, so this is for whoever asks without the page. */
function wrongWith({ call }, own) {
  for (const [i, value] of own.entries()) {
    let wrong;
    const from = performance.now();
    try { wrong = !hasShape(call, value) ? 'it does not have what this task takes.' : left() < 1 ? 'it takes too long to check.' : within(left(), () => problemWith(call, value, false)); } catch (err) { wrong = err.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT' ? 'it takes too long to check.' : 'it does not fit this task.'; }
    spend(performance.now() - from);
    if (wrong) return `Your input ${i + 1}: ${wrong}`;
  }
  return null;
}

async function begin({ job, order }) {
  now = { job, spent: 0 };
  const { slug, kind, lang, version, code, own = [], only, open = false, state } = order, here = stateHere(slug, lang);
  // It was taken in by a server that had other questions.
  if (!here || (state !== undefined && state !== here)) { say({ t: 'refused', code: 'QUESTION', text: 'another version of the question' }); now = null; return; }
  const { problem, answer } = await problemOf(slug);
  const limits = limitsOf(problem, lang), wrong = wrongWith(problem, own);
  if (wrong) { say({ t: 'refused', text: wrong }); now = null; return; }
  // only: some of them by name, also hidden ones. With an empty list nothing but the visitor's own inputs.
  let tests = only ? testsOf(problem, 'submit').filter((t) => only.includes(t.name)) : testsOf(problem, kind);
  tests = [...tests, ...own.map((input, i) => ({ name: `Your input ${i + 1}`, group: 'own', input }))];
  const program = judged(lang, problem, code, { version });
  Object.assign(now, { slug, problem, lang, code, answer, tests, limits, open, token: null, reader: null, decode: null, printed: '', at: 0, lines: new Map() });
  say({ t: 'plan', files: program.files, main: program.main, first: program.first ?? 1, limits, tests: tests.map(({ name, group }) => ({ name, group })) });
}

/** A new process of the same program. Its first line is the token that only our part of the program knows. */
function start({ n }) {
  now.token = randomBytes(18).toString('base64url').replace(/[-_]/g, 'x');
  now.reader = reader(now.problem, now.token);
  now.decode = new TextDecoder('utf-8');
  now.printed = '';
  now.at = n;
  say({ t: 'token', line: `${now.token}\n` });
}

/**
 * The input of test n as the one line that the room gets. The right answer and the comparison read theirs from the same
 * line. Two are kept: the test at work, and the next one, which is made while the program works.
 */
function lineOf(n) {
  let line = now.lines.get(n);
  if (line === undefined) {
    line = stdinOf(now.problem, inputOf(now.tests[n]));
    now.lines.set(n, line);
    if (now.lines.size > 2) now.lines.delete(now.lines.keys().next().value);
  }
  return line;
}

function input({ n }) {
  const line = Buffer.from(`${lineOf(n)}\n`, 'utf8');
  // A buffer of its own, so that it can be handed over instead of being copied.
  const bytes = new Uint8Array(line.length);
  bytes.set(line);
  say({ t: 'input', n, line: bytes }, [bytes.buffer]);
}
/** What is right for test n, as JSON, or null when nobody can say. It is asked for as soon as the program has the input. */
function rightOf(n) {
  const test = now.tests[n];
  if (test.right !== undefined) return test.right;
  if (test.want !== undefined) test.right = JSON.stringify(test.want);
  else {
    const key = test.group === 'own' ? null : `${now.slug}\n${test.name}`;
    test.right = (key && answers.get(key)) ?? null;
    if (test.right === null) {
      // An input of a visitor can ask for more than our solution was made for. Then nobody says what is right.
      const from = performance.now(), most = key ? PRESS.makeMs / 4 : Math.min(PRESS.ownMs.one, left());
      try { test.right = most >= 1 ? now.answer(readBack(now.problem, lineOf(n)), Math.ceil(most)) : null; } catch { test.right = null; }
      if (!key) spend(performance.now() - from);
      else if (test.right !== null) keep(key, test.right);
    }
  }
  return test.right;
}

/** The part of a result that is the same for every end of a test. */
function head(n, status, printed) {
  const test = now.tests[n];
  return { n, name: test.name, group: test.group, status, limit: now.limits.time, ...(mayShow(test) && printed && { output: short(printed, PRESS.result.first) }), ...(now.open && test.breaks && { breaks: test.breaks }) };
}
const faultOf = ({ fault, text, line, code, signal }) => ({ fault, ...(text && { text: short(String(text), PRESS.result.error) }), ...(line && { line }), ...(code != null && { code }), ...(signal && { signal }) });

/** The program gave an answer to test n, or said why it has none. Whether it was quick enough is known to the judge. */
function answered(n, e, printed) {
  if (printed.length > PRESS.printBytes) return { ...head(n, 'loud', printed), fault: { fault: 'loud' } };
  if (e.fault) return { ...head(n, e.fault === 'memory' ? 'memory' : 'error', printed), fault: faultOf(e) };
  const want = rightOf(n), show = mayShow(now.tests[n]);
  let right = null, got;
  // Lists in lists in lists can be too deep to be written down again. No task wants such an answer.
  if (!e.changed) try { got = JSON.stringify(e.out); } catch { right = false; }
  if (e.changed) right = false;
  else if (want !== null && right === null) try { right = within(PRESS.makeMs / 4, () => isRight(now.problem, e, JSON.parse(want), readBack(now.problem, lineOf(n)))) === true; } catch { right = false; }
  return {
    ...head(n, right === null ? 'unknown' : right ? 'right' : 'wrong', printed), ...(e.changed && { changed: e.changed.slice(0, 80) }),
    ...(show && { ...shown('got', got), ...(want !== null && shown('want', want)) }),
  };
}

function hear(events) {
  for (const e of events) {
    now.printed += e.printed ?? '';
    if (e.kind === 'ready') say({ t: 'ready' });
    else if (e.kind === 'broken') say({ t: 'broken', fault: e.fault, text: short(String(e.text ?? ''), PRESS.result.compiler), line: e.line });
    else if (e.kind === 'test' && now.at < now.tests.length) {
      const n = now.at, { printed } = now;
      now.at = n + 1;
      now.printed = '';
      say({ t: 'answer', n, wall: e.wall, whole: e.whole, result: answered(n, e, printed) });
    }
  }
}
/** What the program said. */
function out({ bytes }) { if (now.reader) hear(now.reader.push(now.decode.decode(bytes, { stream: true }))); say({ t: 'read' }); }
/** It has ended. Everything it said before that is read now, and `at` is the first test that has no answer. */
function over() {
  if (now.reader) hear([...now.reader.push(now.decode.decode()), ...now.reader.end()]);
  now.reader = null;
  say({ t: 'over', at: now.at });
}
/** What the compiler said, in lines of the visitor's own code. */
function compiler({ text }) { const { line, text: first, all, ours } = compileSaid(now.lang, text, now.code); say({ t: 'compiler', line, text: short(all || first, PRESS.result.compiler), ours }); }
/** Test n got no answer, and the judge knows why. Only of a program that went away by itself its last words have to tell it. */
function fate({ n, status, stderr = '', ready, ...why }) {
  if (why.fault === 'ended') {
    const { fault, line, text } = crashSaid(now.lang, { exit: why.code, signal: why.signal, text: stderr, ready }, now.code);
    Object.assign(why, { fault, line, text });
    if (fault === 'memory') status = 'memory';
    if (fault === 'compile') { say({ t: 'fate', compile: { text, line } }); return; }
  }
  say({ t: 'fate', result: { ...head(n, status, now.printed), fault: faultOf(why) } });
  now.printed = '';
}

const DOES = { begin, start, input, right: ({ n }) => { rightOf(n); }, out, over, compiler, fate, end: () => { now = null; } };
let queue = Promise.resolve();
parentPort.on('message', (m) => {
  queue = queue.then(async () => {
    if (m.t !== 'begin' && m.job !== now?.job) return;            // of a press that is over
    try { await DOES[m.t](m); } catch (err) { parentPort.postMessage({ t: 'trouble', job: m.job, text: String(err?.message ?? err).slice(0, 300) }); }
  });
});
