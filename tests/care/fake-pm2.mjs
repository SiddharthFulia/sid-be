// Stands in for PM2: node fake-pm2.mjs <root of the made-up server> <the arguments of pm2>
// Its programs stand in <root>/pm2.json. As the real one it writes words before the list, and the
// list is full of things that must never leave the server.
//
// How a program behaves after a start says the file behaviour.txt of the version that lies in the app:
//   dead      it is online, but doesn't answer          crash     it never gets online
//   dies      it answers and is gone a second later     old       the process before keeps the port
//   no-db     health is fine, the rest is not           consumer  only sid-be-consumer never gets online
//   falls     it is online and gone again, over and over, with a wait between that grows
//   unloaded  sid-be-consumer could not be loaded: PM2 calls it online, and it never says who it is
//
// With a file <root>/takes-part, or where the version has services/care/restart.js, the three programs tell
// who they are, as that one does, and after a SIGUSR2 that so many things are still at work as <root>/left says ('silent': nothing).
// Once it is there again a program takes its list affected-<name>.json away, unless <root>/listens names it.
//
// A program with the status 'waiting restart' comes by itself after so many looks as its `wait` says.
// Until then PM2 answers a restart with a fault, and leaves out the programs behind it.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const [root, command, name] = process.argv.slice(2);
const home = path.join(root, 'home/ubuntu'), app = path.join(home, 'sid-be');
const file = path.join(root, 'pm2.json');
const list = JSON.parse(fs.readFileSync(file, 'utf8'));
const save = () => { fs.writeFileSync(`${file}.new`, JSON.stringify(list)); fs.renameSync(`${file}.new`, file); };
const read = (p) => { try { return fs.readFileSync(p, 'utf8').trim(); } catch { return ''; } };

function takesPart(p, more = {}) {
  if (p.name === 'face-service' || (p.how === 'unloaded' && p.name === 'sid-be-consumer')) return;
  if (!fs.existsSync(path.join(root, 'takes-part')) && !fs.existsSync(path.join(app, 'services/care/restart.js'))) return;
  fs.mkdirSync(path.join(app, 'data/care'), { recursive: true });
  fs.writeFileSync(path.join(app, 'data/care', `process-${p.name}.json`), JSON.stringify({ pid: p.pid, since: 'x', ending: false, ...more }));
}
function start(p) {
  const how = read(path.join(app, 'behaviour.txt'));
  const bad = how === 'crash' || (how === 'consumer' && p.name === 'sid-be-consumer') || read(path.join(root, 'stuck')) === p.name;
  const revision = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: app, encoding: 'utf8', env: { ...process.env, PATH: read(path.join(root, 'git-path')) || process.env.PATH } }).stdout?.trim();
  Object.assign(p, { status: bad ? 'errored' : 'online', pid: bad ? 0 : Math.max(1000, ...list.flatMap((x) => [x.pid, x.had ?? 0])) + 1, restarts: (p.restarts ?? 0) + 1, before: p.since, since: Date.now(), how, revision });
  takesPart(p);
  if (!bad && read(path.join(root, 'listens')) !== p.name) fs.rmSync(path.join(app, 'data/care', `affected-${p.name}.json`), { force: true });
}

const falls = (p) => { Object.assign(p, { status: 'waiting restart', wait: 2 }); };      // its old number stays in the list
const waits = (p) => { if (p.status !== 'waiting restart') return false; console.error(`[PM2][ERROR] Process with pid ${p.pid} already exists`); process.exitCode = 1; return true; };

if (command === 'jlist') {
  for (const p of list) { if (p.status === 'online' && p.how === 'falls') falls(p); else if (p.status === 'waiting restart' && --p.wait <= 0) start(p); }
  save();
  console.log('\n>>>> In-memory PM2 is out-of-date, do:\n>>>> $ pm2 update\n[PM2] words in brackets');
  console.log(JSON.stringify(list.map(({ name: n, pid, status, restarts, since, memory, cpu, revision }) => ({
    name: n, pid, monit: { memory, cpu },
    pm2_env: { status, restart_time: restarts, pm_uptime: since, env: { VAULT_PASSWORD: 'never-show-this' }, GROQ_API_KEY: 'never-show-this', ...(revision && { versioning: { type: 'git', revision } }) },
  }))));
} else if (command === 'flush') {
  for (const f of fs.readdirSync(path.join(home, '.pm2/logs'))) if (list.some((p) => f.startsWith(`${p.name}-`))) fs.truncateSync(path.join(home, '.pm2/logs', f));
  if (fs.existsSync(path.join(home, '.pm2/pm2.log'))) fs.truncateSync(path.join(home, '.pm2/pm2.log'));
  console.log('[PM2] Logs flushed');
} else if (command === 'restart' && list.some((p) => p.name === name)) {
  const p = list.find((x) => x.name === name);
  if (!waits(p)) { start(p); save(); }
} else if (command === 'startOrRestart') {
  for (const [, n] of fs.readFileSync(path.join(app, name), 'utf8').matchAll(/name: "([\w-]+)"/g)) {
    const only = process.argv[process.argv.indexOf('--only') + 1].split(',');
    if (process.argv.includes('--only') && !only.includes(n)) continue;
    if (!list.some((p) => p.name === n)) list.push({ name: n, pid: 0, memory: 1, cpu: 0 });
    if (waits(list.find((p) => p.name === n))) break;
    start(list.find((p) => p.name === n));
  }
  save();
} else if (command === 'stop' && list.some((p) => p.name === name)) {
  const p = list.find((x) => x.name === name);
  Object.assign(p, { status: 'stopped', had: p.pid, pid: 0 }); save();
} else if (command === 'delete' && list.some((p) => p.name === name)) {
  list.splice(list.findIndex((p) => p.name === name), 1); save();
} else if (command === 'kill') {                          // no command of PM2: what the stand-in for kill was told
  const to = list.filter((p) => p.status === 'online' && process.argv.slice(5).includes(String(p.pid))), left = read(path.join(root, 'left'));
  if (name === '-USR2' && left !== 'silent') for (const p of to) takesPart(p, { ending: true, left: Number(left) });
  if (name === '-KILL') { for (const p of to) start(p); save(); }
} else if (command === 'save') {
  fs.writeFileSync(path.join(home, '.pm2/dump.pm2'), JSON.stringify(list));
} else {
  console.error(`[PM2][ERROR] Command not found: ${command}`);
  process.exitCode = 1;
}
