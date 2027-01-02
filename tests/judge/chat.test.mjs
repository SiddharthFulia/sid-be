// The agent chat asks the judge for its programs (ask.js): the tool in a process of its own, as in the consumer of its queue,
// with the real app, the judge's own process and its stand-in for the room (room.mjs).
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Database from 'better-sqlite3';
import '../ownFolder.mjs';
import { SLUG, straw } from './code.mjs';
import { kill, sleep, startStack } from './stack.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), NOT_RUN = ' Say that the code was not run.';
let stack, chat, nth = 0;
const heard = new Map();
before(async () => {
  stack = await startStack();
  chat = spawn(process.execPath, ['--import', pathToFileURL(path.join(here, 'preload.mjs')).href, path.join(here, 'chat.mjs')], { cwd: stack.cwd, env: { ...process.env, ...stack.env }, stdio: ['ignore', 'ignore', 'inherit', 'ipc'], windowsHide: true });
  await new Promise((ok) => chat.on('message', (m) => (m === 'here' ? ok() : heard.get(m.nth)(m.said))));
});
after(async () => { chat?.kill(); await stack?.close(); });

const ask = (args) => new Promise((ok) => { const id = ++nth; heard.set(id, ok); chat.send({ language: 'python', workspaceId: `w${id}`, ip: `i${id}`, ...args, nth: id }); });
const active = (and = '1') => stack.ask(`SELECT owner, ip, kind, status FROM runs WHERE status IN ('queued', 'running') AND ${and}`);
let words = 0;
const print = () => `print("${++words} ${process.pid}")`;
/** Works for so many ms of its own time. */
const busy = (ms) => `import time\nend = time.process_time() + ${ms / 1000}\nwhile time.process_time() < end: pass\nprint("done ${++words}")`;
/** So many others have the place, or wait for it. */
async function crowded(many, ms) { for (let i = 0; i < many; i++) await stack.person().post({ lang: 'js', slug: SLUG, kind: 'run', code: straw(ms) }); }
/** Two long ones are at work. Until then a place is free, and a quick one that comes goes before a long one (order.js). */
async function bothTaken() {
  await crowded(2, 2500);
  await stack.until('both are at work', () => active("kind = 'run' AND startedAt IS NOT NULL").length === 2 && active("kind = 'run' AND startedAt IS NULL").length === 0);
}

test('what the model reads of a program: what it printed, and how it ended', async () => {
  const sum = await ask({ code: 'import sys\nprint("sum", sum(map(int, sys.stdin.read().split())))', stdin: '1 2\n3' });
  assert.deepEqual([sum.ok, sum.text], [true, 'Output:\nsum 6']);
  assert.match(sum.detail, /^import sys\n[\s\S]*\n\nOutput:\nsum 6$/);
  assert.equal((await ask({ code: 'x = 1' })).text, '(no output)');
  const typo = await ask({ code: 'print("a"\nx = 1' });
  assert.equal(typo.ok, false); assert.match(typo.text, /^It does not compile:\n[\s\S]*'\(' was never closed/);
  const fall = await ask({ code: 'print("so far")\nx = [1]\nprint(x[4])' });
  assert.equal(fall.ok, false); assert.match(fall.text, /^Output:\nso far\n\nErrors:\n[\s\S]*line 3[\s\S]*IndexError: list index out of range$/);
  const far = await ask({ code: 'import sys\nfor i in range(400): print("note", i, file=sys.stderr)\nraise ValueError("the last word")' });
  assert.match(far.text, /^Errors:\nnote 0\n[\s\S]*\n…\n[\s\S]*\nValueError: the last word$/, 'what was wrong is the last line');
  const code = await ask({ code: 'import sys\nsys.exit(3)' });
  assert.deepEqual([code.ok, code.text], [false, 'It ended with the code 3.']);
  const warned = await ask({ code: 'import sys\nprint("x")\nprint("careful", file=sys.stderr)' });
  assert.deepEqual([warned.ok, warned.text], [true, 'Output:\nx\n\nErrors:\ncareful']);
  const slow = await ask({ code: 'print("first")\nwhile True: pass' });
  assert.equal(slow.ok, false); assert.match(slow.text, /It was not done after 3 seconds, so it was stopped\.$/);
  const loud = await ask({ code: 'while True: print("again and again")' });
  assert.equal(loud.ok, false); assert.match(loud.text, /It printed more than 64 KB, so it was stopped\.$/);
});

test('it counts for whoever wrote the message, and all chats together have two places', async () => {
  assert.equal((await ask({ code: print(), workspaceId: 'mine', ip: 'there' })).ok, true);
  assert.equal(stack.ask("SELECT COUNT(*) AS n FROM runs WHERE owner = 'w:mine' AND ip = 'there' AND kind = 'program'")[0].n, 1);
  const all = Promise.all(Array.from({ length: 5 }, () => ask({ code: busy(400) })));
  let most = 0, over = false;
  all.then(() => { over = true; });
  while (!over) { most = Math.max(most, active("owner LIKE 'w:%'").length); await sleep(15); }
  assert.ok((await all).every((r) => r.ok && /done/.test(r.text)));
  assert.equal(most, 2);
});

test('a language that is not installed, and one that nobody knows: one sentence', async () => {
  assert.equal((await ask({ language: 'rust', code: 'fn main() {}' })).text, `This server can't run rust, only python, javascript.${NOT_RUN}`);
  assert.match((await ask({ language: 'bash', code: 'echo hi' })).text, /^Use one of: python, javascript, typescript, c, /);
  assert.equal((await ask({ code: `# ${'x'.repeat(70_000)}` })).text, 'The program is too long. Keep it under 64 KB.');
});

test('the limits of a visitor count for a chat too', async () => {
  // What counts is the minute of the clock, and all thirteen have to lie in the same one.
  const left = 60_000 - Date.now() % 60_000;
  if (left < 15_000) await sleep(left + 50);
  const same = { workspaceId: 'often', ip: 'often' };
  for (let i = 0; i < 12; i++) assert.equal((await ask({ code: print(), ...same })).ok, true);
  assert.equal((await ask({ code: print(), ...same })).text, `You can press 12 times in a minute. Give it a moment.${NOT_RUN}`);
});

test('a chat that is stopped leaves the line', async () => {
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
  const from = Date.now(), no = await ask({ code: print() });
  assert.equal(no.text, `Very many people are running code right now. Please try again in a minute.${NOT_RUN}`);
  assert.ok(Date.now() - from < 2000);
  assert.deepEqual(active("kind = 'program'"), []);
  await stack.until('empty', () => active().length === 0);
});

test('the judge goes away in the middle: one sentence in time, and it works again when it is back', async () => {
  const from = Date.now(), cut = ask({ code: busy(2900) });
  await stack.until('it runs', () => active("status = 'running' AND kind = 'program'").length === 1);
  await kill(stack.judge);
  assert.equal((await cut).text, `The server that runs code is not there right now. Please try again in a moment.${NOT_RUN}`);
  assert.ok(Date.now() - from < 25_000);
  assert.equal((await ask({ code: print() })).text, `This server can't run programs right now.${NOT_RUN}`);
  await stack.startJudge();
  await stack.until('what was cut off is not begun again', () => active().length === 0, 2000);
  assert.equal((await ask({ code: print() })).ok, true);
});

test('a wall of the room is missing: nothing runs', async () => {
  stack.trouble({ state: true });
  await stack.until('it is noticed', async () => /^This server can't run programs/.test((await ask({ code: print() })).text));
  const before = stack.ask('SELECT COUNT(*) AS n FROM runs')[0].n;
  await ask({ code: print() });
  assert.equal(stack.ask('SELECT COUNT(*) AS n FROM runs')[0].n, before);
  stack.trouble({});
});
