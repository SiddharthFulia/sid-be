// The hands of the real thing, for a Linux machine: PM2 itself starts and restarts the three
// apps, with everything as it stands in ecosystem.config.cjs (signals, kill_timeout, treekill,
// max_restarts). Only the environment and preload.mjs come on top. hands.mjs does the same on a
// computer without PM2; both have the same functions.
//
// The server runs from the folder that ecosystem.config.cjs names, so a copy of the repository
// has to lie there. .github/workflows/linux-drain.yml shows how.

import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { ROOT } from './hands.mjs';

const call = promisify(execFile), sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const pm2 = (...args) => call('pm2', args, { maxBuffer: 2 ** 26, env: { ...process.env, PM2_DISCRETE_MODE: 'true' } });

/** Every process of this machine: { pid, ppid, age, what } */
export const processes = () => execFileSync('ps', ['-eo', 'pid=,ppid=,etimes=,args=']).toString().trim().split('\n').map((l) => { const [, pid, ppid, age, what] = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/.exec(l); return { pid: Number(pid), ppid: Number(ppid), age: Number(age), what }; });

/** All of this ends processes by their numbers and empties PM2, so it is for a machine that is thrown away afterwards. */
export const onlyThere = () => { if (process.platform !== 'linux' || process.env.GITHUB_ACTIONS !== 'true') throw new Error("This is for GitHub's machine only: it takes everything out of PM2 and ends processes."); };

/** Milliseconds PM2 let this program wait, all its waits in this piece of its log together. */
export const pausesIn = (words, name) => [...words.matchAll(/App \[([^\]]+):\d+\] will restart in (\d+) ?ms/g)].reduce((n, [, who, ms]) => n + (who === name ? Number(ms) : 0), 0);

/** How often PM2 has started this program in this piece of its log. Its own counter leaves out a start that follows a stop. */
export const startsIn = (words, name) => [...words.matchAll(/App \[([^\]]+):\d+\] online/g)].filter(([, who]) => who === name).length;

export async function startPm2({ run, env, outside, log }) {
  onlyThere();
  const { apps } = createRequire(import.meta.url)(path.join(ROOT, 'ecosystem.config.cjs')), home = apps[0].cwd, names = apps.map((a) => a.name);
  for (const f of ['pids', 'signals', 'tmp']) fs.mkdirSync(path.join(run, f), { recursive: true });
  if (!fs.existsSync(path.join(home, 'server.js'))) throw new Error(`There has to be a copy of the repository in ${home}`);
  // The data of the run before. The folder itself may be a disk of its own.
  const data = path.join(home, 'data');
  fs.mkdirSync(data, { recursive: true });
  for (const f of fs.readdirSync(data)) if (f !== 'lost+found') fs.rmSync(path.join(data, f), { recursive: true, force: true });
  const mine = apps.map((a) => {
    const preload = pathToFileURL(path.join(home, 'tests', 'drain', 'preload.mjs')); preload.search = new URLSearchParams({ outside, run, app: a.name });
    return { ...a, node_args: ['--import', preload.href], env: { ...a.env, ...env, TMPDIR: path.join(run, 'tmp'), DOTENV_CONFIG_PATH: path.join(run, 'none.env') }, out_file: log, error_file: log, merge_logs: true };
  });
  const file = path.join(run, 'ecosystem.config.cjs');
  fs.writeFileSync(file, `module.exports = ${JSON.stringify({ apps: mine }, null, 2)};\n`);
  await pm2('delete', 'all').catch(() => {});
  await pm2('start', file);

  const hands = { home, run, file, real: true };
  const list = async () => JSON.parse((await pm2('jlist')).stdout.replace(/^[^[]*(?=\[)/, ''));
  let known = [];
  const look = async () => { known = (await list()).map((a) => ({ name: a.name, pid: a.pid, status: a.pm2_env.status, restarts: a.pm2_env.restart_time, unstable: a.pm2_env.unstable_restarts })); return known; };
  await look();
  const tree = (pid) => { const all = processes(), found = pid ? [pid] : []; for (let i = 0; i < found.length; i += 1) for (const p of all) if (p.ppid === found[i]) found.push(p.pid); return found; };
  const kill = (pid, name) => { try { process.kill(pid, name); } catch { /* gone already */ } };
  hands.look = look;
  hands.processes = processes;
  /** What PM2 said about it the last time: { name, pid, status, restarts } */
  hands.known = (name) => known.find((a) => a.name === name);
  hands.pid = (name) => known.find((a) => a.name === name)?.pid;
  hands.signal = (name, what) => { const pid = hands.pid(name); if (pid) kill(pid, what); };
  hands.tree = (name) => tree(hands.pid(name));
  hands.restart = async ({ force = false, only } = {}) => {
    const some = only ?? names;
    await look();
    if (force) {
      // First nobody can do anything any more, then the main processes, then what they started.
      const main = some.map(hands.pid).filter(Boolean);
      for (const pid of main) kill(pid, 'SIGSTOP');
      const all = main.flatMap(tree);
      for (const pid of [...main, ...all]) kill(pid, 'SIGKILL');
    } else await pm2('restart', ...(only ?? [file]), '--update-env');
    for (let i = 0; i < 100; i += 1) { await look(); if (some.every((n) => known.find((a) => a.name === n)?.status === 'online')) return; await sleep(100); }
    throw new Error(`PM2 gave up: ${JSON.stringify(known)}`);
  };
  /** What a deploy does on the server, without fetching anything from elsewhere. */
  hands.deploy = async () => {
    await call('git', ['reset', '--hard', 'HEAD'], { cwd: home });
    await call('npm', ['install', '--omit=dev', '--no-audit', '--no-fund', '--prefer-offline'], { cwd: home, maxBuffer: 2 ** 26 });
    await pm2('startOrRestart', file, '--update-env');
    await sleep(300); await look();
  };
  hands.crash = (only) => { for (const n of only ?? names) hands.signal(n, 'SIGKILL'); };
  /** What PM2 has written so far, and since then: how long it let a program wait before it started it again. The wait grows when one fall follows another within 30 s. */
  const pm2log = path.join(process.env.PM2_HOME ?? path.join(process.env.HOME ?? '', '.pm2'), 'pm2.log');
  hands.written = () => { try { return fs.statSync(pm2log).size; } catch { return 0; } };
  hands.paused = (name, from) => { try { return pausesIn(fs.readFileSync(pm2log).subarray(from).toString('utf8'), name); } catch { return 0; } };
  /** How often a program was started since then. */
  hands.starts = (name, from) => { try { return startsIn(fs.readFileSync(pm2log).subarray(from).toString('utf8'), name); } catch { return 0; } };
  /** How a program ended each time since then: "0 SIGINT" in order, whatever else is none. */
  hands.ends = (name, from) => { try { return [...fs.readFileSync(pm2log).subarray(from).toString('utf8').matchAll(/App \[([^\]]+):\d+\] exited with code \[(\d*)\] via signal \[(\w*)\]/g)].filter((m) => m[1] === name).map((m) => `${m[2] || '?'} ${m[3]}`.trim()); } catch { return []; } };
  hands.log = () => { try { return fs.readFileSync(log, 'utf8').slice(-4000); } catch { return ''; } };
  hands.ready = async (url, ms = 60_000) => {
    for (const end = Date.now() + ms; ; await sleep(50)) {
      try { if ((await fetch(url, { signal: AbortSignal.timeout(3000) })).ok) { await look(); return; } } catch { /* not yet */ }
      if (Date.now() > end) throw new Error(`the server does not answer: ${JSON.stringify(await look())}\n${hands.log().slice(-1500)}`);
    }
  };
  /** One more program, started as somebody does it by hand: a whole command, which is not in ecosystem.config.cjs. */
  hands.also = async (name, command) => { await pm2('start', command, '--name', name); await look(); };
  /** Somebody stops a program on purpose. */
  hands.stop = async (name) => { await pm2('stop', name); await look(); };
  hands.close = async () => { await pm2('delete', 'all').catch(() => {}); };
  return hands;
}
