// How long the three programs of PM2 take to start, and whether one of them hangs: two versions in turns, all three at
// once as after a restart, each time on the data of the time before.
//
//   node tests/drain/starts.mjs <rounds> <folder of a version> <folder of the other>      COLD=yes: files are read anew from the disk
//
// 5 s a round. Prints every start that took over 5 s with all its steps, then a table. Red when one was not up after 60 s.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const [rounds, ...trees] = process.argv.slice(2), here = (f) => fileURLToPath(new URL(f, import.meta.url)), LAST = Number(process.env.STARTS_LAST ?? 60_000), windows = process.platform === 'win32';
const PROGRAMS = { 'sid-be': ['server.js', 'Server running on port'], 'sid-be-consumer': ['consumers/index.js', windows || !process.env.RABBITMQ_REAL ? 'consumer. boot' : 'consumer. connected'], 'sid-be-editor': ['workers/videoEditor.js', 'editor. worker ready'] };
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); }), all = [], began = Date.now();
const say = (text) => console.log(`${String(Math.round((Date.now() - began) / 1000)).padStart(4)} s ${text}`);
const homes = trees.map(() => fs.mkdtempSync(path.join(os.tmpdir(), 'starts-')));

async function one(tree, home, name, round) {
  const [file, up] = PROGRAMS[name], marks = path.join(home, `marks-${name}-${round}`);
  const env = {
    PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: home, TMPDIR: home, HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE, NODE_ENV: 'development', DOTENV_CONFIG_PATH: path.join(home, 'none.env'),
    PORT: process.env.PORT ?? '4170', CRONS: 'off', ROOMS: 'off', COPIES: 'off', EDITOR_WORKER: 'off', VAULT_JWT_SECRET: 'a secret of the tests', RABBITMQ_URL: process.env.RABBITMQ_REAL ?? 'amqp://127.0.0.1:1', CARE_WAIT_MS: '1000',
    MARKS: marks, MARKS_ROOT: path.resolve(tree), MARKS_UP: up, pm_exec_path: path.resolve(tree, file),
  };
  const at = Date.now(), child = spawn(process.execPath, ['--import', pathToFileURL(here('marks.mjs')).href, here('asPm2.cjs')], { cwd: home, env, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  let said = ''; for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { said += d; });
  const steps = () => { try { return fs.readFileSync(marks, 'utf8').trim().split('\n'); } catch { return []; } };
  while (child.exitCode === null && !new RegExp(up).test(said) && Date.now() - at < LAST) await sleep(20);
  const it = { tree: path.basename(tree), name, round, ms: Date.now() - at, up: new RegExp(up).test(said) };
  if (!it.up && !windows) { for (const f of ['wchan', 'stack', 'status']) { try { said += `\n${f}: ${fs.readFileSync(`/proc/${child.pid}/${f}`, 'utf8').slice(0, 600)}`; } catch { /* not for us */ } } }
  it.steps = steps(); all.push(it);
  if (!it.up || it.ms > 5000) say(`${it.up ? 'slow  ' : 'NOT UP'} ${it.tree} ${name} round ${round}: ${it.ms} ms, exit ${child.exitCode}\n       ${it.steps.join('\n       ')}${it.up ? '' : `\n${said.slice(-1500)}`}`);
  return child;
}
const over = (child) => (child.exitCode !== null || child.signalCode !== null ? null : new Promise((r) => { child.once('exit', r); }));

for (let round = 1; round <= Number(rounds); round += 1) {
  for (const k of round % 2 ? [0, 1] : [1, 0]) {
    if (process.env.COLD) execFileSync('sudo', ['sh', '-c', 'sync; echo 3 > /proc/sys/vm/drop_caches']);
    const children = await Promise.all(Object.keys(PROGRAMS).map((name) => one(trees[k], homes[k], name, round)));
    // In the order of PM2: everybody hears it at once. Windows has no signals.
    for (const c of children) c.kill(windows ? 'SIGKILL' : 'SIGINT');
    await Promise.race([Promise.all(children.map(over)), sleep(20_000)]);
    for (const c of children) if (over(c)) { say('one did not end within 20 s'); c.kill('SIGKILL'); await over(c); }
  }
  if (round % 5 === 0) say(`${round} of ${rounds} rounds`);
}

const at = (it, what) => Number(it.steps.find((s) => s.endsWith(what))?.split(' ')[0] ?? NaN), STEPS = ['node runs', 'first file', 'database open', 'WAL', 'tables ready', 'broker', 'up'];
const mid = (list) => list.filter((n) => !Number.isNaN(n)).sort((a, b) => a - b);
console.log(`\n${os.cpus().length} processors, ${process.version}, ${process.platform} ${process.arch}. Milliseconds until each step: half of them / the longest`);
for (const name of Object.keys(PROGRAMS)) for (const tree of trees.map((t) => path.basename(t))) {
  const these = all.filter((i) => i.name === name && i.tree === tree);
  console.log(`${tree.padEnd(10)} ${name.padEnd(16)} ${String(these.length).padStart(3)} starts, ${these.filter((i) => !i.up).length} not up: ${STEPS.map((s) => { const l = mid(these.map((i) => at(i, s))); return l.length ? `${s} ${l[l.length >> 1]}/${l.at(-1)}` : null; }).filter(Boolean).join(', ')}`);
}
console.log('\nThe longest ten:');
for (const i of [...all].sort((a, b) => b.ms - a.ms).slice(0, 10)) console.log(`${String(i.ms).padStart(6)} ms ${i.tree} ${i.name} round ${i.round}: ${i.steps.join(', ')}`);
for (const h of homes) for (const last = Date.now() + 60_000; ;) { try { fs.rmSync(h, { recursive: true, force: true }); break; } catch (err) { if (Date.now() > last) throw err; await sleep(200); } }
process.exit(all.every((i) => i.up) ? 0 : 1);
