// Does to the server what PM2 does, by the rules of ecosystem.config.cjs: starts every app, and
// starts it again when it ends; a normal restart sends SIGINT to the process (and to all of its
// children, unless the app says `treekill: false`), waits `kill_timeout`, then ends it by force.
// On GitHub's machine the real PM2 does it (pm2.mjs); here a Windows PC is enough, where a file
// stands for a signal (preload.mjs).

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const win = process.platform === 'win32';
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

/** `env`: for every process. `run`: an empty folder; the data of the server lies in <run>/home. */
export async function startHands({ run, env, outside, log }) {
  const home = path.join(run, 'home'), pids = path.join(run, 'pids'), signals = path.join(run, 'signals');
  for (const f of [home, pids, signals, path.join(run, 'tmp')]) fs.mkdirSync(f, { recursive: true });
  const { apps } = createRequire(import.meta.url)(path.join(ROOT, 'ecosystem.config.cjs'));
  const out = fs.createWriteStream(log, { flags: 'a' });
  const all = {
    PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: path.join(run, 'tmp'), TMP: path.join(run, 'tmp'), TMPDIR: path.join(run, 'tmp'), HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE,
    DOTENV_CONFIG_PATH: path.join(run, 'none.env'), ...env,
  };
  for (const key of Object.keys(all)) if (all[key] === undefined) delete all[key];
  const hands = { home, run, apps: new Map(), starts: 0, ended: [], stopping: false };

  const begin = (a) => {
    a.up = Date.now(); hands.starts += 1;
    const preload = pathToFileURL(path.join(ROOT, 'tests', 'drain', 'preload.mjs')); preload.search = new URLSearchParams({ outside, run, app: a.name });
    const child = spawn(process.execPath, ['--import', preload.href, path.join(ROOT, a.script)], { cwd: home, env: { ...all, ...a.env, NODE_ENV: all.NODE_ENV, name: a.name }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    a.child = child;
    for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { a.last = (a.last + d).slice(-4000); out.write(`${new Date().toISOString().slice(11, 23)} ${a.name} ${d}`); });
    child.once('exit', (code, signal) => {
      hands.ended.push({ at: Date.now(), app: a.name, code, signal, asked: a.asked });
      if (a.child !== child) return;
      a.child = null;
      if (!hands.stopping && !a.asked && a.autorestart !== false) { a.again = (a.again ?? 0) + 1; begin(a); }
    });
  };
  /** The process of an app and everything it started, and what those started. */
  const tree = (a) => {
    if (!a.child) return [];
    if (!win) {
      const lines = spawnSync('ps', ['-eo', 'pid=,ppid=']).stdout.toString().trim().split('\n').map((l) => l.trim().split(/\s+/).map(Number)), found = [a.child.pid];
      for (let i = 0; i < found.length; i += 1) for (const [pid, parent] of lines) if (parent === found[i] && !found.includes(pid)) found.push(pid);
      return found.map((pid) => ({ pid, kind: 'node' }));
    }
    const noted = fs.readdirSync(pids).map((pid) => { try { const [app, kind] = fs.readFileSync(path.join(pids, pid), 'utf8').split(' '); return { pid: Number(pid), app, kind }; } catch { return null; } });
    return [{ pid: a.child.pid, kind: 'node' }, ...noted.filter((p) => p && p.app === a.name && alive(p.pid))];
  };
  const signal = ({ pid, kind }, name) => {
    try {
      if (!win || name === 'SIGKILL') process.kill(pid, name);
      else if (kind === 'node') fs.writeFileSync(path.join(signals, String(pid)), name);
      else process.kill(pid);                            // ffmpeg and the like: gone at once
    } catch { /* gone already */ }
  };
  const over = async (a, child, ms) => { for (const end = Date.now() + ms; child.exitCode === null && !child.signalCode; await sleep(20)) if (Date.now() > end) return false; return true; };

  const restartOne = async (a, { force = false } = {}) => {
    const { child } = a;
    // A second restart while the first waits: the process gets its signal once more, and one new process is enough.
    if (a.busy) { if (child) for (const p of force || a.treekill !== false ? tree(a) : tree(a).slice(0, 1)) signal(p, force ? 'SIGKILL' : 'SIGINT'); return a.busy; }
    let free; a.busy = new Promise((r) => { free = r; });
    a.asked = true;
    if (child) {
      const whole = tree(a), took = Date.now();
      if (force) for (const p of whole) signal(p, 'SIGKILL');
      else {
        // All at the same moment, as far as that goes: an ffmpeg needs a few milliseconds to end after its
        // signal, and a file that stands for one is read every 25. So the tools go when it has been read.
        const sent = a.treekill === false ? whole.slice(0, 1) : whole, nodes = sent.filter((p) => !win || p.kind === 'node');
        for (const p of nodes) signal(p, 'SIGINT');
        if (win) { for (let i = 0; i < 40 && fs.existsSync(path.join(signals, String(child.pid))); i += 1) await sleep(5); await sleep(3); }
        for (const p of sent) if (!nodes.includes(p)) signal(p, 'SIGINT');
        if (!await over(a, child, a.kill_timeout ?? 1600)) { a.late = (a.late ?? 0) + 1; for (const p of [...whole, ...tree(a)]) signal(p, 'SIGKILL'); }
      }
      await over(a, child, 15_000);
      a.took = Date.now() - took;
    }
    a.asked = false; a.busy = null;
    if (!hands.stopping && !a.child) begin(a);
    free();
    return undefined;
  };
  /** Any other signal, to the main process alone. */
  hands.signal = (name, what) => { const a = hands.apps.get(name); if (a?.child) signal({ pid: a.child.pid, kind: 'node' }, what); };
  hands.restart = (how = {}) => Promise.all([...hands.apps.values()].filter((a) => !how.only || how.only.includes(a.name)).map((a) => restartOne(a, how)));
  /** As the end that nobody asked for: the main process alone is killed, its children find out by themselves. */
  hands.crash = (only) => { for (const a of hands.apps.values()) if (!only || only.includes(a.name)) signal({ pid: a.child?.pid }, 'SIGKILL'); };
  hands.log = (name) => hands.apps.get(name)?.last ?? '';
  hands.pid = (name) => hands.apps.get(name)?.child?.pid;
  hands.tree = (name) => tree(hands.apps.get(name));
  hands.ready = async (url, ms = 40_000) => { for (const end = Date.now() + ms; ;) { try { if ((await fetch(url, { signal: AbortSignal.timeout(3000) })).ok) return; } catch { /* not yet */ } if (Date.now() > end) throw new Error(`the server does not answer:\n${hands.log('sid-be').slice(-1500)}`); await sleep(50); } };
  hands.close = async () => {
    hands.stopping = true;
    for (const a of hands.apps.values()) for (const p of tree(a)) signal(p, 'SIGKILL');
    await sleep(300);
    out.end();
  };
  for (const a of apps) { hands.apps.set(a.name, { ...a, last: '' }); begin(hands.apps.get(a.name)); }
  return hands;
}
