// The real server (server.js with its rooms and its training child) on two cores, with an empty folder and a port of its own.
//
//   const S = await stand({ port: 3181, env: { … } })     S.kill() = kill -9     S.start() again on the same folder     S.end()
//   S.use('api')        what the probe wrote: [{ at, rss, most, buffers, busy, cpu, kinds }]
//   S.disk()            bytes of every file of the databases
//
// Two cores: on Windows with the processor affinity of the process (children inherit it), on Linux with taskset.
// The cores are slow ones of this PC (CORES, a list), which still are about one and a half times as fast as those of the server.
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(process.env.STRESS_ROOT || path.join(here, '../../..'));
export const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
export const MB = 1024 * 1024;
const WINDOWS = process.platform === 'win32';
const CORES = (process.env.CORES || (WINDOWS && os.cpus().length >= 32 ? '20,24' : '0,1')).split(',').map(Number);
const MASK = CORES.reduce((m, c) => m + 2 ** c, 0);

/** One PowerShell for everything that Node can't ask Windows: which cores, which children. */
const shell = WINDOWS ? (() => {
  let p = null, text = '', waiting = [];
  const end = () => { p?.kill(); p = null; text = ''; waiting = []; };
  const open = () => {
    p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '-'], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
    p.stdout.on('data', (d) => { text += d; for (let i; (i = text.indexOf('##done')) >= 0;) { const said = text.slice(0, i).trim(); text = text.slice(i + 6).replace(/^\r?\n/, ''); waiting.shift()?.(said); } });
    p.unref(); p.stdin.unref?.(); p.stdout.unref?.();
  };
  // One that says nothing for 15 seconds is given up, and the next question goes to a new one.
  return Object.assign((command) => new Promise((done) => {
    if (!p) open();
    const mine = p, timer = setTimeout(() => { if (p === mine) { p = null; text = ''; waiting = []; } mine.kill(); answer(''); }, 15_000);
    const answer = (said) => { clearTimeout(timer); if (!waiting.length) mine.stdout.unref?.(); done(said); };
    p.stdout.ref?.(); waiting.push(answer); p.stdin.write(`${command}\nWrite-Output '##done'\n`);
  }), { end });
})() : null;
const numbers = (said) => said.split(/\s+/).filter(Boolean).map(Number);
/** The process and everything below it. Windows keeps the number of a parent that is long gone and gives it out again: so only who began after that parent is its child. */
export async function family(pid) {
  if (!WINDOWS) {
    const all = fs.readdirSync('/proc').filter((n) => /^\d+$/.test(n)).flatMap((n) => { try { const s = fs.readFileSync(`/proc/${n}/stat`, 'utf8'); return [[Number(n), Number(s.slice(s.lastIndexOf(')') + 2).split(' ')[1])]]; } catch { return []; } });
    const out = [pid]; for (let i = 0; i < out.length; i++) out.push(...all.filter(([, p]) => p === out[i]).map(([n]) => n));
    return out;
  }
  return numbers(await shell(`$all = Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,CreationDate -Filter "Name='node.exe'"; $born = @{}; foreach ($p in $all) { $born[[int]$p.ProcessId] = $p.CreationDate }; $out = @(${pid}); for ($i = 0; $i -lt $out.Count; $i++) { $from = $born[[int]$out[$i]]; if ($from) { foreach ($p in $all) { if ($p.ParentProcessId -eq $out[$i] -and $p.CreationDate -ge $from -and $out -notcontains $p.ProcessId) { $out += $p.ProcessId } } } }; $out -join ' '`));
}
/** since: when our API was started. Who is older than that isn't ours, whatever its number. */
const pin = (pids, since) => (WINDOWS ? shell(`$since = [DateTimeOffset]::FromUnixTimeMilliseconds(${since - 500}).LocalDateTime; foreach ($i in ${pids.join(',')}) { try { $p = Get-Process -Id $i -ErrorAction Stop; if ($p.ProcessName -eq 'node' -and $p.StartTime -ge $since) { $p.ProcessorAffinity = ${MASK} } } catch {} }`) : Promise.resolve());
export const coresOf = async (pid) => (WINDOWS ? shell(`try { (Get-Process -Id ${pid} -ErrorAction Stop).ProcessorAffinity } catch { 'gone' }`) : 'taskset');
/** Open handles of a process (Windows counts files, sockets, events; Linux: file descriptors). */
export const handles = async (pid) => (WINDOWS ? Number(await shell(`try { (Get-Process -Id ${pid} -ErrorAction Stop).HandleCount } catch { -1 }`)) : fs.readdirSync(`/proc/${pid}/fd`).length);
export const lives = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

const freeAt = (port, host) => new Promise((done) => { const s = net.createServer().once('error', () => done(false)).listen({ port, host, exclusive: true }, () => s.close(() => done(true))); });
const free = async (port) => { for (const host of ['127.0.0.1', '::1', '::']) if (!await freeAt(port, host)) return false; return true; };
/** Every server that was started here and not ended yet, for whoever has to clear up after an error. */
export const open = new Set();

export async function stand({ port = Number(process.env.STRESS_PORT || 3181), env = {}, rooms = true, folder } = {}) {
  const most = port >= 4200 ? 4219 : 3199;
  if (port < 3180 || port > most) throw new Error('ports 3180 to 3199 and 4200 to 4219 are ours');
  while (!await free(port)) { port += 1; if (port > most) throw new Error('no port of ours is free'); }
  const cwd = folder || fs.mkdtempSync(path.join(process.env.STRESS_TEMP || os.tmpdir(), 'ml-stress-'));
  const S = { cwd, port, root: `http://127.0.0.1:${port}`, ws: `ws://127.0.0.1:${port}`, api: null, log: '', starts: 0 };
  const probe = pathToFileURL(path.join(here, 'probe.mjs')).href;
  S.start = async (more = {}) => {
    const all = {
      PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE,
      PORT: String(port), NODE_ENV: 'development', CRONS: 'off', EDITOR_WORKER: 'off', COPIES: 'off', ROOMS: rooms ? undefined : 'off', ROOMS_PORT: '0', DOTENV_CONFIG_PATH: path.join(cwd, 'none.env'),
      VAULT_PASSWORD: 'a test password', VAULT_JWT_SECRET: 'stress', GPU_WORKER_TOKEN: 'a token of the tests',
      STRESS_TRACE: process.env.STRESS_TRACE, STRESS_IDLE: process.env.STRESS_IDLE, NODE_OPTIONS: `--import ${probe}`, STRESS_HOME: cwd, STRESS_ROOT: ROOT, ...env, ...more,
    };
    for (const k of Object.keys(all)) if (all[k] === undefined) delete all[k];
    const [file, ...args] = WINDOWS ? [process.execPath] : ['taskset', '-c', CORES.join(','), process.execPath];
    S.startedAt = Date.now(); const api = spawn(file, [...args, path.join(ROOT, 'server.js')], { cwd, env: all, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    S.api = api; S.starts += 1;
    for (const s of [api.stdout, api.stderr]) s.on('data', (d) => { S.log += d; if (S.log.length > 4e6) S.log = S.log.slice(-2e6); });
    api.ended = new Promise((done) => { api.once('exit', (code, signal) => { if (!api.wanted) S.died = `the API ended by itself with ${signal || code}: ${/\n(\w*Error[^\n]*)/.exec(S.log.slice(-6000))?.[1] ?? ''}`; done(signal || code); }); });
    await pin([api.pid], S.startedAt);
    await S.until('the server', async () => { if (api.exitCode !== null) throw new Error('it ended'); return (await fetch(`${S.root}/api/health`)).ok; });
    S.readyAfter = Date.now() - S.startedAt;
    await pin(await family(api.pid), S.startedAt);
    return S;
  };
  S.until = async (what, test, ms = 60_000, every = 50) => {
    const end = Date.now() + ms; let wrong;
    for (;;) {
      try { const v = await test(); if (v) return v; } catch (err) { wrong = err; }
      if (Date.now() > end || S.api.exitCode !== null) throw new Error(`timed out: ${what} ${wrong?.message || ''}\n${S.log.slice(-3000)}`);
      await sleep(every);
    }
  };
  /** kill -9 of the API alone: its children have to notice. */
  const die = async () => { S.api.wanted = true; S.api.kill('SIGKILL'); await S.api.ended; };
  S.kill = async () => { if (WINDOWS) throw new Error('servers are only killed on the machine of GitHub, not on this PC'); await die(); };
  /** The ordinary restart of the process manager: a signal to the API alone, at most 20 seconds to end in order, then the next one on the same folder. → { ended: ms, forced, back: ms } */
  S.restart = async () => {
    if (WINDOWS) throw new Error('servers are only restarted on the machine of GitHub, not on this PC');
    const t = Date.now(); S.api.wanted = true; S.api.kill('SIGINT'); const forced = await Promise.race([S.api.ended.then(() => false), sleep(20_000).then(() => true)]); if (forced) await die();
    const ended = Date.now() - t; await S.start(); return { ended, forced, back: Date.now() - t };
  };
  S.family = () => family(S.api.pid);
  S.use = (who) => { try { return fs.readFileSync(path.join(cwd, `use-${who}.jsonl`), 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }); } catch { return []; } };
  S.last = (who) => S.use(who).at(-1);
  S.most = (who, what = 'most', since = 0) => S.use(who).reduce((m, u) => (u.at >= since ? Math.max(m, u[what]) : m), 0);
  S.disk = () => { const out = {}; const walk = (dir) => { let list = []; try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; } for (const f of list) { const at = path.join(dir, f.name); if (f.isDirectory()) walk(at); else out[path.relative(cwd, at).replaceAll('\\', '/')] = fs.statSync(at, { throwIfNoEntry: false })?.size ?? 0; } }; walk(path.join(cwd, 'data')); return out; };
  S.full = (on) => { const at = path.join(cwd, 'disk-full'); if (on) fs.writeFileSync(at, ''); else fs.rmSync(at, { force: true }); return sleep(300); };
  /** Watches the API while `work` runs. → [[ms, 'what it did', 'called from']], the longest first */
  S.profile = async (work) => {
    const flag = path.join(cwd, 'profile'), file = path.join(cwd, 'api.cpuprofile');
    fs.rmSync(file, { force: true }); fs.writeFileSync(flag, ''); await sleep(300); await work(); fs.rmSync(flag); await S.until('the profile', () => fs.existsSync(file) && fs.statSync(file).size > 0, 10_000); await sleep(300);
    const { nodes, samples, timeDeltas } = JSON.parse(fs.readFileSync(file)), byId = new Map(nodes.map((n) => [n.id, n])), up = new Map(nodes.flatMap((n) => (n.children ?? []).map((c) => [c, n]))), all = new Map();
    const nameOf = (n) => `${n.callFrame.functionName || '(nameless)'} ${path.basename(n.callFrame.url)}:${n.callFrame.lineNumber + 1}`, ours = (n) => { for (let m = n; m; m = up.get(m.id)) if (/services|controllers|crons|helpers|middlewares/.test(m.callFrame.url)) return nameOf(m); return ''; };
    samples.forEach((id, i) => { const n = byId.get(id), key = `${nameOf(n)} < ${ours(n)}`; all.set(key, (all.get(key) ?? 0) + timeDeltas[i] / 1000); });
    return [...all].filter(([k]) => !/^\(idle\)|^\(program\)/.test(k)).sort((a, b) => b[1] - a[1]).map(([k, n]) => [Math.round(n * 10) / 10, k]);
  };
  S.closing = new Set();                                                                          // who still listens when the stand is taken down
  S.end = async ({ keep = false } = {}) => {
    open.delete(S); S.ended = true; for (const r of S.closing) r.close();
    const all = await S.family().catch(() => []);
    // Nobody is ended by a number: it can be somebody else's by now. The API is asked to end, and ends its own children by their handles first (probe.mjs).
    if (S.api.exitCode === null && !S.api.signalCode) { S.api.wanted = true; fs.writeFileSync(path.join(cwd, 'end'), ''); await Promise.race([S.api.ended, sleep(8000)]); if (S.api.exitCode === null && !S.api.signalCode) await die(); }
    for (let i = 0; i < 60 && all.some((pid) => pid !== S.api.pid && lives(pid)); i++) await sleep(200);
    S.stayed = all.filter((pid) => pid !== S.api.pid && lives(pid)); if (S.stayed.length) console.log(`RED still there after the end, or their numbers are somebody else's by now: ${S.stayed.join(', ')}. I leave them alone.`);
    if (!open.size) shell?.end();
    await sleep(500);
    if (!keep && !folder) for (let i = 0; i < 20; i++) try { fs.rmSync(cwd, { recursive: true, force: true }); break; } catch { await sleep(300); }
  };
  open.add(S);
  await S.start();
  return S;
}

export const at = (list, part) => [...list].sort((a, b) => a - b)[Math.max(0, Math.ceil(list.length * part) - 1)] ?? 0;
export const mb = (n) => `${(n / MB).toFixed(1)} MB`;
export const ms = (n) => `${n.toFixed(1)} ms`;
