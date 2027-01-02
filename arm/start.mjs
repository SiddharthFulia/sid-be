// What does it cost the one thread of a process to start a program, and does that grow with its memory?   node start.mjs [api]
import { fork, spawn } from 'node:child_process';
import inspector from 'node:inspector';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
const ME = fileURLToPath(import.meta.url), [FILE, ARGS] = process.platform === 'win32' ? ['cmd', ['/c', 'exit']] : ['/bin/true', []], TIMES = 25;
const begin = () => { const from = performance.now(), p = spawn(FILE, ARGS, { stdio: ['ignore', 'pipe', 'pipe'] }), ms = performance.now() - from; return { ms, over: new Promise((r) => { p.once('close', r); }) }; };
const many = async () => { const all = []; for (let i = 0; i < TIMES; i++) { const { ms, over } = begin(); all.push(ms); await over; } return all; };
const say = (all) => { const s = [...all].sort((a, b) => a - b); return `first ${all[0].toFixed(1)}, middle ${s[s.length >> 1].toFixed(1)}, most ${s.at(-1).toFixed(1)} ms`; };
if (!isMainThread) { parentPort.on('message', async () => parentPort.postMessage(await many())); }
else if (process.argv[2] === 'helper') { process.on('message', async () => { await begin().over; process.send('over'); }); }
else {
  if (process.argv[2] === 'api') { const log = console.log; console.log = () => {}; await import(pathToFileURL(path.resolve(process.env.ROOT ?? '.', 'app.js')).href); console.log = log; }
  const thread = new Worker(ME), helper = fork(ME, ['helper']), kept = [], rss = () => process.memoryUsage.rss() / 1048576;
  await new Promise((r) => { thread.once('online', r); });
  for (const size of [0, 200, 300, 400, 800, 1500]) {
    while (rss() < size) kept.push(Buffer.alloc(8 * 1048576, 1));
    const name = `${process.argv[2] ?? 'bare'} ${String(Math.round(rss())).padStart(4)} MB`;
    console.log(`${name}  by itself: ${say(await many())}`);
    if (size === 400) { const s = new inspector.Session(), ask = (m, p) => new Promise((r) => { s.post(m, p, r); }); s.connect(); await ask('Profiler.enable'); await ask('Profiler.setSamplingInterval', { interval: 500 }); await ask('Profiler.start'); console.log(`${name}  by itself, while it is being looked at as in the test: ${say(await many())}`); await ask('Profiler.stop'); s.disconnect(); }
    // A thread starts them: what does the loop of the main one notice?
    let over = false, worst = [], last = performance.now(); const turn = () => { const now = performance.now(); worst.push(now - last); last = now; if (!over) setImmediate(turn); }; setImmediate(turn);
    const its = await new Promise((r) => { thread.once('message', r); thread.postMessage('go'); }); over = true; worst.sort((a, b) => b - a);
    console.log(`${name}  by a thread: ${say(its)}; the longest turns of the main loop meanwhile ${worst.slice(0, 5).map((n) => n.toFixed(1)).join(' ')} ms`);
    const sent = [], back = []; for (let i = 0; i < TIMES; i++) { const from = performance.now(), answer = new Promise((r) => { helper.once('message', r); }); helper.send('go'); sent.push(performance.now() - from); await answer; back.push(performance.now() - from); }
    console.log(`${name}  by a small helper: to ask it ${say(sent)}; until the program is over ${say(back)}`);
  }
  process.exit();
}
