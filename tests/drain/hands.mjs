// Does to the server what PM2 does, by the rules of ecosystem.config.cjs: starts every app, and
// starts it again when it ends; a normal restart sends SIGINT to the process (and to all of its
// children, unless the app says `treekill: false`), waits `kill_timeout`, then ends it by force.
// On GitHub's machine the real PM2 does it (pm2.mjs); here a Windows PC is enough, where a file
// stands for a signal (preload.mjs).
//
// Nobody is ended by a number: it is given out again as soon as its process is gone, and then it is somebody
// else's. Of a main process there is a handle. Its children read in a file with their own number, in the folder
// of this run, that they are to end, and do it themselves. What can't read (ffmpeg) is ended by its parent, by its handle.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

/** `env`: for every process. `run`: an empty folder; the data of the server lies in <run>/home. */
export async function startHands({ run, env, outside, log }) {
  const home = path.join(run, 'home'), pids = path.join(run, 'pids'), signals = path.join(run, 'signals');
  if (fs.existsSync(pids)) throw new Error(`${run} was used before. Its numbers are of processes that are long gone.`);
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
    for (const pid of readers(a)) fs.rmSync(path.join(pids, pid), { force: true });      // children of the one before, which is gone
    const preload = pathToFileURL(path.join(ROOT, 'tests', 'drain', 'preload.mjs')); preload.search = new URLSearchParams({ outside, run, app: a.name, signals: 'file' });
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
  /** Those of its children that can read, by what its processes wrote down (preload.mjs). Some of them may be gone. */
  const readers = (a) => fs.readdirSync(pids).filter((pid) => { try { return fs.readFileSync(path.join(pids, pid), 'utf8') === `${a.name} node`; } catch { return false; } });
  /** A signal for the main process, and with `all` for everything it started, as PM2 does it. */
  const tell = (a, name, all) => {
    const { child } = a;
    if (!child) return;
    const word = all && name !== 'SIGKILL' ? `${name} TOOLS` : name;
    for (const pid of [child.pid, ...(all ? readers(a) : [])]) {
      const at = path.join(signals, String(pid));
      try { fs.writeFileSync(`${at}.part`, word); fs.renameSync(`${at}.part`, at); } catch { /* it is being read */ }
    }
    // One that hangs hears nothing.
    if (name === 'SIGKILL') setTimeout(() => { if (child.exitCode === null && !child.signalCode) child.kill('SIGKILL'); }, 200);
  };
  const over = async (a, child, ms) => { for (const end = Date.now() + ms; child.exitCode === null && !child.signalCode; await sleep(20)) if (Date.now() > end) return false; return true; };

  const restartOne = async (a, { force = false } = {}) => {
    const { child } = a;
    // A second restart while the first waits: the process gets its signal once more, and one new process is enough.
    if (a.busy) { tell(a, force ? 'SIGKILL' : 'SIGINT', force || a.treekill !== false); return a.busy; }
    let free; a.busy = new Promise((r) => { free = r; });
    a.asked = true;
    if (child) {
      const took = Date.now(), all = force || a.treekill !== false;
      tell(a, force ? 'SIGKILL' : 'SIGINT', all);
      if (!force && !await over(a, child, a.kill_timeout ?? 1600)) { a.late = (a.late ?? 0) + 1; tell(a, 'SIGKILL', true); }
      await over(a, child, 15_000);
      a.took = Date.now() - took;
    }
    a.asked = false; a.busy = null;
    if (!hands.stopping && !a.child) begin(a);
    free();
    return undefined;
  };
  /** Any other signal, to the main process alone. */
  hands.signal = (name, what) => { const a = hands.apps.get(name); if (a) tell(a, what, false); };
  hands.restart = (how = {}) => Promise.all([...hands.apps.values()].filter((a) => !how.only || how.only.includes(a.name)).map((a) => restartOne(a, how)));
  /** As the end that nobody asked for: the main process alone is killed, its children find out by themselves. */
  hands.crash = (only) => { for (const a of hands.apps.values()) if (!only || only.includes(a.name)) a.child?.kill('SIGKILL'); };
  hands.log = (name) => hands.apps.get(name)?.last ?? '';
  hands.pid = (name) => hands.apps.get(name)?.child?.pid;
  hands.ready = async (url, ms = 40_000) => { for (const end = Date.now() + ms; ;) { try { if ((await fetch(url, { signal: AbortSignal.timeout(3000) })).ok) return; } catch { /* not yet */ } if (Date.now() > end) throw new Error(`the server does not answer:\n${hands.log('sid-be').slice(-1500)}`); await sleep(50); } };
  hands.close = async () => {
    hands.stopping = true;
    for (const a of hands.apps.values()) tell(a, 'SIGKILL', true);
    await sleep(500);
    out.end();
  };
  for (const a of apps) { hands.apps.set(a.name, { ...a, last: '' }); begin(hands.apps.get(a.name)); }
  return hands;
}
