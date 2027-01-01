// The whole server with everything around it, in a folder of its own: API, consumer and editor
// worker as in ecosystem.config.cjs, a broker, the world outside, a made-up PC, and a visitor
// who asks the server something twenty times a second to see how long it is away.

import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { startBroker } from '../swarm/broker.mjs';
import * as fakeAmqplib from '../swarm/fake-amqplib.mjs';
import { isReady, lookInto, startsIn, tellStarts } from './clock.mjs';
import { startHands } from './hands.mjs';
import { makeClips, startOutside } from './outside.mjs';
import { makePc } from './pc.mjs';
import { kinds, visitor } from './work.mjs';

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const TOKEN = 'a token of the tests', PASS = 'a password of the tests';
/** Where the data of a run lies. STRESS_HOME moves it, and then it stays there to be looked at. */
export const HOME = process.env.STRESS_HOME ? path.resolve(process.env.STRESS_HOME) : path.join(os.tmpdir(), 'sid-be-stress');

const NAMES = ['sid-be', 'sid-be-consumer', 'sid-be-editor'];

export async function startStand({ port, name = `run-${process.pid}`, say = () => {}, env: more = {}, pm2 = process.env.STRESS_PM2 === 'yes', rabbit = process.env.RABBITMQ_REAL, free }) {
  const run = path.join(HOME, `${name}-${randomBytes(3).toString('hex')}`), log = path.join(run, 'server.log');
  fs.mkdirSync(run, { recursive: true });
  const clips = makeClips(path.join(HOME, 'clips'));
  const outside = await startOutside({ port: port + 1, clips });
  const broker = rabbit ? null : await startBroker(port + 2);
  const url = rabbit || `amqp://127.0.0.1:${broker.port}`;
  const env = {
    PORT: String(port), NODE_ENV: 'development', CRONS: 'off', EDITOR_WORKER: 'off', ROOMS_PORT: '0', RABBITMQ_URL: url, ...(rabbit && { RABBITMQ_REAL: rabbit }),
    VAULT_JWT_SECRET: 'a secret of the tests', VAULT_PASSWORD: PASS, GPU_WORKER_TOKEN: TOKEN, KEEP_ALIVE_BASE: `http://127.0.0.1:${port}`,
    GROQ_API_KEY: 'x', GEMINI_API_KEY: 'x', GEMINI_ENABLED: '1', CF_ACCOUNT_ID: 'x', CF_API_TOKEN: 'x', CLOUDINARY_CLOUD_NAME: 'x', CLOUDINARY_API_KEY: 'x', CLOUDINARY_API_SECRET: 'x', FACE_SERVICE_URL: 'http://face.test:5000', TELEGRAM_BOT_TOKEN: 'x', TELEGRAM_CHAT_ID: 'x',
    ML_TEST_MODELS: path.resolve(import.meta.dirname, '../ml/models'), ML_GIVES_WAY: 'no',
    // Many visitors at once, all from this computer: nobody is to be refused for that.
    SWARM_QUEUE_DEPTH: '500', EDITOR_RENDER_QUEUE: '200', TOOLBOX_JOB_QUEUE: '200', ML_ALL_RUNS_PER_MINUTE: '1000', EDITOR_POLL_MS: '300',
    ...more,
  };
  const S = { pass: PASS, token: TOKEN, base: `http://127.0.0.1:${port}`, run, home: '', tmp: path.join(run, 'look'), clips, outside, broker, log, gaps: [], restarts: [] };
  fs.mkdirSync(S.tmp, { recursive: true });
  let base = null;
  /** The database, read by the test beside the server. */
  S.letGo = () => { base?.close(); base = null; };
  S.db = () => { base ??= new Database(path.join(S.home, 'data', 'sid.db'), { timeout: 5000 }); return base; };
  const zero = Date.now();
  S.hands = await (pm2 ? (await import('./pm2.mjs')).startPm2 : startHands)({ run, env, outside: outside.port, log });
  S.home = S.hands.home;
  // One that isn't ready after a minute is looked into while it still hangs, once.
  const seen = new Set(), made = [], watch = setInterval(async () => {
    let files = []; try { files = fs.readdirSync(path.join(run, 'starts')).filter((f) => f.endsWith('.txt') && !seen.has(f)); } catch { return; }
    for (const f of files) {
      const [pid, born] = f.split(/[-.]/).map(Number), there = NAMES.find((n) => S.hands.pid(n) === pid);
      if (isReady(path.join(run, 'starts', f))) { seen.add(f); continue; }
      if (Date.now() - born < 60_000) continue;
      seen.add(f); await S.hands.look?.(); if (there && S.hands.pid(there) === pid) await S.lookInto(there, 'hangs');
    }
  }, 2000);
  watch.unref();
  S.lookInto = async (name, why) => { for (const l of await lookInto(run, { app: name, pid: S.hands.pid(name), real: !!S.hands.real }).catch((err) => [`${name}: it could not be looked into: ${err.message}`])) say(`  ${why}: ${l}`); };
  /** From now on the test itself keeps programs from starting. Gives back what ends that. */
  S.holdsBack = (why) => { const m = { from: Date.now(), to: null, why }; made.push(m); return () => { m.to = Date.now(); }; };
  /** Waits for the API. If it doesn't come, it says first where each program stands. */
  const ready = S.hands.ready;
  S.hands.ready = async (...how) => { try { await ready(...how); } catch (err) { const all = startsIn(run); for (const n of NAMES) if (!all.some((s) => s.pid === S.hands.pid(n) && s.took !== null)) await S.lookInto(n, 'not ready'); throw err; } };
  await S.hands.ready(`${S.base}/api/health`);
  const amqplib = rabbit ? (await import('amqplib')).default : fakeAmqplib;
  S.pc = makePc({ base: S.base, token: TOKEN, url, amqplib, keep: outside.keep, clip: clips.shot });
  let vault = '';
  S.vault = () => vault;
  const login = await visitor(S).say('POST', '/api/auth/vault-login', { password: PASS });
  vault = login.token;
  S.kinds = kinds(S);
  S.visitor = () => visitor(S);
  /** 0: the disk is full. null: as it is. */
  S.free = (bytes) => {
    const f = path.join(run, 'free-bytes'), disk = process.env.STRESS_DISK === 'yes' && path.join(S.home, 'data', 'filler');
    // A disk of its own on Linux, filled for real to the last block.
    if (disk) { if (bytes === null) fs.rmSync(disk, { force: true }); else { const { bavail, bsize } = fs.statfsSync(path.dirname(disk)); spawnSync('fallocate', ['-l', String(Math.max(0, bavail * bsize - 4096 * 64)), disk]); try { for (const b = Buffer.alloc(4096); ;) fs.appendFileSync(disk, b); } catch { /* full */ } } return; }
    if (bytes === null) fs.rmSync(f, { force: true }); else fs.writeFileSync(f, String(bytes));
  };
  if (free !== undefined) S.free(free);
  /** The limits for everybody together would end a long test; the ones for each visitor stay as they are. */
  S.calm = () => { try { S.db().prepare("DELETE FROM swarm_rate WHERE bucket LIKE '%:all%'").run(); } catch { /* busy just now */ } };

  // ── How long is it away? ──────────────────────────────────────
  // Ordinary calls, one every 50 ms, each on a line of its own, like visitors who just come.
  const pulse = { on: true, sent: 0, refused: 0, slowest: 0, lastGood: Date.now(), gap: 0, kinds: {} };
  const asks = ['/api/health', '/api/ai-video/providers', '/api/swarm/status', '/api/rooms/ticket'];
  const beat = setInterval(async () => {
    if (!pulse.on) return;
    const from = Date.now(), at = asks[(pulse.sent += 1) % asks.length];
    try {
      const res = await fetch(S.base + at, { headers: { connection: 'close', 'x-workspace-key': 'a-visitor-who-only-looks-around-here', 'x-real-ip': `10.250.${pulse.sent % 250}.${(pulse.sent >> 8) % 250}` }, signal: AbortSignal.timeout(20_000) });
      await res.arrayBuffer();
      if (res.status >= 500) throw new Error(`http ${res.status}`);
      const now = Date.now();
      pulse.slowest = Math.max(pulse.slowest, now - from);
      // Away: the time without a single good answer.
      pulse.gap = Math.max(pulse.gap, now - pulse.lastGood); pulse.lastGood = now;
    } catch (err) { pulse.refused += 1; const k = err.cause?.code ?? err.message; pulse.kinds[k] = (pulse.kinds[k] ?? 0) + 1; }
  }, 50);
  /** What the visitors saw since the last time this was asked. */
  S.pulse = () => { const seen = { refused: pulse.refused, gap: Math.max(pulse.gap, Date.now() - pulse.lastGood), slowest: pulse.slowest, kinds: pulse.kinds }; Object.assign(pulse, { refused: 0, gap: 0, slowest: 0, kinds: {} }); return seen; };

  /** Visitors whose connection stays open and who always ask again at once. Gives back a function that ends them and tells what they saw. */
  S.keepers = (n = 3) => {
    const agent = new http.Agent({ keepAlive: true, maxSockets: n }), seen = { refused: 0, gap: 0, sent: 0 };
    let on = true, lastGood = Date.now();
    const ask = (at) => new Promise((done, fail) => { const q = http.get(S.base + at, { agent, timeout: 15_000, headers: { 'x-real-ip': '10.251.0.1' } }, (res) => { res.resume(); res.once('end', () => (res.statusCode < 500 ? done() : fail(new Error(String(res.statusCode))))); res.once('error', fail); }); q.once('error', fail); q.once('timeout', () => q.destroy(new Error('timeout'))); });
    const loops = Array.from({ length: n }, async (_, i) => { while (on) { seen.sent += 1; try { await ask(asks[i % 2]); const now = Date.now(); seen.gap = Math.max(seen.gap, now - lastGood); lastGood = now; await sleep(5); } catch { seen.refused += 1; await sleep(50); } } });
    return async () => { on = false; await Promise.all(loops); agent.destroy(); return seen; };
  };

  // ── Restarting ────────────────────────────────────────────────
  const card = (app) => { try { return JSON.parse(fs.readFileSync(path.join(S.home, 'data', 'care', `process-${app}.json`), 'utf8')); } catch { return null; } };
  /** A real broker, which runs as a service of the machine. */
  S.rabbit = rabbit && { away: async () => { spawnSync('sudo', ['systemctl', 'stop', 'rabbitmq-server'], { timeout: 60_000 }); return async () => { spawnSync('sudo', ['systemctl', 'start', 'rabbitmq-server'], { timeout: 90_000 }); }; } };
  /** Does this version know how to empty itself first? */
  S.drains = () => NAMES.every((n) => card(n)?.pid === S.hands.pid(n));
  const says = fs.existsSync(path.join(S.home, 'services', 'care', 'restart.js'));
  /** Who is "online" for PM2 and has never begun: each program writes its number into a file of its own when it does. Empty when all have, or when this version has no such file. */
  S.dead = async (ms = 20_000, wanted = false) => {
    if (!says) return [];
    for (const end = Date.now() + ms; ; await sleep(100)) { await S.hands.look?.(); if (S.drains()) return []; if (Date.now() > end) break; }
    const dead = NAMES.filter((n) => card(n)?.pid !== S.hands.pid(n));
    if (!wanted) for (const n of dead) await S.lookInto(n, 'has not begun');
    return dead;
  };
  /** What the server wrote about errors, in short. */
  S.errors = (from = 0) => { try { return [...new Set(fs.readFileSync(log).subarray(from).toString('utf8').split('\n').filter((l) => /^\w*Error\b.*: /.test(l)))].slice(0, 3).join(' | '); } catch { return ''; } };
  let jobs = 0;
  /**
   * 'normal' the restart of the owner's page where the version has it, else what `pm2 restart` does
   * 'plain'  only PM2           'force'  written down by the API, then everything killed at once           'crash'  the main processes killed, nobody asked for it
   */
  S.restart = async (how, { hold = 120_000, only, force } = {}) => {
    const from = Date.now(), drained = how === 'normal' && S.drains(), entry = { how, drained, from, waited: 0 };
    S.restarts.push(entry);
    if (drained) {
      const job = `stress${jobs += 1}${Date.now().toString(36)}`, until = from + hold, names = only ?? NAMES;
      entry.job = job;
      fs.writeFileSync(path.join(S.home, 'data', 'care', 'restart.json'), JSON.stringify({ job, mode: 'normal', at: new Date(from).toISOString(), until: new Date(until).toISOString() }));
      for (const n of names) S.hands.signal(n, 'SIGUSR2');
      await sleep(300);
      while (Date.now() < until && !force?.now && !names.every((n) => { const c = card(n); return c?.ending && c.left === 0; })) await sleep(100);
      entry.waited = Date.now() - from;
    }
    // By force: the API writes down what is at work, then nobody is asked any more.
    if ((how === 'force' || force?.now) && S.drains()) {
      const job = entry.job ?? `stress${jobs += 1}${Date.now().toString(36)}`, done = path.join(run, 'before-force.done');
      fs.rmSync(done, { force: true });
      fs.writeFileSync(path.join(run, 'before-force.part'), JSON.stringify({ job, names: only ?? NAMES })); fs.renameSync(path.join(run, 'before-force.part'), path.join(run, 'before-force.json'));
      for (const end = Date.now() + 3000; !fs.existsSync(done) && Date.now() < end;) await sleep(20);
      entry.saved = Date.now() - from - entry.waited;
    }
    const written = S.hands.written?.();
    if (how === 'crash' || how === 'force' || force?.now) entry.killed = Date.now();
    if (how === 'crash') S.hands.crash(only);
    else if (how === 'deploy' && S.hands.deploy) await S.hands.deploy();
    else await S.hands.restart({ force: how === 'force' || !!force?.now, only });
    await S.hands.ready(`${S.base}/api/health`);
    // What PM2 added because this test lets the server fall again and again. 100 ms it waits after every fall.
    entry.pause = entry.killed ? Math.max(0, (S.hands.paused?.('sid-be', written) ?? 0) - 100) : 0;
    entry.ms = Date.now() - from;
    return entry;
  };
  S.close = async () => {
    clearInterval(watch);
    for (const l of tellStarts(startsIn(run), { zero, made })) say(l);
    clearInterval(beat); pulse.on = false;
    await S.pc.cut().catch(() => {});
    await S.hands.close();
    base?.close(); base = null;
    await broker?.close(); await outside.close();
    if (!process.env.STRESS_HOME) try { fs.rmSync(run, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* Windows lets go of it later */ }
  };
  const dead = await S.dead();
  if (dead.length) { const why = S.errors(); await S.close(); throw new Error(`PM2 says "online", but this never began: ${dead.join(', ')}. ${why || 'Nothing in the log says why'}`); }
  await S.pc.start();
  say(`The server stands in ${run}${S.drains() ? ', it can empty itself before a restart' : ', the version without its own way to restart'}.`);
  return S;
}
