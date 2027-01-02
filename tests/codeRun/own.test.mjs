// The Run button of the lessons and the agent chat on our own judge: the real app, the judge's own process and its stand-in
// for the room (tests/judge/room.mjs). Nobody outside can be reached, so an answer with SANDBOX_OFFLINE went the old way.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Database from 'better-sqlite3';
import '../ownFolder.mjs';
import { SLUG, straw } from '../judge/code.mjs';
import { kill, sleep, startStack } from '../judge/stack.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
let stack, chat, nth = 0, people = 0;
const heard = new Map();
before(async () => {
  stack = await startStack();
  chat = spawn(process.execPath, ['--import', pathToFileURL(path.join(here, '../judge/preload.mjs')).href, path.join(here, 'chat.mjs')], { cwd: stack.cwd, env: { ...process.env, ...stack.env }, stdio: ['ignore', 'ignore', 'inherit', 'ipc'], windowsHide: true });
  await new Promise((ok) => chat.on('message', (m) => (m === 'here' ? ok() : heard.get(m.nth)(m.said))));
});
after(async () => { chat?.kill(); await stack?.close(); });

const address = () => `198.18.${Math.floor(++people / 250)}.${(people % 250) + 1}`;
async function run(body, { ip = address(), signal } = {}) {
  const from = Date.now(), res = await fetch(`http://127.0.0.1:${stack.port}/api/code/run`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': ip }, body: JSON.stringify({ language: 'python', ...body }), signal });
  return { ...await res.json(), http: res.status, took: Date.now() - from };
}
const ask = (args) => new Promise((ok) => { const id = ++nth; heard.set(id, ok); chat.send({ language: 'python', workspaceId: `w${id}`, ip: `i${id}`, ...args, nth: id }); });
const active = (and = '1') => stack.ask(`SELECT owner, ip, kind, status FROM runs WHERE status IN ('queued', 'running') AND ${and}`);
let words = 0;
const print = () => `print("${++words} ${process.pid}")`;
/** Works for so many ms of its own time. */
const busy = (ms) => `import time\nend = time.process_time() + ${ms / 1000}\nwhile time.process_time() < end: pass\nprint("done ${++words}")`;
/** So many others have the place, or wait for it. */
async function crowded(many, ms) { for (let i = 0; i < many; i++) await stack.person().post({ lang: 'js', slug: SLUG, kind: 'run', code: straw(ms) }); }
/** Two long ones are at work. Until then a place is free, and a quick one that comes goes before a long one (judge/order.js). */
async function bothTaken() {
  await crowded(2, 2500);
  await stack.until('both are at work', () => active("kind = 'run' AND startedAt IS NOT NULL").length === 2 && active("kind = 'run' AND startedAt IS NULL").length === 0);
}

test('a program of a lesson runs on our own judge, and the answer has the form the page knows', async () => {
  const body = { code: 'import sys\nprint("sum", sum(map(int, sys.stdin.read().split())))', stdin: '1 2\n3' }, { http, data } = await run(body);
  assert.equal(http, 200);
  const { runtime_ms: ms, limits, ...rest } = data;
  assert.deepEqual(rest, { stdout: 'sum 6\n', stderr: '', exit_code: 0, compile_output: '', problems: [], ended: 'ok', note: '', language: 'python', version: '3.14', truncated: false, cached: false });
  assert.ok(ms > 0);
  assert.deepEqual(limits, { run_timeout_ms: 3000, compile_timeout_ms: 5000, memory_bytes: 256 * 2 ** 20, source_bytes: 20480, stdin_bytes: 4096, output_chars: 16384, runs_per_minute: 12, runs_per_day: null });
  const [row] = stack.ask("SELECT owner, ip, kind, slug, status FROM runs WHERE kind = 'program'");
  assert.deepEqual(row, { owner: `i:${row.ip}`, ip: row.ip, kind: 'program', slug: null, status: 'done' });
  assert.equal((await run(body)).data.cached, true);
  assert.equal(stack.ask("SELECT COUNT(*) AS n FROM runs WHERE kind = 'program'")[0].n, 1, 'the second answer was kept');
});

test('how it can end: the same kinds and words as before', async () => {
  const of = async (code) => (await run({ code })).data;
  const typo = await of('print("a"\nx = 1');
  assert.deepEqual([typo.ended, typo.exit_code, typo.stderr], ['compile', 1, '']);
  assert.deepEqual([typo.problems.length, typo.problems[0].line, typo.problems[0].message], [1, 1, "SyntaxError: '(' was never closed"]);
  assert.match(typo.compile_output, /^ {2}Line 1\n {4}print\("a"/);

  const fall = await of('def f(a):\n    return a[3]\n\nprint("so far")\nf([1])');
  assert.deepEqual([fall.ended, fall.exit_code, fall.stdout, fall.problems], ['error', 1, 'so far\n', [{ line: 2, column: null, kind: 'error', message: 'IndexError: list index out of range' }]]);
  assert.match(fall.stderr, /^Traceback \(most recent call last\):\n {2}Line 5, in <module>\n[\s\S]* {2}Line 2, in f\n/);

  const code = await of('import sys\nsys.exit(3)');
  assert.deepEqual([code.ended, code.exit_code, code.note], ['error', 1, 'The program ended with an error code and left no message.']);

  const warned = await of('import sys\nprint("x")\nprint("careful", file=sys.stderr)');
  assert.deepEqual([warned.ended, warned.exit_code, warned.stdout, warned.stderr], ['ok', null, 'x\n', 'careful\n']);

  const slow = await of('print("first")\nwhile True: pass');
  assert.deepEqual([slow.ended, slow.exit_code, slow.note, slow.stderr], ['slow', 1, 'The program was stopped because it was not done after 3 seconds, which is all the time it gets.', slow.note]);
  assert.ok(slow.runtime_ms >= 3000);

  const loud = await of('while True: print("again and again")');
  assert.deepEqual([loud.ended, loud.truncated, loud.problems], ['loud', true, []]);
  assert.match(loud.note, /^The program was stopped because it printed more than 64 KB\./);
  assert.match(loud.stdout, /^again and again\n[\s\S]*\n\[Shortened here\. Only the first [\d,]+ characters are kept\.\]$/);
});

test('a mistake far behind a long message is still told', async () => {
  const { data } = await run({ code: 'import sys\nfor i in range(400): print("something happened here", i, file=sys.stderr)\n[][1]' });
  assert.equal(data.problems[0]?.message, 'IndexError: list index out of range');
  assert.match(data.stderr, /^something happened here 0\n[\s\S]*\n…\n[\s\S]*IndexError: list index out of range\n?$/);
});

test('a language that our judge does not have goes the old way', async () => {
  // Go is nothing this judge knows, and C++ is not installed.
  for (const no of [await run({ language: 'go', code: 'package main\nfunc main() {}' }), await run({ language: 'cpp', code: 'int main() {}' })]) {
    assert.deepEqual([no.http, no.code, /^The sandbox that runs the code cannot be reached/.test(no.message)], [502, 'SANDBOX_OFFLINE', true]);
  }
  assert.match((await ask({ language: 'bash', code: 'echo hi' })).text, /sandbox.* cannot be reached/);
});

test('the limits are those of the judge: three at once and twelve a minute, and what ran here costs nothing of the other service', async () => {
  // What counts is the minute of the clock, and all thirteen have to lie in the same one.
  const left = 60_000 - Date.now() % 60_000;
  if (left < 15_000) await sleep(left + 50);
  const ip = address(), four = await Promise.all([1, 2, 3, 4].map(() => run({ code: busy(300) }, { ip })));
  assert.deepEqual(four.map((r) => r.http).sort(), [200, 200, 200, 429]);
  const no = four.find((r) => r.http === 429);
  assert.deepEqual([no.code, no.data], ['STILL_RUNNING', null]);
  assert.match(no.message, /^3 runs of yours are still at work or waiting\./);
  for (let i = 0; i < 9; i++) assert.equal((await run({ code: print() }, { ip })).http, 200);
  const late = await run({ code: print() }, { ip });
  assert.deepEqual([late.http, late.code, late.message], [429, 'RATE_MINUTE', 'You can press 12 times in a minute. Give it a moment.']);
  assert.ok(late.retryAfterMs > 0);
});

test('whoever leaves the page leaves the line', async () => {
  await bothTaken();
  const gone = new AbortController(), ended = run({ code: print() }, { signal: gone.signal }).catch((err) => err.name);
  await stack.until('it waits', () => active("owner LIKE 'i:%'").length === 1);
  gone.abort();
  assert.equal(await ended, 'AbortError');
  await stack.until('it is gone', () => active("owner LIKE 'i:%'").length === 0, 1500);
});

test('the agent chat: in the same line, for whoever wrote the message, and never more than two of all chats', async () => {
  const first = await ask({ code: 'print(6 * 7)', workspaceId: 'mine', ip: 'there' });
  assert.deepEqual([first.ok, first.text], [true, 'Output:\n42']);
  assert.equal(stack.ask("SELECT COUNT(*) AS n FROM runs WHERE owner = 'w:mine' AND ip = 'there' AND kind = 'program'")[0].n, 1);
  const bad = await ask({ code: 'x = [1]\nprint(x[4])' });
  assert.equal(bad.ok, false);
  assert.match(bad.text, /^Errors:\n[\s\S]*line 2[\s\S]*IndexError: list index out of range$/);
  assert.match((await ask({ code: 'while True: pass' })).text, /not done after 3 seconds/);

  const all = Promise.all(Array.from({ length: 5 }, () => ask({ code: busy(400) })));
  let most = 0, over = false;
  all.then(() => { over = true; });
  while (!over) { most = Math.max(most, active("owner LIKE 'w:%'").length); await sleep(15); }
  assert.ok((await all).every((r) => r.ok && /done/.test(r.text)));
  assert.equal(most, 2);
});

test('a chat that is stopped leaves the line too', async () => {
  await bothTaken();
  assert.match((await ask({ code: print(), ms: 400 })).threw, /AbortError|TimeoutError/);
  await stack.until('it is gone', () => active("owner LIKE 'w:%'").length === 0, 1500);
});

test('a line that is too long: a sentence at once, and nothing stays in it', async () => {
  await stack.until('empty', () => active().length === 0);
  // Until now every press took nine seconds, so six of them are more than there is time for.
  const file = new Database(path.join(stack.cwd, 'data', 'judge', 'judge.db'));
  file.exec("UPDATE pace SET ms = 9000; INSERT OR REPLACE INTO pace VALUES ('js/run', 9000, 9, 1)");
  file.close();
  await crowded(6, 1000);
  const no = await run({ code: print() });
  assert.deepEqual([no.code, no.message], ['SITE_BUSY', 'Very many people are running code right now. Please try again in a minute.']);
  assert.ok(no.took < 2000);
  assert.deepEqual(active("kind = 'program'"), []);
  await stack.until('empty', () => active().length === 0);
});

test('the judge goes away in the middle: one sentence in time, then the old way, and our own again when it is back', async () => {
  const from = Date.now(), cut = run({ code: busy(2900) });
  await stack.until('it runs', () => active("status = 'running' AND kind = 'program'").length === 1);
  await kill(stack.judge);
  // Somebody who presses right before that is noticed still has the time for the other way.
  const [{ beatAt }] = stack.ask('SELECT beatAt FROM judge');
  await sleep(beatAt + 6 * 1500 - 1000 - Date.now());
  const soon = run({ code: print() }), r = await cut;
  assert.deepEqual([r.http, r.code, r.message], [502, 'SANDBOX_OFFLINE', 'The server that runs code is not there right now. Please try again in a moment.']);
  assert.ok(Date.now() - from < 25_000);
  for (const no of [await soon, await run({ code: print() })]) assert.match(no.message, /^The sandbox that runs the code cannot be reached/);
  await stack.startJudge();
  await stack.until('what was cut off is not begun again', () => active().length === 0, 2000);
  assert.equal((await run({ code: print() })).http, 200);
});

test('a wall of the room is missing: nothing is run here, and the old way is used', async () => {
  stack.trouble({ state: true });
  const no = await stack.until('the old way', async () => { const r = await run({ code: print() }); return /^The sandbox/.test(r.message) && r; }), before = stack.ask('SELECT COUNT(*) AS n FROM runs')[0].n;
  assert.match(no.message, /^The sandbox that runs the code cannot be reached/);
  await run({ code: print() });
  await ask({ code: print() });
  assert.equal(stack.ask('SELECT COUNT(*) AS n FROM runs')[0].n, before);
  stack.trouble({});
});
