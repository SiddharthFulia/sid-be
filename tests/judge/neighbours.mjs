// What the rest of the site notices of one address that uses this section as much as it may, for minutes: large programs,
// the same one again and again, every result asked for as often as allowed, and eighty streams nobody reads.
//
//   node tests/judge/neighbours.mjs
//
// JUDGE_TEST_SECONDS  how long (40)     JUDGE_TEST_ROOM=  the real room instead of the one for tests
// JUDGE_TEST_CORES    the API and the judge stay on these cores, like 0,1, and what asks them runs on the others (Linux)
// JUDGE_TEST_MOST     ms that 99 of 100 answers of the rest of the site may take. Above it this ends with 1

import { execFileSync, fork } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import * as code from './code.mjs';
import { quit, sleep, startStack } from './stack.mjs';

const SECONDS = Number(process.env.JUDGE_TEST_SECONDS) || 40, MOST = Number(process.env.JUDGE_TEST_MOST) || Infinity, real = process.env.JUDGE_TEST_ROOM === '';
const PRINTS = (n) => `${code.fresh('')}\nprocess.stdin.resume(); process.stdout.write('\\0'.repeat(${n})); process.stderr.write('\\0'.repeat(9000));`;

/** The busy address, in a process of its own, so that what it costs to ask isn't counted for those who answer. */
async function visitor({ base, seconds }) {
  const until = Date.now() + seconds * 1000, ip = '203.0.113.9', said = {}, done = [], head = (key) => ({ origin: 'http://localhost:3170', 'x-client-key': key, 'x-real-ip': ip, 'x-player': '1', 'content-type': 'application/json' });
  const keys = Array.from({ length: 400 }, (_, i) => `visitor-number-${String(i).padStart(20, '0')}`);
  let bytes = 0, turn = 0;
  const count = (what) => { said[what] = (said[what] ?? 0) + 1; };
  const post = async (key, body) => { const res = await fetch(`${base}/runs`, { method: 'POST', headers: head(key), body: JSON.stringify(body) }); count(`press ${res.status}`); const { data } = await res.json(); return res.status === 202 ? data : null; };
  const hear = async (key, id) => { const res = await fetch(`${base}/runs/${id}/events`, { headers: head(key), signal: AbortSignal.timeout(120_000) }); count(`result ${res.status}`); bytes += (await res.arrayBuffer()).byteLength; return res.status; };
  const often = (pause, what) => (async () => { while (Date.now() < until) { try { await what(); } catch { count('broken off'); } await sleep(pause); } })();
  const large = { lang: 'js', code: `${PRINTS(60_000)}\n//${'x'.repeat(60_000)}`, tests: Array.from({ length: 12 }, () => ({ input: 'x'.repeat(8000) })) };
  { const first = await post(keys[0], large); if (first) { await hear(keys[0], first.id); done.push([keys[0], first.id]); } }
  const streams = [];
  for (let i = 0; i < 80 && done.length; i++) {
    const s = net.connect(new URL(base).port, '127.0.0.1');
    s.on('error', () => {});
    s.write(`GET /api/judge/runs/${done[0][1]}/events HTTP/1.1\r\nHost: localhost\r\n${Object.entries(head(done[0][0])).map(([k, v]) => `${k}: ${v}\r\n`).join('')}\r\n`);
    s.pause();
    streams.push(s);
  }
  await Promise.all([
    often(20, async () => { const key = keys[++turn % keys.length], run = await post(key, large); if (run) done.push([key, run.id]); }),                     // known already
    often(200, async () => { const key = keys[++turn % keys.length]; await post(key, { ...large, code: `${PRINTS(60_000)}\n//${turn}${'y'.repeat(50_000)}` }); }),   // new ones
    ...Array.from({ length: 6 }, () => often(5, async () => { const at = done[Math.floor(Math.random() * done.length)]; if (at) await hear(...at); })),
    often(20, async () => { count(`languages ${(await fetch(`${base}/languages`, { headers: head(keys[1]) })).status}`); }),
  ]);
  streams.forEach((s) => s.destroy());
  return { said, mb: Math.round(bytes / 2 ** 20) };
}

if (process.env.JUDGE_TEST_PART === 'visitor') {
  process.once('message', async (what) => { process.send(await visitor(what), () => process.exit(0)); });
} else {
  // On the cores of the server there is one place, whatever this computer has.
  const held = { JUDGE_TEST_HELD: process.env.JUDGE_TEST_HELD || '40' };
  const env = real ? { ...held, ...Object.fromEntries(['JUDGE_TEST_ROOM', 'JUDGE_SLOTS', 'JUDGE_FREE_MB', 'JUDGE_OTHERS_BUSY', 'JUDGE_API_LAG_MS', 'JUDGE_FENCE_MS', 'JUDGE_START_MS', 'JUDGE_BEAT_MS'].map((k) => [k, ''])), JUDGE_SLOTS: '1' } : held;
  for (const key of ['XDG_RUNTIME_DIR', 'DBUS_SESSION_BUS_ADDRESS', 'USER', 'LOGNAME']) if (real && process.env[key]) env[key] = process.env[key];
  const stack = await startStack({ env }), file = path.join(stack.cwd, 'data', 'judge'), at = (list, part) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * part))] ?? NaN;
  const pids = [stack.api.pid, stack.judge.pid], mb = () => fs.readdirSync(file).reduce((n, f) => n + (fs.statSync(path.join(file, f), { throwIfNoEntry: false })?.size ?? 0), 0) / 2 ** 20;
  if (process.env.JUDGE_TEST_CORES) for (const pid of pids) execFileSync('taskset', ['-a', '-cp', process.env.JUDGE_TEST_CORES, String(pid)]);
  const spent = (pid) => { try { const t = fs.readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' '); return (Number(t[11]) + Number(t[12])) / 100; } catch { return NaN; } };
  let late = Infinity;
  try {
    const ask = async (list) => { const from = performance.now(); const res = await fetch(`http://127.0.0.1:${stack.port}/api/health`); await res.arrayBuffer(); list.push(performance.now() - from); };
    const quiet = [], busy = [];
    for (let i = 0; i < 200; i++) { await ask(quiet); await sleep(15); }
    const child = fork(fileURLToPath(import.meta.url), { env: { ...process.env, JUDGE_TEST_PART: 'visitor' } }), before = pids.map(spent);
    let out = null, largest = 0;
    child.send({ base: stack.base, seconds: SECONDS });
    child.once('message', (m) => { out = m; });
    const ended = new Promise((ok) => child.once('exit', ok));
    let going = true;
    const sizes = (async () => { while (going) { largest = Math.max(largest, mb()); await sleep(1000); } })();
    // Somebody from another address, who only wants one small thing now and then
    const other = [];
    const others = (async () => { while (going) { const from = Date.now(), events = await stack.person().press({ lang: 'js', slug: code.SLUG, kind: 'run', only: ['Only the 0'], code: real ? `${code.GOOD}\n// ${from}` : code.straw(20) }); other.push(events.findLast((e) => e.type === 'done') ? Date.now() - from : NaN); await sleep(3000); } })();
    const asked = (async () => { while (going) { await ask(busy); await sleep(15); } })();
    await ended;
    going = false;
    await Promise.all([asked, sizes, others]);
    late = at(busy, 0.99);
    const used = pids.map((pid, i) => spent(pid) - before[i]), show = (list) => `${at(list, 0.5).toFixed(1)} ms in the middle, 99 of 100 in ${at(list, 0.99).toFixed(1)}, at most ${at(list, 1).toFixed(1)}`;
    console.log(`one address for ${SECONDS} s: ${JSON.stringify(out?.said)}, ${out?.mb} MB of results read
  the rest of the site before: ${show(quiet)}
  the rest of the site then:   ${show(busy)} (${busy.length} asked)
  a small press from somewhere else has its result after ${at(other, 0.5)} ms in the middle, at most ${at(other, 1)} (${other.length} pressed)
  slower than 25, 50, 100 and 200 ms: ${[25, 50, 100, 200].map((ms) => busy.filter((b) => b > ms).length).join(', ')}
  the processor: the API ${used[0].toFixed(1)} s, the judge ${used[1].toFixed(1)} s of ${SECONDS}
  the files of the judge: at most ${largest.toFixed(0)} MB`);
    for (const [who, { log }] of [['the API', stack.api], ['the judge', stack.judge]]) { const lines = log.split('\n').filter((l) => l.startsWith('[held]')); console.log(`\nwhat held ${who} up for longer than ${held.JUDGE_TEST_HELD} ms: ${lines.length} lines, the longest\n${lines.sort((a, b) => parseFloat(/ ([\d.]+) ms/.exec(b)[1]) - parseFloat(/ ([\d.]+) ms/.exec(a)[1])).slice(0, 25).join('\n')}`); }
    if (/Error|broke|could not/i.test(stack.judge.log + stack.api.log.split('\n').filter((l) => /judge/.test(l)).join('\n'))) console.log(`what was said\n${stack.judge.log.slice(-1500)}`);
    await quit(stack.judge);
  } finally { await stack.close(); }
  process.exit(late > MOST ? 1 : 0);
}
