// The clock of the starts (clock.mjs): does it find the slow place, and does it say where one hangs?
// The programs are made up, each a child of this test and ended by its handle.

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isProgram, isReady, lookInto, startsIn, tellStarts } from './clock.mjs';

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const until = async (ms, f) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) { const r = f(); if (r) return r; } return null; };

/** A program with the name of the editor that loads one file more. Gives back its folder and its number. */
function begin(t, second) {
  const run = fs.mkdtempSync(path.join(os.tmpdir(), 'clock-'));
  for (const f of ['pids', 'signals', 'tmp', 'app']) fs.mkdirSync(path.join(run, f));
  fs.writeFileSync(path.join(run, 'app', 'package.json'), '{"type":"module"}');
  fs.writeFileSync(path.join(run, 'app', 'second.js'), second);
  fs.writeFileSync(path.join(run, 'app', 'videoEditor.js'), "console.log('hello');\nawait import('./second.js');\nconsole.log('[editor] worker ready (2 threads)');\nsetInterval(() => {}, 1000);");
  const preload = new URL('./preload.mjs', import.meta.url); preload.search = new URLSearchParams({ outside: '1', run, app: 'sid-be-editor' });
  const child = spawn(process.execPath, ['--import', preload.href, path.join(run, 'app', 'videoEditor.js')], { stdio: 'ignore' });
  t.after(async () => { const gone = new Promise((r) => { child.once('exit', r); }); if (child.exitCode === null && !child.signalCode) { child.kill('SIGKILL'); await gone; } fs.rmSync(run, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); });
  return { run, pid: child.pid };
}

test('a slow start is measured, and the place where the time went has a name', { timeout: 30_000 }, async (t) => {
  const { run } = begin(t, 'await new Promise((r) => { setTimeout(r, 1200); });');
  const s = await until(20_000, () => startsIn(run).find((x) => x.took !== null));
  assert.ok(s, 'it got ready');
  assert.equal(s.app, 'sid-be-editor');
  assert.ok(s.took >= 1200 && s.took < 20_000, String(s.took));
  assert.ok(s.pause.ms >= 1100 && /begun .*second\.js/.test(s.pause.from) && /finished .*second\.js/.test(s.pause.to), JSON.stringify(s.pause));
  assert.ok(!s.open.some((f) => f.endsWith('second.js')), String(s.open));
  assert.deepEqual(s.said, ['hello', '[editor] worker ready (2 threads)']);
  assert.ok(isReady(path.join(run, 'starts', fs.readdirSync(path.join(run, 'starts')).find((f) => f.endsWith('.txt')))));
});

test('one that waits for ever: what it wrote, the module it stands in, and what it waits for', { timeout: 30_000 }, async (t) => {
  const { run, pid } = begin(t, "setInterval(() => {}, 700); await new Promise(() => {});");
  assert.ok(await until(15_000, () => startsIn(run)[0]?.open.some((f) => f.endsWith('second.js'))));
  const said = (await lookInto(run, { app: 'sid-be-editor', pid })).join('\n');
  assert.match(said, /begun and not finished: .*second\.js/);
  assert.match(said, /it has written: hello/);
  assert.match(said, /it answers and waits for: .*Timeout/);
  assert.equal(startsIn(run)[0].took, null);
});

test('one whose code never pauses gives no answer, and this is said', { timeout: 30_000 }, async (t) => {
  const { run, pid } = begin(t, 'for (;;);');
  assert.ok(await until(15_000, () => startsIn(run)[0]?.open.some((f) => f.endsWith('second.js'))));
  assert.match((await lookInto(run, { app: 'sid-be-editor', pid })).join('\n'), /it does not answer, so its own code does not pause/);
});

test('the three programs have a clock, their children have none', () => {
  for (const f of ['/x/server.js', 'C:\\x\\workers\\videoEditor.js', '/x/consumers/index.js', '/usr/lib/node_modules/pm2/lib/ProcessContainerFork.js']) assert.ok(isProgram(f), f);
  for (const f of ['/x/workers/rooms.js', '/x/workers/databaseCopy.js', '/x/services/ml/mlRun.js', '/x/index.js', '']) assert.ok(!isProgram(f), f);
});

test('the table: the longest ten, and those the test itself held back stand apart', () => {
  const one = (app, born, took) => ({ app, pid: 1, born, took, pause: { ms: 5, from: 'a', to: 'b' } });
  const out = tellStarts([...Array.from({ length: 12 }, (_, i) => one('sid-be', 1000 + i, 1000 * (i + 1))), one('sid-be', 90_000, 40_000), one('sid-be-editor', 2000, null)], { made: [{ from: 89_500, to: 91_000, why: 'held' }] });
  assert.match(out[0], /^sid-be: 12 starts, ready after 7\.0 s as a rule and 12\.0 s at most; 1 more while the test kept them from it$/);
  assert.match(out[1], /^sid-be-editor: 0 starts; 1 never got ready$/);
  assert.equal(out.length, 2 + 1 + 10);
  assert.match(out[3], /^ {3}12\.0 s {2}sid-be/);
});
