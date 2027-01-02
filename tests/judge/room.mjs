// A room without walls, for the tests: it runs JavaScript and Python of this computer as they are. The programs in the
// tests are our own. It has the same call as services/judge/room.js, and can be told to fail: a file `trouble.json`
// beside the data says how ({ open, after, state, compiles, dies, built, door, lag }), and is read anew every time.
// compiled.txt beside it has a line for every time something was compiled.
//
// A program with the line `// straw 150` is not run at all. The room answers in its place, every test right and after 150 ms,
// or with `// straw 150 slow` every test too slow. `// straw 9000 asleep` does nothing meanwhile.
// With `// late 600` its room is ready that much later.
// So the line can be tested with hundreds of presses, and a computer that is busy with other things doesn't decide the test.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { DATA_DIR } from '../../services/judge/config.js';

const PATIENCE = Number(process.env.JUDGE_TEST_PATIENCE ?? 1500);
const PYTHON = process.env.JUDGE_TEST_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
export const LANGUAGES = [
  { id: 'js', name: 'JavaScript', file: 'main.js', standard: '24', versions: [{ id: '24', name: 'Node.js 24' }, { id: '22', name: 'Node.js 22' }] },
  { id: 'python', name: 'Python', file: 'main.py', standard: '3.14', versions: [{ id: '3.14', name: 'Python 3.14' }] },
  { id: 'cpp', name: 'C++', file: 'main.cpp', standard: 'gcc15-23', versions: [{ id: 'gcc15-23', name: 'GCC 15', standard: 'C++23' }] },
];
const RUN = { js: (f, mb) => [process.execPath, [`--max-old-space-size=${mb}`, '--stack-size=900', f]], python: (f) => [PYTHON, ['-B', f]] };
const CHECK = { js: (f) => [process.execPath, ['--check', f]], python: (f) => [PYTHON, ['-B', '-c', 'import sys, traceback\ntry: compile(open(sys.argv[1], encoding="utf8").read(), "main.py", "exec")\nexcept (SyntaxError, ValueError) as e: traceback.print_exception(type(e), e, None); sys.exit(1)', f]] };
/** As the real room gives it: without its own folder, and a line ends with one sign, also on Windows. */
const asInside = (text, dir) => text.replaceAll(dir + path.sep, '').replaceAll('\r', '');
const WINDOWS = process.platform === 'win32', unix = (d) => (WINDOWS ? Buffer.from(d.toString('latin1').replaceAll('\r\n', '\n'), 'latin1') : d);

const trouble = () => { try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'trouble.json'), 'utf8')); } catch { return {}; } };
export const state = () => (trouble().state ? { ok: false, why: 'The place where programs run is not ready.', languages: {}, startMs: {} } : { ok: true, why: null, languages: { js: ['24', '22'], python: ['3.14'], cpp: [] }, startMs: {} });
export async function check() {
  if (trouble().state) return { ok: false, missing: [{ wall: 'all', why: 'a test says so' }] };
  try { enter()(); return { ok: true, missing: [] }; } catch (err) { return { ok: false, missing: [{ wall: 'room', why: err.message }] }; }
}
// { door: 3, lag: 500 }: so many rooms at the same moment, and one that was left counts for 500 ms more.
let within = 0;
function enter() {
  const { door, lag = 0 } = trouble();
  if (door && within >= door) throw Object.assign(new Error('The room cannot be reached.'), { code: 'NO_ROOM' });
  within += 1;
  let here = true;
  return () => { if (here) { here = false; setTimeout(() => { within -= 1; }, lag).unref(); } };
}
export async function sweep() {}
export const builtKey = ({ lang, version, files, who }) => JSON.stringify([lang, version, files, who]);
const compiled = () => fs.appendFileSync(path.join(DATA_DIR, 'compiled.txt'), 'once\n');

const inside = (env = {}) => ({ PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, PYTHONIOENCODING: 'utf-8', ...env });
const ms = (from) => Math.round((performance.now() - from) * 10) / 10;

/** Plays a program for the problem in code.mjs: the number that is missing. */
function straw(wait, how, { onOut }) {
  const from = performance.now();
  let token = null, text = '', ending, at = null, lapFrom = from;
  const done = new Promise((ok) => { ending = ok; });
  const end = (why) => { clearTimeout(at); ending({ end: why, code: 0, signal: null, cpuMs: why === 'time' ? 60_000 : 1, wallMs: ms(lapFrom), memory: 1048576, stderr: '', totalCpuMs: 1 }); };
  if (trouble().dies) setTimeout(() => end('broken'), 20);
  const line = (given) => {
    if (!token) { token = given; onOut(Buffer.from(`\n@${token} ready\n`)); return; }
    const [list] = JSON.parse(given), right = (list.length * (list.length + 1)) / 2 - list.reduce((a, b) => a + b, 0);
    at = setTimeout(() => (how === 'slow' ? end('time') : onOut(Buffer.from(`\n@${token} 400 500 =${right}\n`))), wait);
  };
  return {
    done, end: () => {}, kill: () => end('stopped'),
    write: async (b) => { text += Buffer.from(b).toString('utf8'); for (let to; (to = text.indexOf('\n')) >= 0;) { const one = text.slice(0, to); text = text.slice(to + 1); line(one); } },
    lap: async () => { const was = { cpuMs: 1, wallMs: ms(lapFrom), memory: 1048576 }; lapFrom = performance.now(); return was; },
    usage: async () => ({ cpuMs: how === 'asleep' ? 1 : ms(lapFrom), memory: 1048576 }),
  };
}

export async function open(order) {
  const leave = enter();
  try {
    const room = await opened(order), { close } = room;
    return Object.assign(room, { close: async () => { try { await close(); } finally { leave(); } } });
  } catch (err) { leave(); throw err; }
}
async function opened({ lang, files, built, signal }) {
  const { open: bad, after = 0, built: wrong } = trouble();
  if (built && (wrong === 'bad' || String(built) !== Object.values(files).join())) throw Object.assign(new Error('not of this program'), { code: 'BAD_BUILT' });
  if (bad) { await new Promise((ok) => setTimeout(ok, after)); throw Object.assign(new Error('no room'), { code: bad }); }
  if (signal?.aborted) throw new Error('stopped');
  const [, late] = /^\/\/ late (\d+)/m.exec(Object.values(files).join('\n')) ?? [];
  if (late) await new Promise((ok) => setTimeout(ok, +late));
  const [, wait, how] = /^\/\/ straw (\d+)(?: (slow|asleep))?/m.exec(Object.values(files).join('\n')) ?? [];
  if (wait !== undefined) {
    let played = null;
    const answer = () => (wrong === 'never' ? new Promise(() => {}) : Promise.resolve(Buffer.from(Object.values(files).join())));
    return { built: answer, compile: async () => (built && wrong === 'broken' ? { ok: false, end: 'broken', ms: 0, cpuMs: 0 } : built ? null : compiled()) ?? ({ ok: true, ms: 1, cpuMs: 1, memory: 0, text: '', end: 'exit' }), start: (o) => (played = straw(+wait, how, o)), close: async () => { played?.kill(); } };
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sid-judge-room-')), main = path.join(dir, LANGUAGES.find((l) => l.id === lang).file);
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text);
  let now = null;
  return {
    compile: ({ timeMs = 20_000 } = {}) => new Promise((done) => {
      if (trouble().compiles) { setTimeout(() => done({ ok: false, end: 'broken', ms: 0, cpuMs: 0, memory: 0, text: '', detail: 'a test says so' }), 60); return; }
      const [cmd, args] = CHECK[lang](main), from = performance.now(), child = spawn(cmd, args, { cwd: dir, env: inside(), stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
      let text = '', end = 'exit';
      const late = setTimeout(() => { end = 'time'; child.kill('SIGKILL'); }, timeMs);
      child.stderr.on('data', (d) => { text += d; });
      child.on('error', () => { end = 'broken'; });
      child.on('close', (code) => { clearTimeout(late); done({ ok: end === 'exit' && code === 0, ms: ms(from), cpuMs: ms(from), memory: 0, text: asInside(text, dir), end }); });
    }),
    start({ memory, outputBytes, cpuMs, wallMs, onOut }) {
      const [cmd, args] = RUN[lang](main, memory), child = spawn(cmd, args, { cwd: dir, env: inside(), stdio: 'pipe', windowsHide: true });
      let end = null, from = performance.now(), size = 0, most = outputBytes, stderr = '', clock = null;
      const begun = from, kill = (why) => { end ??= why; child.kill('SIGKILL'); };
      const fence = (limit) => { clearTimeout(clock); clock = setTimeout(() => kill('time'), limit); };
      // Without a kernel that counts, the time of the clock stands for that of the processor. A busy PC gets some patience.
      fence(Math.min(cpuMs + PATIENCE, wallMs));
      child.stdin.on('error', () => {});
      child.stdout.on('data', (d) => { size += d.length; if (size > most) { kill('output'); return; } onOut(unix(d)); });
      child.stderr.on('data', (d) => { stderr = (stderr + d).slice(0, 16384); });
      if (trouble().dies) setTimeout(() => kill('broken'), 20);
      const done = new Promise((ok) => {
        child.on('error', () => { end = 'broken'; });
        child.on('close', (code, signal) => {
          clearTimeout(clock);
          const full = /JavaScript heap out of memory|^MemoryError/m.test(stderr);
          ok({ end: end ?? (full ? 'memory' : signal ? 'signal' : 'exit'), code, signal, cpuMs: ms(from), wallMs: ms(from), memory: 1, stderr: asInside(stderr, dir), totalCpuMs: ms(begun) });
        });
      });
      now = {
        write: (b) => new Promise((ok) => { child.stdin.write(b, () => ok()); }), end: () => child.stdin.end(), kill: () => kill('stopped'), done,
        lap: async (next) => { const was = { cpuMs: ms(from), wallMs: ms(from), memory: 1 }; from = performance.now(); size = 0; most = outputBytes; fence(Math.min(next.cpuMs + PATIENCE, next.wallMs)); return was; },
        usage: async () => ({ cpuMs: ms(from), memory: 1 }),
      };
      return now;
    },
    async close() { now?.kill(); await now?.done; for (let i = 0; i < 20; i++) try { fs.rmSync(dir, { recursive: true, force: true }); return; } catch { await new Promise((ok) => setTimeout(ok, 50)); } },
  };
}
