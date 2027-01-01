// Does a training on the server disturb the rest of it? One file, one command, under three minutes:
//
//   node neighbours.mjs                 in the folder of the repository, with its node_modules
//
// It starts a server of its own with a database of its own in a temporary folder and ties it to the cores 0 and 1. Everything that asks and plays
// runs on the cores 2 and 3. Three parts are measured: before, with a training that computes all the time, and with ordinary visitors on top.
// Printed for each part: the time to answer of /api/health and /api/rooms/ticket (50th, 99th, longest), the pictures and steps of live matches,
// what each process used, and which calls into the database made the server stand still. Nothing leaves this machine.
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fork, spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';

const me = fileURLToPath(import.meta.url), [role = 'main', ...given] = process.argv.slice(2), LINUX = process.platform === 'linux';
const ROOT = [process.env.REPOSITORY, process.cwd(), path.resolve(path.dirname(me), '../../..'), path.resolve(path.dirname(me), '../..')].find((d) => d && fs.existsSync(path.join(d, 'server.js')));
const SECONDS = { warm: 5, before: 35, training: 45, people: 45 };
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); }), one = (n) => Math.round(n * 10) / 10;
const at = (list, part) => [...list].sort((a, b) => a - b)[Math.max(0, Math.ceil(list.length * part) - 1)] ?? 0;
const own = (file) => import(pathToFileURL(path.join(ROOT, file)));

// ── Asking ──────────────────────────────────────────────────────

const agent = new http.Agent({ keepAlive: true });
let guests = 0;
/** Somebody with a browser and an address of their own. */
const guest = (net2) => { guests += 1; return { origin: 'http://localhost:3000', 'x-client-key': randomBytes(24).toString('base64url'), 'x-player': '1', 'x-real-ip': `10.${net2}.${guests >> 8}.${guests & 255}` }; };
function ask(port, method, route, { headers = {}, json, bytes } = {}) {
  return new Promise((done) => {
    const body = bytes ?? (json ? Buffer.from(JSON.stringify(json)) : null), from = performance.now();
    const req = http.request({ host: '127.0.0.1', port, method, path: `/api${route}`, agent, headers: { ...(method === 'DELETE' && { 'content-type': 'application/json' }), ...headers, ...(body && { 'content-type': bytes ? 'application/octet-stream' : 'application/json', 'content-length': body.length }) } }, (res) => {
      const parts = []; res.on('data', (d) => parts.push(d)); res.on('end', () => { let data = {}; try { data = JSON.parse(Buffer.concat(parts)); } catch { /* not JSON */ } done({ http: res.statusCode, took: performance.now() - from, ...data }); });
    });
    req.on('error', (err) => done({ http: 0, took: performance.now() - from, code: err.code }));
    req.end(body);
  });
}

// ── The parts, each in a process of its own on the cores 2 and 3 ────

const answerTo = (what) => process.on('message', (m) => { if (m === 'figures') process.send({ figures: what() }); });

/** Asks both routes in turn, one question after the other. */
async function asker(port) {
  const ROUTES = ['/health', '/rooms/ticket'], late = monitorEventLoopDelay({ resolution: 5 }); let took = ROUTES.map(() => []), bad = {}, slow = [], n = 0;
  late.enable();
  answerTo(() => {
    const figures = { routes: ROUTES.map((r, i) => ({ route: `/api${r}`, n: took[i].length, p50: one(at(took[i], 0.5)), p99: one(at(took[i], 0.99)), longest: one(Math.max(0, ...took[i])) })), bad, slow: slow.sort((a, b) => b.ms - a.ms).slice(0, 4), own: one(late.percentile(99) / 1e6) };
    took = ROUTES.map(() => []); bad = {}; slow = []; late.reset(); return figures;
  });
  process.send({ ready: true });
  for (;;) for (const [i, route] of ROUTES.entries()) {
    n += 1; const begun = Date.now(), a = await ask(port, 'GET', route, { headers: { 'x-real-ip': `10.200.${(n >> 8) & 255}.${n & 255}` } });
    took[i].push(a.took); if (a.took > 20) slow.push({ route: `/api${route}`, ms: one(a.took), begun });
    if (a.http !== 200) bad[`${route} ${a.http} ${a.code ?? ''}`] = (bad[`${route} ${a.http} ${a.code ?? ''}`] ?? 0) + 1;
    await sleep(25);
  }
}

/** Six live matches with 24 people who play like the computer. */
async function players(port) {
  const { connect } = await own('tests/rooms/client.mjs'), { GAMES } = await own('services/rooms/shared/games/list.js'), games = [], all = []; let gaps = [], n = 0;
  for (const [id, g] of Object.entries(GAMES)) if (g.kind === 'live' && fs.existsSync(path.join(ROOT, `services/rooms/shared/games/${id}.js`))) games.push({ id, seats: g.seats, rules: (await own(`services/rooms/shared/games/${id}.js`)).default });
  const come = async (words, rules) => {
    n += 1; let p = null; for (let k = 0; !p; k++) try { p = await connect(`ws://127.0.0.1:${port}`, { name: `Guest${n}`, ip: `198.51.100.${n}` }); } catch (err) { if (err.status !== 503 || k > 40) throw err; await sleep(500); }
    p.send(...words); await p.until(() => p.room, 20_000);
    let last = 0; p.onPicture = () => { const t = performance.now(); if (last && t - last < 2000) gaps.push(t - last); last = t; };
    const mind = { level: 2, rand: n };
    setInterval(() => {
      if (p.closed) return;
      if (['gather', 'result'].includes(p.room?.status) && !p.room.seats[p.seat]?.ready) p.send('ready', { on: true });
      if (p.playing && p.picture && p.seat >= 0) try { p.input(rules, rules.bot(p.state(rules), p.seat, mind)); } catch { /* a match that is over */ }
    }, 33);
    setInterval(() => { if (!p.closed) p.ping(); }, 1000);
    all.push(p); return p;
  };
  for (let r = 0; r < 6; r++) { const g = games[r % games.length], k = Math.min(4, Math.max(...g.seats)), host = await come(['open', { isOpen: true, game: g.id, seats: Math.min(...g.seats.filter((s) => s >= k)) }], g.rules); for (let i = 1; i < k; i++) await come(['join', { code: host.room.id }], g.rules); }
  answerTo(() => { const list = gaps; gaps = []; return { n: list.length, p50: one(at(list, 0.5)), p99: one(at(list, 0.99)), longest: one(list.reduce((a, b) => Math.max(a, b), 0)), over100: list.filter((x) => x > 100).length, lost: all.filter((p) => p.closed).length }; });
  process.send({ ready: { people: all.length, games: [...new Set(games.slice(0, 6).map((g) => g.id))].join(', ') } });
}

/** Keeps the line filled with real work: kernel ridge regression, which computes for several seconds without a rest. */
async function training(port) {
  const said = await ask(port, 'GET', '/ml/sets', { headers: guest(1) }); if (!said.data?.items) { process.send({ broken: `${said.http} ${said.code ?? ''} ${said.message ?? ''}` }); return; }
  const fit = said.data.items.filter((s) => s.task === 'regression').sort((a, b) => b.features - a.features)[0], rows = Math.min(5000, fit.most?.server || fit.rows); let ended = 0, failed = 0, first = true;
  answerTo(() => { const f = { ended, failed }; ended = 0; failed = 0; return f; });
  for (let k = 0; k < 3; k++) (async () => {
    for (let seed = 1; ; seed++) {
      const headers = guest(1), a = await ask(port, 'POST', '/ml/runs', { headers, json: { model: 'kernel-ridge', where: 'server', params: {}, seed: seed * 10 + k, data: { set: fit.id, rows } } });
      if (!a.data?.run) { failed += 1; if (first) process.send({ broken: `${a.http} ${a.code ?? ''} ${a.message ?? ''}` }); await sleep(1000); continue; }
      for (;;) { await sleep(400); const run = (await ask(port, 'GET', `/ml/runs/${a.data.run.id}`, { headers })).data?.run; if (run?.status === 'running' && first) { first = false; process.send({ ready: `kernel-ridge on ${fit.id}, ${rows} x ${fit.features}` }); } if (!run || run.finishedAt) { if (run?.status === 'done') ended += 1; else failed += 1; break; } }
    }
  })();
}

/** Forty people who look at their lists once a second, and four who save a table of 3 MB now and then. */
async function people(port) {
  const d = 10, n = 75_000, head = Buffer.from(JSON.stringify({ n, d, type: 'f32', source: 'file', name: 'table', columns: Array.from({ length: d }, (_, j) => ({ name: `c${j}`, kind: 'number' })) })), from = (8 + head.length + 7) & ~7, table = Buffer.alloc(from + n * d * 4);
  table.write('MLP1', 0, 'latin1'); table.writeUInt32LE(head.length, 4); head.copy(table, 8); for (let i = 0; i < n * d; i++) table.writeFloatLE(Math.random() * 10 - 5, from + i * 4);
  let looks = 0, saved = 0, bad = {}; const count = (a) => { if (a.http >= 400 || !a.http) bad[`${a.http} ${a.code ?? ''}`] = (bad[`${a.http} ${a.code ?? ''}`] ?? 0) + 1; };
  for (let i = 0; i < 40; i++) (async () => { const headers = guest(2); await sleep(i * 25); for (;;) for (const route of ['/ml/status', '/ml/runs', '/ml/datasets', '/ml/sets']) { count(await ask(port, 'GET', route, { headers })); looks += 1; await sleep(700 + Math.random() * 600); } })();
  for (let i = 0; i < 4; i++) (async () => { const headers = guest(3); await sleep(i * 900); for (;;) { const a = await ask(port, 'POST', '/ml/datasets', { headers, bytes: table }); count(a); if (a.data?.dataset) { saved += 1; await sleep(1000); count(await ask(port, 'DELETE', `/ml/datasets/${a.data.dataset.id}`, { headers })); } await sleep(2500); } })();
  answerTo(() => { const f = { looks, saved, bad }; looks = 0; saved = 0; bad = {}; return f; });
  process.send({ ready: true });
}

// ── Inside the server: what makes it stand still (this file is loaded into it, NEIGHBOURS_HOME says where to write) ────

function inside(home) {
  if (path.basename(process.argv[1] ?? '') !== 'server.js') return;
  const Database = createRequire(path.join(ROOT, 'package.json'))('better-sqlite3'), lines = []; let last = performance.now();
  const timed = (f, what, db) => function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { const ms = performance.now() - t; if (ms > 10) lines.push({ at: Date.now(), ms, what: `${path.basename(db.name)}: ${what.replace(/\s+/g, ' ').slice(0, 60)}` }); } };
  const { pragma, prepare } = Database.prototype;
  Database.prototype.pragma = function (text, ...rest) { return timed(pragma, `PRAGMA ${text}`, this).call(this, text, ...rest); };
  Database.prototype.prepare = function (text) { const st = prepare.call(this, text); for (const k of ['run', 'get', 'all']) if (st[k]) Object.defineProperty(st, k, { value: timed(st[k], text, this), configurable: true }); return st; };
  setInterval(() => { const t = performance.now(), ms = t - last - 10; if (ms > 20) lines.push({ at: Date.now(), ms, what: 'STILL' }); last = t; }, 10).unref();
  setInterval(() => { if (lines.length) fs.appendFileSync(path.join(home, 'still.jsonl'), lines.splice(0).map((l) => `${JSON.stringify(l)}\n`).join('')); }, 500).unref();
}

// ── What each process of the server uses, from /proc ────────────

const TICKS = 100;
function watch(root) {
  const seen = new Map(), starts = []; let used = {}, nice = {}, memory = {};
  const look = () => {
    const all = new Map();
    for (const name of fs.readdirSync('/proc')) if (/^\d+$/.test(name)) try { const text = fs.readFileSync(`/proc/${name}/stat`, 'latin1'), f = text.slice(text.lastIndexOf(')') + 2).split(' '); all.set(Number(name), { parent: Number(f[1]), cpu: Number(f[11]) + Number(f[12]), nice: Number(f[16]), rss: Number(f[21]) * 4096 }); } catch { /* gone */ }
    const ours = new Set([root]); for (let more = true; more;) { more = false; for (const [pid, p] of all) if (!ours.has(pid) && ours.has(p.parent)) { ours.add(pid); more = true; } }
    for (const pid of ours) {
      const p = all.get(pid); if (!p) continue;
      let s = seen.get(pid); if (!s) { let line = ''; try { line = fs.readFileSync(`/proc/${pid}/cmdline`, 'latin1'); } catch { /* gone */ } const who = pid === root ? 'api' : /rooms\.js/.test(line) ? 'rooms' : /mlRun\.js/.test(line) ? 'training' : 'other'; s = { who, cpu: 0 }; seen.set(pid, s); if (who === 'training') starts.push(Date.now()); }
      used[s.who] = (used[s.who] ?? 0) + p.cpu - s.cpu; s.cpu = p.cpu; nice[s.who] = p.nice; memory[s.who] = Math.max(memory[s.who] ?? 0, p.rss);
    }
  };
  look(); used = {}; let from = Date.now(); setInterval(look, 200).unref();
  return { starts, figures() { look(); const seconds = (Date.now() - from) / 1000, f = Object.fromEntries(Object.entries(used).map(([who, ticks]) => [who, { core: Math.round(ticks / TICKS / seconds * 100), nice: nice[who], mb: Math.round((memory[who] ?? 0) / 1048576) }])); used = {}; memory = {}; from = Date.now(); return f; } };
}

// ── The main part ───────────────────────────────────────────────

const freeAt = (port, host) => new Promise((done) => { const s = net.createServer().once('error', (err) => done(err.code === 'EAFNOSUPPORT' || err.code === 'EADDRNOTAVAIL')).listen({ port, host, exclusive: true }, () => s.close(() => done(true))); });
const isFree = async (port) => { for (const host of ['127.0.0.1', '::1', '::']) if (!await freeAt(port, host)) return false; return true; };
async function main() {
  if (!ROOT) throw new Error('start this in the folder of the repository (or set REPOSITORY)');
  const begun = Date.now(), cores = os.availableParallelism(), ties = LINUX && cores >= 4 && spawnSync('taskset', ['-V']).status === 0, secret = randomBytes(16).toString('hex');
  const tied = (list, args) => (ties ? ['taskset', ['-c', list, process.execPath, ...args]] : [process.execPath, args]);
  console.log(`${process.platform} ${process.arch}, Node ${process.version}, ${cores} cores, ${os.cpus()[0]?.model.trim()}; ${ties ? 'the server on the cores 0 and 1, everybody else on 2 and 3' : 'NOT TIED to cores (needs Linux, taskset and four cores)'}`);
  let port = 3180; while (!await isFree(port)) port += 1;
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'neighbours-')), children = []; let log = '';
  const env = { PATH: process.env.PATH, HOME: process.env.HOME, TEMP: process.env.TEMP, SystemRoot: process.env.SystemRoot, USERPROFILE: process.env.USERPROFILE, PORT: String(port), NODE_ENV: 'development', CRONS: 'off', EDITOR_WORKER: 'off', COPIES: 'off', ROOMS_PORT: '0', DOTENV_CONFIG_PATH: path.join(home, 'none.env'), VAULT_PASSWORD: secret, VAULT_JWT_SECRET: secret, ML_ALL_RUNS_PER_MINUTE: '1000', REPOSITORY: ROOT, NEIGHBOURS_HOME: home, NODE_OPTIONS: `--import ${pathToFileURL(me)}` };
  for (const k of Object.keys(env)) if (env[k] === undefined) delete env[k];
  const server = spawn(...tied('0,1', [path.join(ROOT, 'server.js')]), { cwd: home, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }); let wanted = false;
  for (const s of [server.stdout, server.stderr]) s.on('data', (d) => { log = (log + d).slice(-20_000); });
  const fell = new Promise((_, fail) => { server.once('exit', (code, signal) => { if (!wanted) fail(new Error(`the server ended by itself with ${signal || code}\n${log.slice(-3000)}`)); }); }); fell.catch(() => {});
  const part = async (name) => {
    const [file, args] = tied('2,3', [me, name, String(port)]), child = ties ? spawn(file, args, { env: { ...process.env, REPOSITORY: ROOT }, stdio: ['ignore', 'inherit', 'inherit', 'ipc'] }) : fork(me, [name, String(port)], { env: { ...process.env, REPOSITORY: ROOT } });
    children.push(child); const heard = (what) => new Promise((done, fail) => { const on = (m) => { if (m.broken) { off(); fail(new Error(`${name}: ${m.broken}`)); } else if (what in m) { off(); done(m[what]); } }, gone = () => { off(); fail(new Error(`${name} is gone`)); }, off = () => { child.off('message', on); child.off('exit', gone); }; child.on('message', on); child.once('exit', gone); });
    const ready = await Promise.race([heard('ready'), fell, sleep(60_000).then(() => { throw new Error(`${name} did not begin in a minute\n${log.slice(-2000)}`); })]);
    return { ready, figures: () => { const f = heard('figures'); child.send('figures'); return f; } };
  };
  try {
    for (let i = 0; ; i++) { if ((await ask(port, 'GET', '/health')).http === 200) break; if (i > 300) throw new Error(`the server did not begin\n${log.slice(-3000)}`); await Promise.race([sleep(100), fell]); }
    const use = LINUX ? watch(server.pid) : null, play = await part('players'), asks = await part('asker'), token = createRequire(path.join(ROOT, 'package.json'))('jsonwebtoken').sign({ scope: 'vault' }, secret);
    console.log(`live matches: ${play.ready.people} people, ${play.ready.games}\n`);
    const steps = async () => (await ask(port, 'GET', '/admin/rooms', { headers: { authorization: `Bearer ${token}` } })).data?.tick;
    const still = (from) => { let list = []; try { list = fs.readFileSync(path.join(home, 'still.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((l) => l.at >= from); } catch { /* it never stood still */ } const by = {}; for (const l of list) (by[l.what] ??= []).push(l.ms); return by; };
    const clear = async () => { await Promise.all([play.figures(), asks.figures()]); use?.figures(); };
    const measure = async (title, seconds, others = []) => {
      await clear(); for (const o of others) await o.figures(); const from = Date.now(), rates = []; for (const end = from + seconds * 1000; Date.now() < end;) { await Promise.race([sleep(Math.min(1000, end - Date.now())), fell]); rates.push((await steps())?.rate); }
      const [f, p, ...o] = await Promise.all([asks.figures(), play.figures(), ...others.map((x) => x.figures())]), u = use?.figures(), tick = await steps();
      console.log(`${title}, ${seconds} s`); for (const r of f.routes) console.log(`  ${r.route.padEnd(20)} 50th ${String(r.p50).padStart(6)} ms   99th ${String(r.p99).padStart(6)} ms   longest ${String(r.longest).padStart(7)} ms   (${r.n})`);
      console.log(`  pictures of matches  50th ${String(p.p50).padStart(6)} ms   99th ${String(p.p99).padStart(6)} ms   longest ${String(p.longest).padStart(7)} ms   (${p.n}), ${p.over100} gaps over 100 ms, ${p.lost} people lost`);
      console.log(`  steps of matches     late: 50th ${tick?.late50} ms   99th ${tick?.late99} ms   longest since the server began ${tick?.longest} ms; load ${tick?.load} of a core; pictures a second: ${tick?.rate} now, ${Math.min(...rates.filter(Boolean))} at the least, lowered for ${rates.filter((r) => r < 64).length} of ${rates.length} s`);
      if (u) console.log(`  used                 ${Object.entries(u).map(([who, x]) => `${who} ${x.core} % of a core, nice ${x.nice}, at most ${x.mb} MB`).join('; ')}`);
      if (o.length) console.log(`  the others           ${o.map((x) => JSON.stringify(x)).join(' ')}`);
      if (f.slow.length) console.log(`  slowest answers      ${f.slow.map((s) => { const b = use?.starts.filter((t) => t <= s.begun + s.ms).at(-1); return `${s.route} ${s.ms} ms at ${one((s.begun - from) / 1000)} s${b ? ` (a training began ${one((s.begun + s.ms - b) / 1000)} s before its end)` : ''}`; }).join(', ')}`);
      await sleep(600); const { STILL = [], ...calls } = still(from);
      console.log(`  the server stood still ${STILL.length} times for more than 20 ms, at most ${Math.round(Math.max(0, ...STILL))} ms`);
      for (const [what, ms] of Object.entries(calls).sort((a, b) => Math.max(...b[1]) - Math.max(...a[1])).slice(0, 4)) console.log(`    database, over 10 ms: ${ms.length} times, middle ${one(at(ms, 0.5))}, longest ${one(Math.max(...ms))} ms   ${what}`);
      if (Object.keys(f.bad).length) console.log(`  NOT ANSWERED WELL    ${JSON.stringify(f.bad)}`);
      console.log(`  who asks was late    99th ${f.own} ms (its own share of these figures)\n`);
    };
    await sleep(SECONDS.warm * 1000);
    await measure('BEFORE', SECONDS.before);
    const work = await part('training'); console.log(`the training: ${work.ready}\n`); await measure('WITH A TRAINING', SECONDS.training, [work]);
    const crowd = await part('people'); await sleep(1000); await measure('WITH A TRAINING AND 44 VISITORS', SECONDS.people, [work, crowd]);
    console.log(`all in ${Math.round((Date.now() - begun) / 1000)} s`);
  } finally {
    wanted = true; for (const c of children) c.kill(); const over = new Promise((r) => { server.once('exit', r); }); server.kill('SIGTERM'); await Promise.race([over, sleep(5000)]); if (server.exitCode === null && !server.signalCode) server.kill('SIGKILL'); await sleep(500);
    for (let i = 0; i < 10; i++) try { fs.rmSync(home, { recursive: true, force: true }); break; } catch { await sleep(300); }
  }
}

const parts = { asker, players, training, people };
if (process.env.NEIGHBOURS_HOME) inside(process.env.NEIGHBOURS_HOME);
else if (role !== 'main') { process.on('disconnect', () => process.exit(0)); await parts[role](Number(given[0])); } else main().then(() => process.exit(0), (err) => { console.error(`BROKEN: ${err.message}`); process.exit(1); });
