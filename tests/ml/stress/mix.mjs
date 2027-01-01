// Does any job on this server slow down the others? Everything at once, step by step. One command, at most 12 minutes, and it says where it is:
//
//   node tests/ml/stress/run.mjs mix          or      node tests/ml/stress/mix.mjs [only these steps, for instance: files all]
//
// It starts a server of its own on the ports 4230 to 4232, with a database of its own in a temporary folder: the API with its rooms, its
// trainings and its copies, the messages and the video editor, each a process as in ecosystem.config.cjs, started, ended and started again as
// PM2 does it. All of them share two cores, as on the live machine. Whoever asks, plays, trains, sends and looks runs on other cores.
// Nothing leaves this machine: broker, models and picture host are stand-ins (mix.inside.mjs). It needs ffmpeg (FFMPEG_PATH, FFPROBE_PATH).
//
// For every step, against `quiet`: the time to answer of ordinary calls (fifty a second, asked at a steady pace, so that a standstill counts for
// everybody it kept waiting), how long the event loop of the API stood still and in which call, the pictures and steps of the matches, the memory
// of every process, and how long each job took itself. The last line is GREEN or RED, and so is the exit code.
//
// The files come at two speeds: as visitors' lines allow (100 Mbit/s each, mix.parts.mjs says where the figures are from), and as fast as this
// machine can. The second is there to compare. A deploy is done twice: for askers who open a connection for every question (so nginx asks when
// its settings say nothing else) and for such who keep theirs. All other steps use new connections.
//
// RED is: 99 of 100 ordinary answers more than 10 ms slower than quiet (not for the steps that only compare); an ordinary question without a
// good answer; a standstill of more than 20 ms; a match that loses a picture, a step or a player; more than 8 GB for all of it together; a job
// that fails. In a deploy: more than 5 s without an answer, a question that fails before or after that, a player who doesn't come back.
// `quiet` is measured at the beginning and at the end. When the two differ, or whoever asks was late, somebody else was at work on this
// computer, and the round is thrown away: UNSURE, exit code 2.
//
//   MIX_INSIDE=off: nothing is measured inside the server, only from outside. The same round with and without it says what the measuring costs.
//   MIX_BREAK=60: holds the loop of the API, to see this test turn red.
//   TABS=2: everybody with a file has the run open twice, so that two hundred listen.  MALLOC_…: is handed on to the server (how glibc holds its memory)
//   MIX_API_ARGS="--single-threaded-gc": switches of node for the API alone
//   DB_MB=200  SECONDS=25 (a step)  CORES=0,1  ASKERS=2,3  MIX_PROFILE=1 (Linux: names for what has none)  MIX_KEEP=<folder for the figures>
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), me = fileURLToPath(import.meta.url), ROOT = path.resolve(process.env.STRESS_ROOT || path.join(here, '../../..'));
const WINDOWS = process.platform === 'win32', [PORT, BROKER, WORLD] = [4230, 4231, 4232], ORIGIN = 'https://site.test', TOKEN = 'a token of the tests', GB = 2 ** 30;
const SECONDS = Number(process.env.SECONDS || 25), DB_MB = Number(process.env.DB_MB || 200), STEP_MS = 1000 / 128;
const LIMIT = { slower: 10, still: 20, memory: 8 * GB, away: 5000, picture: 60, apart: 3, late: 6 };
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); }), one = (n) => Math.round(n * 10) / 10, mb = (n) => Math.round(n / 2 ** 20);
const readLines = (file) => { try { return fs.readFileSync(file, 'utf8').split('\n').flatMap((l) => { try { return l ? [JSON.parse(l)] : []; } catch { return []; } }); } catch { return []; } };
const say = (text = '') => process.stdout.write(`${text}\n`);

// ── Like PM2: one process on the two cores that starts, ends and starts again what ecosystem.config.cjs names ────

const APPS = createRequire(import.meta.url)(path.join(ROOT, 'ecosystem.config.cjs')).apps;
function keeper() {
  const { home, env } = JSON.parse(process.env.MIX_KEEPER), running = new Map();
  const start = (app) => {
    const log = fs.openSync(path.join(home, `${app.name}.log`), 'a'), child = spawn(process.execPath, [...(app.name === 'sid-be' ? (process.env.MIX_API_ARGS ?? '').split(' ').filter(Boolean) : []), path.join(ROOT, app.script)], { cwd: home, env: { ...env, ...app.env }, stdio: ['ignore', log, log, 'ipc'], windowsHide: true });
    fs.closeSync(log); running.set(app.name, child);
    child.once('exit', (code, signal) => { child.over = true; if (!child.wanted) { process.send({ fell: `${app.name} ended by itself with ${signal || code}` }); } });
    return child.pid;
  };
  const end = (app) => new Promise((done) => {
    const child = running.get(app.name), from = Date.now(); if (!child || child.over) { done({ ms: 0 }); return; }
    let forced = false; child.wanted = true; const hard = setTimeout(() => { forced = true; child.kill('SIGKILL'); }, app.kill_timeout); child.once('exit', () => { clearTimeout(hard); done({ ms: Date.now() - from, forced }); });
    if (WINDOWS) child.send('shutdown', () => {}); else child.kill('SIGINT');
  });
  /** PM2 does two at a time. */
  const each = async (work) => { const list = [...APPS]; await Promise.all([0, 1].map(async () => { while (list.length) await work(list.shift()); })); };
  // The code of visitors: two at a time that compute for two seconds at full power, each a new process with the lowest rank, as sid-be-judge will
  // start them. Until that one is in ecosystem.config.cjs, these take its place.
  const BURN = 'let x = 0; for (const t = Date.now(); Date.now() - t < 2000;) x += Math.sqrt(x + 1);', burning = new Set(); let burn = false;
  const burner = () => {
    if (!burn) return;
    const args = ['-e', BURN, 'code-of-a-visitor'], c = WINDOWS ? spawn(process.execPath, args, { stdio: 'ignore', windowsHide: true }) : spawn('nice', ['-n', '19', process.execPath, ...args], { stdio: 'ignore' });
    burning.add(c); c.once('exit', () => { burning.delete(c); burner(); });
  };
  process.on('message', async (word) => {
    if (word === 'burn') { if (!burn) { burn = true; burner(); burner(); } process.send({ burns: true }); }
    if (word === 'calm') { burn = false; for (const c of burning) c.kill('SIGKILL'); process.send({ burns: false }); }
    if (word === 'start') { await each(start); process.send({ started: [...running].map(([name, c]) => [name, c.pid]) }); }
    if (word === 'restart') { const took = {}; await each(async (app) => { took[app.name] = await end(app); start(app); }); process.send({ restarted: took }); }
    if (word === 'end') { await each(end); process.send({ ended: true }); }
  });
  process.on('disconnect', () => { burn = false; for (const c of [...running.values(), ...burning]) c.kill('SIGKILL'); process.exit(0); });
  process.send({ ready: process.pid });
}

// ── What every process uses. Linux: /proc. Windows: asked of the system every few seconds, by a shell that runs on any core ────

const nameOf = (line, file = '') => (/server\.js/.test(line) ? 'api' : /rooms\.js/.test(line) ? 'rooms' : /mlRun\.js/.test(line) ? 'training' : /databaseCopy\.js/.test(line) ? 'copy' : /consumers/.test(line) ? 'messages' : /code-of-a-visitor/.test(line) ? 'code' : /videoEditor\.js/.test(line) ? 'editor' : /ffmpeg|ffprobe/i.test(line || file) ? 'ffmpeg' : null);
function watcher(cores) {
  const w = { root: 0, now: [], load: [], ended: false };
  /** list: [{ pid, parent, line, cpu (ms so far), rss }] */
  const take = (list, load) => {
    const ours = new Set([w.root]); for (let more = true; more;) { more = false; for (const p of list) if (!ours.has(p.pid) && ours.has(p.parent)) { ours.add(p.pid); more = true; } }
    w.now.push({ at: Date.now(), list: list.filter((p) => ours.has(p.pid) && p.pid !== w.root).map((p) => ({ ...p, who: nameOf(p.line, p.file) })).filter((p) => p.who) }); if (load !== null) w.load.push({ at: Date.now(), load });
    if (w.now.length > 5000) w.now.splice(0, 1000);
  };
  if (WINDOWS) {
    const script = `$ErrorActionPreference='SilentlyContinue'; while ($true) { $p = Get-CimInstance Win32_Process -Filter "Name='node.exe' OR Name LIKE 'ff%'" -Property ProcessId,ParentProcessId,CommandLine,Name,WorkingSetSize,KernelModeTime,UserModeTime | ForEach-Object { @{ pid=$_.ProcessId; parent=$_.ParentProcessId; line=[string]$_.CommandLine; file=$_.Name; rss=$_.WorkingSetSize; cpu=($_.KernelModeTime+$_.UserModeTime)/10000 } }; $c = Get-CimInstance Win32_PerfFormattedData_PerfOS_Processor -Property Name,PercentProcessorTime | ForEach-Object { @{ n=$_.Name; p=$_.PercentProcessorTime } }; Write-Output (@{ p=@($p); c=@($c) } | ConvertTo-Json -Compress -Depth 4); Start-Sleep -Milliseconds 1500 }`;
    const shell = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }); let text = '';
    shell.stdout.on('data', (d) => { text += d; for (let i; (i = text.indexOf('\n')) >= 0; text = text.slice(i + 1)) try { const { p, c } = JSON.parse(text.slice(0, i)); w.cores = Object.fromEntries(c.map((x) => [x.n, x.p])); (w.seen ??= []).push(w.cores); take(p, w.list ? w.list.reduce((n, k) => n + w.cores[k], 0) : null); } catch { /* half a line */ } });
    w.end = () => shell.kill();
  } else {
    let before = null; w.list = cores;
    const timer = setInterval(() => {
      const list = [];
      for (const name of fs.readdirSync('/proc')) if (/^\d+$/.test(name)) try { const text = fs.readFileSync(`/proc/${name}/stat`, 'latin1'), f = text.slice(text.lastIndexOf(')') + 2).split(' '); list.push({ pid: Number(name), parent: Number(f[1]), cpu: (Number(f[11]) + Number(f[12])) * 10, rss: Number(f[21]) * 4096, nice: Number(f[16]), line: (w.lines ??= new Map()).get(name) ?? (() => { const l = fs.readFileSync(`/proc/${name}/cmdline`, 'latin1').replaceAll('\0', ' '); if (l && !/^(nice|setpriv|ionice|prlimit|\/usr\/bin\/nice|taskset)/.test(l)) w.lines.set(name, l); return l; })() }); } catch { /* gone */ }
      const now = fs.readFileSync('/proc/stat', 'latin1').split('\n').filter((l) => cores.some((c) => l.startsWith(`cpu${c} `))).map((l) => l.split(/\s+/).slice(1).map(Number)).reduce(([a, b], f) => [a + f[3] + f[4], b + f.slice(0, 8).reduce((x, y) => x + y, 0)], [0, 0]);
      const load = before ? (1 - (now[0] - before[0]) / Math.max(1, now[1] - before[1])) * 100 * cores.length : null; before = now; take(list, load);
    }, 250); w.end = () => clearInterval(timer);
  }
  /** Between two moments: { who: { core (% of one), mb (most, all of that kind together) } }, the most of all together, and what others did on the cores of the server. */
  w.figures = (from, to) => {
    const looks = w.now.filter((l) => l.at >= from && l.at <= to), by = {}, cpu = new Map(); let most = 0;
    for (const [i, { list }] of looks.entries()) {
      const sum = {}; let all = 0; for (const p of list) { sum[p.who] = (sum[p.who] ?? 0) + p.rss; all += p.rss; const c = cpu.get(p.pid) ?? { who: p.who, first: i ? 0 : p.cpu }; c.last = p.cpu; cpu.set(p.pid, c); }
      most = Math.max(most, all); for (const k in sum) { by[k] ??= { core: 0, mb: 0 }; by[k].mb = Math.max(by[k].mb, mb(sum[k])); }
    }
    const seconds = looks.length > 1 ? (looks.at(-1).at - looks[0].at) / 1000 : 1, loads = w.load.filter((l) => l.at >= from && l.at <= to).map((l) => l.load);
    for (const { who, first, last } of cpu.values()) by[who].core += (last - first) / 10 / seconds;
    let ours = 0; for (const k in by) { by[k].core = Math.round(by[k].core); ours += by[k].core; }
    return { by, most, all: Math.round(loads.reduce((a, b) => a + b, 0) / (loads.length || 1)), ours };
  };
  return w;
}

// ── Cores ───────────────────────────────────────────────────────

/** Windows: this process and all that it starts from now on, or another one. */
const pin = (pid, cores) => { const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `(Get-Process -Id ${pid}).ProcessorAffinity = ${cores.reduce((m, c) => m + 2 ** c, 0)}; (Get-Process -Id ${pid}).ProcessorAffinity`], { encoding: 'utf8', windowsHide: true }); if (!/^\d+/.test(r.stdout.trim())) throw new Error(`the cores could not be chosen: ${r.stderr}`); };
/** Two cores for the server and two for everybody else. On this PC those that have the least to do, and never two halves of the same one. */
async function choose(w) {
  const given = (name) => process.env[name]?.split(',').map(Number);
  if (!WINDOWS) return [given('CORES') ?? [0, 1], given('ASKERS') ?? [2, 3]];
  if (given('CORES') && given('ASKERS')) return [given('CORES'), given('ASKERS')];
  for (const end = Date.now() + 30_000; (w.seen?.length ?? 0) < 4 && Date.now() < end;) await sleep(200);
  const load = (k) => w.seen.reduce((n, s) => n + (s[k] ?? 0), 0) / w.seen.length, pairs = Array.from({ length: Math.min(8, Math.floor(os.cpus().length / 2)) }, (_, k) => [2 * k, load(2 * k) + load(2 * k + 1)]).sort((a, b) => a[1] - b[1]);
  say(`load of the cores: ${pairs.map(([k, l]) => `${k}: ${Math.round(l)} %`).join(', ')}`);
  return [pairs.slice(0, 2).map(([k]) => k), pairs.slice(2, 6).map(([k]) => k)];
}

// ── The steps ───────────────────────────────────────────────────

const ALL = ['trainers', 'files', 'works', 'chat', 'visitors'], LONG = SECONDS / 25;
const STEPS = [
  { id: 'quiet', title: 'quiet', who: [] },
  { id: 'matches', title: '24 players in six matches', who: [], seconds: 20 * LONG },
  { id: 'trainings', title: 'trainings in all slots, the card too', who: ['trainers'] },
  { id: 'files', title: 'a hundred files of 150 MB', who: ['files'], settle: 9, seconds: 30 * LONG },
  { id: 'fast', title: 'the same, as fast as it goes (to compare)', who: ['files'], settle: 5, seconds: 20 * LONG, fast: true },
  { id: 'works', title: 'an export and jobs of the tools', who: ['works'], settle: 8 },
  { id: 'chat', title: 'four chats with the agents', who: ['chat'], seconds: 20 * LONG },
  { id: 'visitors', title: 'fifty people look around', who: ['visitors'] },
  { id: 'code', title: 'code of visitors, two at full power', who: [], burn: true, seconds: 20 * LONG },
  { id: 'copy', title: 'the copy of the database', who: [], copy: true, seconds: 15 * LONG },
  { id: 'all', title: 'everything at once, with a copy', who: ALL, copy: true, burn: true, settle: 10, seconds: 60 * LONG },
  { id: 'allfast', title: 'the same, files as fast as it goes (to compare)', who: ALL, burn: true, settle: 5, seconds: 30 * LONG, fast: true },
  { id: 'deploy', title: 'a deploy in the middle of it, new connections', who: ALL, burn: true, restart: true, settle: 4, seconds: 45 },
  { id: 'kept', title: 'a deploy in the middle of it, kept connections', who: ALL, burn: true, restart: true, kept: true, settle: 6, seconds: 45 },
  { id: 'again', title: 'quiet, once more', who: [], alone: true, settle: 6 },
];

const freeAt = (port, host) => new Promise((done) => { const s = net.createServer().once('error', (err) => done(['EAFNOSUPPORT', 'EADDRNOTAVAIL'].includes(err.code))).listen({ port, host, exclusive: true }, () => s.close(() => done(true))); });
const healthy = () => new Promise((done) => { const req = http.get({ host: '127.0.0.1', port: PORT, path: '/api/health', agent: false, timeout: 2000 }, (res) => { res.resume(); done(res.statusCode === 200); }); req.on('timeout', () => req.destroy()); req.on('error', () => done(false)); });

/** Was it work, or waiting? */
const why = (s) => (s.wait === undefined ? ` (${s.ran} on a core, all threads)` : ` (${s.ran} at work, ${s.wait} without a core, ${one(Math.max(0, s.ms - s.ran - s.wait))} asleep in a call)`);
/** Rounds of the loop that took long, each with the calls in it that say why. → [{ ms, wait, calls: ['…'] }], the longest first */
function standstills(home, from, to, profile) {
  const lines = readLines(path.join(home, 'still-api.jsonl')), holders = readLines(path.join(home, 'held.jsonl')).filter((h) => h.who !== 'api' && h.from + h.ms >= from && h.from <= to), calls = lines.filter((l) => l.what), rounds = lines.filter((l) => !l.what && l.from + l.ms >= from && l.from <= to);
  return rounds.map((r) => {
    const end = r.from + r.ms + 15, inside = calls.filter((c) => c.from >= r.from - 15 && c.from + c.ms <= end + 15), small = inside.filter((c) => c.what !== 'all of it').sort((a, b) => b.ms - a.ms), named = small.reduce((n, c) => n + c.ms, 0);
    const label = (c) => `${c.in && c.in !== c.what ? `${c.in} > ` : ''}${c.what} ${c.ms}`, whole = inside.filter((c) => c.what === 'all of it').sort((a, b) => b.ms - a.ms);
    // A call to a database that slept: who had the lock meanwhile?
    const slept = small.filter((c) => /\.db: (BEGIN I|INSERT|UPDATE|DELETE|REPLACE|COMMIT|WITH)/i.test(c.what)), lock = holders.filter((h) => slept.some((c) => c.what.startsWith(h.db) && h.from < c.from + c.ms && h.from + h.ms > c.from)).sort((a, b) => b.ms - a.ms).slice(0, 2).map((h) => `[${h.db} was held by ${h.who} for ${h.ms}${h.commit ? `, its COMMIT ${h.commit}` : ''}: ${h.what.slice(0, 60)}]`);
    return { ms: r.ms, ran: r.ran, wait: r.wait, at: r.from, calls: [...lock, ...small.slice(0, 3).map(label), ...(named < r.ms * 0.6 ? whole.slice(0, 2).map((c) => `${c.in} ${c.ms}`) : []), ...(named < r.ms * 0.6 && profile ? sampled(profile, r.from, r.from + r.ms) : [])] };
  }).sort((a, b) => b.ms - a.ms);
}
/** Who kept the write lock of a database longest: { 'sid.db chat': { n, longest, what } }, those over 2 ms */
function held(home, from, to) {
  const by = {}; for (const h of readLines(path.join(home, 'held.jsonl'))) { if (h.alone || h.from < from || h.from > to) continue; const b = by[`${h.db} ${h.who}`] ??= { n: 0, longest: 0 }; b.n += 1; if (h.ms > b.longest) Object.assign(b, { longest: h.ms, commit: h.commit, what: h.what }); }
  return Object.fromEntries(Object.entries(by).sort((a, b) => b[1].longest - a[1].longest));
}
/** The clock of the matches is put back when the loop comes more than 32 steps late. So whatever it is further behind the real time at the end than at the beginning was left out. */
function lostSteps(ticks) {
  const by = new Map(); for (const t of ticks) by.set(t.pid, [...(by.get(t.pid) ?? []), t.behind]);
  return [...by.values()].reduce((n, list) => { const d = Math.round(list.at(-1) - list[0]); return n + (d > 3 ? d : 0); }, 0);
}
/** What the processor did between two moments, from the profile: the function of ours and the one it waited in. */
function sampled(profile, from, to) {
  const all = new Map(); let t = profile.from * 1000;
  for (let i = 0; i < profile.samples.length; i++) { t += profile.timeDeltas[i]; if (t / 1000 < from) continue; if (t / 1000 > to) break; const name = profile.names.get(profile.samples[i]); if (name) all.set(name, (all.get(name) ?? 0) + profile.timeDeltas[i] / 1000); }
  return [...all].sort((a, b) => b[1] - a[1]).slice(0, 2).filter(([, ms]) => ms > 3).map(([name, ms]) => `(seen) ${name} ${one(ms)}`);
}
function readProfile(file) {
  const p = JSON.parse(fs.readFileSync(file)), byId = new Map(p.nodes.map((n) => [n.id, n])), up = new Map(p.nodes.flatMap((n) => (n.children ?? []).map((c) => [c, n]))), names = new Map();
  const nameFor = (n) => `${n.callFrame.functionName || '(nameless)'}${n.callFrame.url ? ` ${path.basename(n.callFrame.url)}:${n.callFrame.lineNumber + 1}` : ''}`, ours = (n) => { for (let m = n; m; m = up.get(m.id)) if (/\/(services|controllers|crons|helpers|middlewares|routes|consumers)\//.test(m.callFrame.url)) return m; return null; };
  for (const n of byId.values()) if (!/^\((idle|program|root)\)$/.test(n.callFrame.functionName)) { const o = ours(n); names.set(n.id, o && o !== n ? `${nameFor(o)} > ${nameFor(n)}` : nameFor(n)); }
  return { ...p, names };
}

async function main() {
  const begun = Date.now(), only = process.argv.slice(2).filter((a) => a !== 'mix'), steps = STEPS.filter((s) => (!only.length || only.includes(s.id) || ['quiet', 'again'].includes(s.id)) && !(WINDOWS && s.restart)), problems = [], table = [], cores = os.availableParallelism();
  // Restarts are only tried on a machine where nobody works: Windows gives the number of an ended process to the next program within seconds.
  if (WINDOWS) say('the steps with a restart are left out on Windows');
  const ffmpeg = spawnSync(process.env.FFMPEG_PATH || 'ffmpeg', ['-version'], { encoding: 'utf8', windowsHide: true }); if (ffmpeg.status !== 0) throw new Error('there is no ffmpeg here. Ubuntu: sudo apt-get install -y ffmpeg. Else FFMPEG_PATH and FFPROBE_PATH');
  if (!WINDOWS && (cores < 4 || spawnSync('taskset', ['-V']).status !== 0)) throw new Error('this needs four cores and taskset');
  for (const port of [PORT, BROKER, WORLD]) for (const host of ['127.0.0.1', '::1', '::']) if (!await freeAt(port, host)) throw new Error(`port ${port} is taken`);
  const home = fs.mkdtempSync(path.join(process.env.STRESS_TEMP || os.tmpdir(), 'mix-')), w = watcher(WINDOWS ? null : (process.env.CORES ?? '0,1').split(',').map(Number)), children = []; let fell = null;
  const [server, askers] = await choose(w); w.list = server; w.seen = [];
  say(`${process.platform} ${process.arch}, Node ${process.version}, ${cores} cores, ${os.cpus()[0]?.model.trim()}, ${ffmpeg.stdout.split('\n')[0].slice(0, 40)}`);
  say(`the server on the cores ${server.join(' and ')}, everybody else on ${askers.join(', ')}; a database of ${DB_MB} MB; about ${Math.ceil((steps.reduce((n, s) => n + (s.seconds ?? SECONDS) + (s.settle ?? 4) + 3, 0) + 40) / 60)} minutes\n`);

  // As large as it is after months. What is in it doesn't matter to whoever copies it.
  fs.mkdirSync(path.join(home, 'data'));
  { const Database = createRequire(path.join(ROOT, 'package.json'))('better-sqlite3'), db = new Database(path.join(home, 'data', 'sid.db')); db.pragma('journal_mode = WAL'); db.exec('CREATE TABLE filled_by_mix (id INTEGER PRIMARY KEY, body BLOB)'); const add = db.prepare('INSERT INTO filled_by_mix (body) VALUES (?)'); for (let i = 0; i < DB_MB; i += 8) db.transaction(() => { for (let k = 0; k < 2048; k++) add.run(randomBytes(4000)); })(); db.pragma('wal_checkpoint(TRUNCATE)'); db.close(); }

  const pass = [...Object.keys(process.env).filter((k) => k.startsWith('MALLOC_')), 'MIX_INSIDE', 'MIX_BREAK', 'PATH', 'HOME', 'TEMP', 'TMPDIR', 'SystemRoot', 'USERPROFILE', 'FFMPEG_PATH', 'FFPROBE_PATH', 'MIX_PROFILE'], secret = randomBytes(16).toString('hex'), MANY = '100000', HOURS = String(6 * 3_600_000);
  const env = {
    ...Object.fromEntries(pass.filter((k) => process.env[k] !== undefined).map((k) => [k, process.env[k]])), NODE_ENV: 'production', PORT: String(PORT), FRONTEND_URL: ORIGIN, DOTENV_CONFIG_PATH: path.join(home, 'none.env'),
    VAULT_PASSWORD: secret, VAULT_JWT_SECRET: secret, GPU_WORKER_TOKEN: TOKEN, CRONS: 'off', COPIES: 'on', COPIES_SOON_SECONDS: '1000000', ROOMS_PORT: '0', RABBITMQ_URL: `amqp://127.0.0.1:${BROKER}`, KEEP_ALIVE_BASE: `http://127.0.0.1:${PORT}`,
    GROQ_API_KEY: 'x', CF_ACCOUNT_ID: 'x', CF_API_TOKEN: 'x', CLOUDINARY_CLOUD_NAME: 'test', CLOUDINARY_API_KEY: 'x', CLOUDINARY_API_SECRET: 'x',
    // All hundred are let in, whatever the limits of this version are: what they cost the others is the question here. crowd.mjs asks who is let in.
    ML_ALL_RUNS_PER_MINUTE: MANY, ML_ALL_RUNS_PER_DAY: MANY, ML_ALL_SERVER_MINUTES_PER_DAY: MANY, ML_ALL_GPU_MINUTES_PER_DAY: MANY, ML_ALL_PIECES_GB_PER_DAY: MANY, ML_ALL_STREAMS: MANY, ML_ALL_TABS: MANY, ML_SERVER_QUEUE: '150', ML_GPU_QUEUE: '150', ML_SERVER_DOOR_MS: HOURS, ML_GPU_DOOR_MS: HOURS, ML_SERVER_WAIT_MS: HOURS, ML_GPU_WAIT_MS: HOURS,
    MIX_HOME: home, MIX_ROOT: ROOT, MIX_WORLD: String(WORLD), NODE_OPTIONS: `--import ${pathToFileURL(path.join(here, 'mix.inside.mjs')).href}`,
  };
  const talker = (child, name) => {
    child.on('message', (m) => { if (m.fell) fell ??= m.fell; if (m.broken) fell ??= m.broken; }); child.once('exit', (code, signal) => { if (!child.wanted) fell = `${name} is gone: it ended with ${signal ?? code} at ${new Date().toTimeString().slice(0, 8)}, and nobody here had told it to`; });
    const heard = (what, ms = 90_000) => new Promise((done, fail) => { const off = () => { clearTimeout(timer); child.off('message', on); child.off('exit', gone); }, on = (m) => { if (what in m) { off(); done(m[what]); } else if (m.broken) { off(); fail(new Error(m.broken)); } }, gone = (code, signal) => { off(); fail(new Error(`${name} is gone, ${signal ?? code}`)); }, timer = setTimeout(() => { off(); fail(new Error(`${name} said nothing about "${what}" for ${ms / 1000} s`)); }, ms); child.on('message', on); child.once('exit', gone); });
    return { heard, tell: (word, what, ms) => { const answer = heard(what, ms); child.send(word); return answer; } };
  };
  const tied = (list, args, more) => { const [file, rest] = WINDOWS ? [process.execPath, args] : ['taskset', ['-c', list.join(','), process.execPath, ...args]], child = spawn(file, rest, { stdio: ['ignore', 'inherit', 'inherit', 'ipc'], windowsHide: true, env: { ...process.env, NODE_OPTIONS: '', ...more } }); children.push(child); return child; };
  const roles = {};
  const figures = async (names) => Object.fromEntries(await Promise.all(names.map(async (n) => [n, await roles[n].tell('figures', 'figures')])));

  try {
    const pm = tied(server, [me, 'keeper'], { MIX_KEEPER: JSON.stringify({ home, env }) }), keep = talker(pm, 'the keeper'); w.root = await keep.heard('ready'); if (WINDOWS) { pin(pm.pid, server); pin(process.pid, askers); } else spawnSync('taskset', ['-pc', askers.join(','), String(process.pid)]);
    const role = async (name) => { roles[name] = talker(tied(askers, [path.join(here, 'mix.parts.mjs'), name, String(PORT), ROOT, home], { MIX_ORIGIN: ORIGIN, MIX_TOKEN: TOKEN, MIX_WORLD: String(WORLD), MIX_BROKER: String(BROKER), STRESS_ROOT: ROOT }), name); const ready = await roles[name].heard('ready'); if (typeof ready === 'string') say(`${name}: ${ready}`); };
    await role('world');
    await keep.tell('start', 'started'); for (const end = Date.now() + 60_000; !await healthy();) { if (fell || Date.now() > end) throw new Error(fell ?? 'the server did not begin'); await sleep(100); }
    // On the live server new tables wait for a good copy of the database. So there is one before anybody comes.
    const copyNow = async () => { fs.rmSync(path.join(home, 'copy.json'), { force: true }); fs.writeFileSync(path.join(home, 'copy-now'), ''); }, copied = () => readLines(path.join(home, 'copy.json'))[0] ?? null;
    await copyNow(); for (const end = Date.now() + 60_000; !copied();) { if (fell || Date.now() > end) throw new Error(fell ?? 'the first copy was never done'); await sleep(200); } if (!copied().good) throw new Error('the first copy of the database failed');
    await Promise.all([...new Set(['asker', 'players', ...steps.flatMap((s) => s.who ?? [])])].map(role));      // only who has something to do in these steps say();

    const going = new Set(), said = new Map([['connections', 'connections new'], ['speed', 'speed real']]), judge = APPS.some((a) => a.name === 'sid-be-judge'); let quiet = null;
    if (judge) say('sid-be-judge is there now: the stand-in for the code of visitors is not used any more, and this test needs somebody who sends it code');
    const go = async (names) => { await Promise.all(names.filter((n) => !going.has(n)).map((n) => { going.add(n); return roles[n].tell('go', 'gone'); })); };
    const rest = async (names) => { await Promise.all(names.filter((n) => going.has(n)).map((n) => { going.delete(n); return roles[n].tell('rest', 'rested'); })); };
    await go(['world', 'asker']); await sleep(6000);                      // the first answers of a process are slow ones
    for (const step of steps) {
      if (fell) throw new Error(fell);
      const with_ = step.id === 'quiet' || step.alone ? [] : ['players', ...step.who], words = [`connections ${step.kept ? 'kept' : 'new'}`, `speed ${step.fast ? 'full' : 'real'}`], seconds = step.seconds ?? SECONDS, flag = path.join(home, 'profile'), shot = path.join(home, 'api.cpuprofile');
      await rest([...going].filter((n) => !['world', 'asker'].includes(n) && !with_.includes(n)));
      for (const word of words) if (said.get(word.split(' ')[0]) !== word) { said.set(word.split(' ')[0], word); await Promise.all(Object.values(roles).map((r) => r.tell(word, 'set'))); }
      await keep.tell(step.burn && !judge ? 'burn' : 'calm', 'burns');
      if (with_.includes('files')) await go(['files']);               // first of all, so that some of them have the turn whatever else is ordered
      await go(with_);
      fs.rmSync(shot, { force: true }); if (env.MIX_PROFILE && !WINDOWS && !step.restart) { fs.writeFileSync(flag, ''); await sleep(800); }
      await sleep((step.settle ?? 4) * 1000);
      const names = ['world', 'asker', ...with_]; await figures(names); const from = Date.now(); let down = null;
      if (step.copy) { await sleep(1000); await copyNow(); }
      if (step.restart) { await sleep(3000); fs.rmSync(path.join(home, 'ending.jsonl'), { force: true }); const t = Date.now(), atWork = {}; for (const p of w.now.at(-1)?.list ?? []) atWork[p.who] = (atWork[p.who] ?? 0) + 1;
        // away: from the first question that wasn't answered to the first that was again. The door may stay open for a while after the word.
        let last = 0, first = 0, gone = 0; const look = (async () => { while (!first || Date.now() - t < 1500) { if (!await healthy()) { last = Date.now(); gone ||= last; first = 0; } else if (last && !first) first = Date.now(); if (Date.now() - t > 42_000) break; await sleep(50); } })(); const took = await keep.tell('restart', 'restarted'); await look; down = { since: gone || t, back: first ? first - t : 0, ms: first ? first - gone : 0, never: !!gone && !first, took, atWork, ending: readLines(path.join(home, 'ending.jsonl')) }; }
      while (Date.now() < from + seconds * 1000 && !fell) await sleep(200);
      const to = Date.now(), f = await figures(names), use = w.figures(from, to); if (fell) throw new Error(fell);
      await sleep(1200); let profile = null;
      if (env.MIX_PROFILE && !WINDOWS && !step.restart) { fs.rmSync(flag, { force: true }); for (let i = 0; i < 100 && !(fs.existsSync(shot) && fs.statSync(shot).size); i++) await sleep(100); await sleep(500); try { profile = readProfile(shot); } catch { /* then without */ } }
      const still = standstills(home, from, to, profile), ticks = readLines(path.join(home, 'use-rooms.jsonl')).filter((l) => l.at > from && l.at <= to + 1000 && l.steps).map((l) => ({ ...l.steps, pid: l.pid })), copy = step.copy ? copied() : null;
      const tidied = readLines(path.join(home, 'still-api.jsonl')).filter((l) => l.from >= from && l.from < to && l.what === 'tidying up memory (large)').map((l) => l.ms).sort((a, b) => a - b), locks = held(home, from, to);
      const steps_ = { late99: one(Math.max(0, ...ticks.map((s) => s.late99 ?? 0))), longest: one(Math.max(0, ...ticks.map((s) => s.longest ?? 0))), lost: lostSteps(ticks), slow: ticks.filter((s) => s.rate < 64).length };
      const memory = readLines(path.join(home, 'use-api.jsonl')).filter((l) => l.at > from && l.at <= to).reduce((a, b) => (b.rss > (a?.rss ?? 0) ? b : a), null);
      const row = { memory, id: step.id, title: step.title, from, to, ask: f.asker, play: f.players ?? null, steps: ticks.length ? steps_ : null, still, tidied: { n: tidied.length, p50: tidied[tidied.length >> 1] ?? 0, longest: tidied.at(-1) ?? 0 }, locks, use, copied: copy, down, compare: !!step.fast, jobs: Object.fromEntries([...step.who, 'world'].map((n) => [n, f[n]])) }; table.push(row); quiet ??= row;
      tell(row, quiet, problems);
    }
    const outside = (() => { try { return [...new Set(fs.readFileSync(path.join(home, 'outside.txt'), 'utf8').split('\n').filter(Boolean))]; } catch { return []; } })(); if (outside.length) say(`somebody wanted to go outside and could not: ${outside.join(', ')}`);
    const last = table.at(-1), unsure = [];
    if (last.id === 'again' && Math.abs(last.ask.p99 - quiet.ask.p99) > LIMIT.apart) unsure.push(`quiet was ${quiet.ask.p99} ms at the beginning and ${last.ask.p99} ms at the end (99 of 100)`);
    for (const r of table) if (r.jobs.files && !r.jobs.files.pieces.taken) unsure.push(`${r.id}: nobody had a turn to send a file, so that neighbour was missing`);
    for (const r of table) { if (r.ask.own > LIMIT.late) unsure.push(`${r.id}: whoever asks was late itself, ${r.ask.own} ms`); if (r.play?.late.tooLate && r.play.own > (WINDOWS ? 45 : 30)) unsure.push(`${r.id}: pictures came too late, but whoever plays stood still itself for ${r.play.own} ms`); if (!WINDOWS && r.use.all - r.use.ours > 25) unsure.push(`${r.id}: others used ${Math.round(r.use.all - r.use.ours)} % of a core on the cores of the server`); }
    summary(table, quiet); { const m = table.filter((r) => r.memory).sort((a, b) => b.memory.rss - a.memory.rss)[0]; if (m) say(`\nthe API had most memory in "${m.title}": ${parts(m.memory)}`); }
    say(`\nall in ${Math.round((Date.now() - begun) / 1000)} s`);
    if (process.env.MIX_KEEP) { fs.mkdirSync(process.env.MIX_KEEP, { recursive: true }); fs.writeFileSync(path.join(process.env.MIX_KEEP, `mix-${begun}.json`), JSON.stringify({ table, problems, unsure }, null, 1)); }
    for (const p of problems) say(`RED    ${p}`); for (const u of unsure) say(`UNSURE ${u}`);
    say(unsure.length ? `UNSURE: this round doesn't count, once more when this computer has less to do (${problems.length} things were red)` : problems.length ? `RED: ${problems.length} things` : 'GREEN: nobody waited for anybody');
    return unsure.length ? 2 : problems.length ? 1 : 0;
  } catch (err) {
    for (const app of APPS) try { const text = fs.readFileSync(path.join(home, `${app.name}.log`), 'utf8'); say(`── ${app.name}\n${text.slice(-1500)}`); } catch { /* it never began */ }
    throw err;
  } finally {
    w.end(); if (process.env.MIX_KEEP) for (const name of [...APPS.map((app) => `${app.name}.log`), 'held.jsonl', 'still-api.jsonl']) try { fs.copyFileSync(path.join(home, name), path.join(process.env.MIX_KEEP, name)); } catch { /* it never began */ }
    const pm = children[0]; for (const c of children) c.wanted = true;
    if (pm?.connected) { await Promise.race([new Promise((r) => { pm.on('message', (m) => m.ended && r()); pm.send('end'); }), sleep(14_000)]); }
    for (const c of children) c.kill(); await sleep(800);
    for (let i = 0; i < 20; i++) try { fs.rmSync(home, { recursive: true, force: true }); break; } catch { await sleep(300); }
  }
}

// ── What is said ────────────────────────────────────────────────

function tell(r, quiet, problems) {
  const red = (what) => { problems.push(`${r.id}: ${what}`); }, a = r.ask, slower = one(a.p99 - quiet.ask.p99), { at: failedAt = [], ...bad } = a.bad, still = r.still.filter((s) => s.ms > LIMIT.still);
  say(`── ${r.title}, ${Math.round((r.to - r.from) / 1000)} s`);
  say(`   ordinary answers   50th ${a.p50}   95th ${a.p95}   99th ${a.p99}   longest ${a.longest} ms   (${a.n})${r === quiet ? '' : `, 99 of 100 ${slower >= 0 ? '+' : ''}${slower} ms against quiet`}`);
  if (r !== quiet && slower > LIMIT.slower && !r.down && !r.compare) red(`99 of 100 ordinary answers took up to ${a.p99} ms, ${slower} ms more than quiet`);
  if (Object.keys(bad).length) { say(`   NOT ANSWERED WELL  ${JSON.stringify(bad)}${r.down ? `, within ${one((Math.max(...failedAt) - Math.min(...failedAt)) / 1000)} s` : ''}`); const other = r.down ? failedAt.filter((t) => t < r.down.since - 300 || t > r.down.since + r.down.ms + 300) : failedAt; if (other.length) red(`${other.length} ordinary questions without a good answer${r.down ? ' before or after the API was away' : ''} (${Object.keys(bad).slice(0, 3).join(', ')})`); }
  if (r.down) {
    say(`   nobody answered    for ${one(r.down.ms / 1000)} s, the first good answer came ${one(r.down.back / 1000)} s after the word to restart; ${failedAt.length} ordinary questions failed`);
    say(`   at the signal      processes ${JSON.stringify(r.down.atWork)}; until each had ended: ${Object.entries(r.down.took).map(([k, x]) => `${k} ${one(x.ms / 1000)} s${x.forced ? ' (by force)' : ''}`).join(', ')}`);
    if (r.down.never) red('the API never answered again'); else if (r.down.ms > LIMIT.away) red(`nobody was answered for ${one(r.down.ms / 1000)} s`);
    for (const [k, x] of Object.entries(r.down.took)) if (x.forced) red(`${k} had to be ended by force after ${one(x.ms / 1000)} s`);
  }
  for (const e of r.down?.ending ?? []) say(`      ${one(e.after / 1000)} s after the signal: ${e.lines} lines open, requests ${JSON.stringify(e.open)}`);
  if (a.longest > 15) say(`   slowest by route   ${Object.entries(a.by).sort((x, y) => y[1].p99 - x[1].p99).slice(0, 4).map(([k, x]) => `${k} ${x.p50}/${x.p99}/${x.longest}`).join(', ')}`);
  if (process.env.MIX_INSIDE !== 'off') say(`   the loop of the API stood still ${still.length} times for more than ${LIMIT.still} ms${r.still.length ? `, at most ${r.still[0].ms} ms, and ${r.still.length - still.length} times for 12 to 20` : ''}`);
  for (const s of r.still.slice(0, still.length ? 5 : 2)) say(`      ${String(s.ms).padStart(6)} ms${why(s)}   ${s.calls.join(' | ') || 'no single long call'}`);
  if (still.length && still[0].wait !== undefined) say(`      all ${still.length} together: ${['ran', 'wait'].map((k) => Math.round(still.reduce((n, s) => n + s[k], 0))).join(' ms at work, ')} ms without a core, of ${Math.round(still.reduce((n, s) => n + s.ms, 0))} ms; ${still.filter((s) => s.ms - s.wait > LIMIT.still).length} are over ${LIMIT.still} ms without the waiting for a core`);
  if (still.length && !r.down) red(`the loop stood still ${still.length} times, at most ${still[0].ms} ms: ${still[0].calls[0] ?? 'no single long call'}`);
  if (r.tidied?.n) say(`   tidying up memory  ${r.tidied.n} large ones over 3 ms, half of them within ${r.tidied.p50}, longest ${r.tidied.longest} ms`);
  { const l = Object.entries(r.locks ?? {}).filter(([, b]) => b.longest > 5).slice(0, 4); if (l.length) say(`   write locks        kept over 2 ms: ${l.map(([k, b]) => `${k} ${b.n}x, longest ${b.longest} (COMMIT ${b.commit}; ${b.what.slice(0, 50)})`).join(' | ')}`); }
  if (r.play) {
    const p = r.play, s = r.steps; say(`   matches            ${p.n} pictures, late: 99th ${p.late.p99}   longest ${p.late.longest} ms, ${p.late.tooLate} later than a page can smooth over (${LIMIT.picture} ms); ${p.gone} of ${p.people} people gone${p.again ? `, ${p.again} came back after ${p.away?.p50 ?? '?'} ms, the last after ${p.away?.longest ?? '?'}` : ''}${p.wrong ? ` ${JSON.stringify(p.wrong)}` : ''}`);
    if (p.late.when?.length) { const zero = r.down?.since ?? r.from, by = new Map(); for (const w of p.late.when) { const k = Math.floor((w.at - zero) / 250) / 4; by.set(k, [...(by.get(k) ?? []), w.ms]); } say(`      when they came, in s after ${r.down ? 'the API was gone' : 'the step began'}: ${[...by].slice(0, 12).map(([k, l]) => `${k}: ${l.length} (${Math.max(...l)} ms)`).join(', ')}`); }
    if (s) say(`   steps of matches   late: 99th ${s.late99} ms   longest ${s.longest} ms; ${s.lost} lost; fewer pictures for ${s.slow} s`);
    if (p.gone) red(`${p.gone} of ${p.people} players lost their match`); if (p.wrong) red(`players: ${JSON.stringify(p.wrong).slice(0, 200)}`);
    if (!r.down) { if (p.late.tooLate) red(`${p.late.tooLate} pictures of matches came more than ${LIMIT.picture} ms late, the worst ${p.late.longest} ms`); if (s?.lost) red(`${s.lost} steps of matches were left out`); if (s?.slow) red(`matches had fewer pictures for ${s.slow} s`); }
  }
  say(`   used               ${Object.entries(r.use.by).sort((x, y) => y[1].core - x[1].core).map(([who, x]) => `${who} ${x.core} % ${x.mb} MB`).join(', ')}; together at most ${mb(r.use.most)} MB; others on these cores ${Math.max(0, Math.round(r.use.all - r.use.ours))} %`);
  if (r.use.most > LIMIT.memory) red(`${mb(r.use.most)} MB of memory together`);
  if (r.memory) say(`   memory of the API  at most ${parts(r.memory)}, ${Math.round((r.memory.at - r.from) / 1000)} s after the beginning`);
  if (r.copied) { say(`   the copy           ${r.copied.good ? 'good' : 'FAILED'}, ${one(r.copied.ms / 1000)} s`); if (!r.copied.good) red('the copy of the database failed'); } else if (r.copied === null && /copy/.test(r.title)) { say('   the copy           not done yet'); }
  for (const [who, f] of Object.entries(r.jobs)) { say(`   ${who.padEnd(18)} ${JSON.stringify(f)}`); const ends = Object.entries(f.ends ?? {}).filter(([k]) => /fail|^5\d\d/.test(k)); if (ends.length && !r.down) red(`${who}: ${ends.map(([k, n]) => `${n} x ${k}`).join(', ')}`); if (f.wrong && !r.down) red(`${who}: ${JSON.stringify(f.wrong).slice(0, 200)}`); }
  say(`   who asks was late  99th ${a.own} ms (its own share of these figures)\n`);
}
const parts = (m) => `${mb(m.rss)} MB = heap ${mb(m.heap)}, outside the heap ${mb(m.outside)}${m.windows === undefined ? '' : ` (pieces in the windows ${mb(m.windows)})`}, ${m.many} threads ${mb(m.threads)}, the rest ${mb(m.rss - m.heap - m.outside - m.threads)}${m.files === undefined ? '' : ` (${mb(m.files)} of the whole are files that are mapped, such as Node itself)`}; ${m.listening} listening, ${m.sending} pieces on their way`;
function summary(table, quiet) {
  const rows = [['', '50th', '95th', '99th', 'longest', 'against quiet', 'stood still', 'pictures late 99th', 'longest', 'late steps', 'memory'], ...table.map((r) => [r.title, r.ask.p50, r.ask.p95, r.ask.p99, r.ask.longest, r === quiet ? '' : `${r.ask.p99 >= quiet.ask.p99 ? '+' : ''}${one(r.ask.p99 - quiet.ask.p99)}`, r.still[0] ? `${r.still.filter((s) => s.ms > LIMIT.still).length}x, ${r.still[0].ms}` : process.env.MIX_INSIDE === 'off' ? '' : '0', r.play?.late.p99 ?? '', r.play?.late.longest ?? '', r.play && r.steps ? `${r.steps.late99}/${r.steps.longest}` : '', `${mb(r.use.most)} MB`].map(String))];
  const wide = rows[0].map((_, i) => Math.max(...rows.map((r) => r[i].length))); for (const r of rows) say(r.map((c, i) => (i ? c.padStart(wide[i]) : c.padEnd(wide[i]))).join('   '));
}

if (process.argv[2] === 'keeper') keeper();
else main().then((code) => process.exit(code), (err) => { console.error(`BROKEN: ${err.stack}`); process.exit(3); });
