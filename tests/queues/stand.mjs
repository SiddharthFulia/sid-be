// One or more programs of the server on an empty database in a folder of their own, and a made-up broker (rabbit.mjs) or,
// with RABBITMQ_REAL, a real one (real.mjs). Ends only what it has started, by its own handle. With CHECK_HOMES the folders stay, with the words of the programs.

import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { startRabbit } from './rabbit.mjs';
import { startReal } from './real.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const VERSION = path.resolve(process.env.CHECK_VERSION ?? path.join(here, '../..'));
export const Database = createRequire(path.join(VERSION, 'package.json'))('better-sqlite3');
const HOMES = process.env.CHECK_HOMES ?? os.tmpdir();
/** Two ports nobody uses, so that several files can run at once. CHECK_PORT names the first one. */
async function ports() {
  if (process.env.CHECK_PORT) return [Number(process.env.CHECK_PORT), Number(process.env.CHECK_PORT) + 1];
  const held = await Promise.all([0, 1].map(() => new Promise((r) => { const door = net.createServer().listen(0, '127.0.0.1', () => r(door)); })));
  return Promise.all(held.map((door) => new Promise((r) => { const { port } = door.address(); door.close(() => r(port)); })));
}
const REAL = process.env.RABBITMQ_REAL;
export const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
export const TOKEN = 'made-up-worker-token';
/** The head of the owner's requests. */
export const vault = () => ({ authorization: `Bearer ${createRequire(path.join(VERSION, 'package.json'))('jsonwebtoken').sign({ scope: 'vault' }, 'test-secret', { expiresIn: '1h' })}` });
export const person = (n) => `${String(n).padStart(4, '0')}${'k'.repeat(36)}`;

export async function stand(name, { env = {}, api = true, consumer = true, home = path.join(HOMES, `sid-be-tests-${process.pid}-${name}-${Date.now()}`) } = {}) {
  fs.mkdirSync(path.join(home, 'data'), { recursive: true });
  const [PORT, brokers] = await ports(), broker = REAL ? await startReal(REAL, VERSION) : await startRabbit(brokers);
  const s = { home, broker, base: `http://127.0.0.1:${PORT}`, children: [], all: {
    PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: home, TMP: home, TMPDIR: home, USERPROFILE: home, HOME: home,
    PORT: String(PORT), NODE_ENV: 'development', CRONS: 'off', ROOMS: 'off', EDITOR_WORKER: 'off', DOTENV_CONFIG_PATH: path.join(home, 'none.env'),
    RABBITMQ_URL: broker.url, GROQ_API_KEY: 'x', CF_ACCOUNT_ID: 'x', CF_API_TOKEN: 'x', VAULT_JWT_SECRET: 'test-secret',
    KEEP_ALIVE_BASE: `http://127.0.0.1:${PORT}`, GPU_WORKER_TOKEN: TOKEN, CLOUDINARY_CLOUD_NAME: 'test', CLOUDINARY_API_KEY: 'x',
    CLOUDINARY_API_SECRET: 'x', CHECK_VERSION: VERSION, ...(REAL && !process.env.CHECK_CLIENT && { CHECK_REAL_BROKER: '1' }), ...(process.env.CHECK_BREAK && { CHECK_BREAK: process.env.CHECK_BREAK }), ...env,
  } };
  const preload = pathToFileURL(path.join(here, 'preload.mjs')).href;
  s.start = (file, extra = {}) => {
    const child = spawn(process.execPath, ['--import', preload, path.join(VERSION, file)], { cwd: home, env: { ...s.all, ...extra }, stdio: ['ignore', 'pipe', 'pipe', 'ipc'], windowsHide: true });
    child.log = ''; child.file = file;
    for (const o of [child.stdout, child.stderr]) o.on('data', (d) => { if (child.log.length < 4e6) child.log += d; });
    s.children.push(child);
    return child;
  };
  s.until = async (what, fn, ms = 20_000) => {
    for (const end = Date.now() + ms; ;) {
      let v = null, wrong = null;
      try { v = await fn(); } catch (err) { wrong = err; }
      if (v) return v;
      if (Date.now() > end) throw new Error(`timed out: ${what}${wrong ? ` (${wrong.message})` : ''}\n${s.children.slice(-2).map((c) => `--- ${c.file}\n${c.log.slice(-1500)}`).join('\n')}`);
      await sleep(40);
    }
  };
  s.call = async (method, url, body, headers = {}) => {
    const res = await fetch(s.base + url, { method, headers: { ...(body !== undefined && { 'content-type': 'application/json' }), ...headers }, body: body === undefined ? undefined : typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body), signal: AbortSignal.timeout(30_000) });
    const text = await res.text();
    let json = {};
    try { json = JSON.parse(text); } catch { /* not JSON */ }
    return { code: res.status, headers: res.headers, text, json, data: json.data };
  };
  s.pc = (method, url, body) => s.call(method, `/api/gpu-worker${url}`, body, { authorization: `Bearer ${TOKEN}` });
  const gone = (c) => c.exitCode !== null || c.signalCode !== null;
  s.kill = (c) => new Promise((r) => { if (gone(c)) return r(); c.once('exit', r); c.kill('SIGKILL'); });
  s.stop = (c) => new Promise((r) => { if (gone(c)) return r(c.exitCode); c.once('exit', r); c.send({ signal: 'SIGTERM' }); });
  s.freeze = (c) => c.kill('SIGSTOP');                // Linux only
  s.startApi = async (extra) => { s.api = s.start('server.js', extra); await s.until('the API', async () => (await fetch(`${s.base}/api/health`)).ok, 60_000); s.db ??= open(home); };
  s.startConsumer = async (extra) => { const c = s.consumer = s.start('consumers/index.js', extra); await s.until('the consumer', () => /connected/.test(c.log), 60_000); await sleep(150); };
  s.close = async () => {
    try { s.db?.close(); } catch { /* it is closed */ }
    for (const c of s.children) await s.kill(c);
    await broker?.close();
    if (process.env.CHECK_HOMES) for (const [i, c] of s.children.entries()) fs.writeFileSync(path.join(home, `log-${i}.txt`), c.log);
    else try { fs.rmSync(home, { recursive: true, force: true }); } catch { /* Windows holds a file a little longer. tests/ownFolder.mjs takes it away later */ }
  };
  s.out = () => { try { return fs.readFileSync(path.join(home, 'out.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)); } catch { return []; } };
  try { if (api) await s.startApi(); if (consumer) await s.startConsumer(); } catch (err) { await s.close(); throw err; }
  return s;
}
export function open(home) { const db = new Database(path.join(home, 'data/sid.db')); db.pragma('busy_timeout = 5000'); return db; }
/** Holds the writer of the database in a process of its own, so that everybody else finds it locked. */
export function lock(home, ms) {
  const code = `const D=require(${JSON.stringify(createRequire(path.join(VERSION, 'package.json')).resolve('better-sqlite3'))});const d=new D(${JSON.stringify(path.join(home, 'data/sid.db'))});d.pragma('busy_timeout=5000');d.exec('BEGIN IMMEDIATE');console.log('held');setTimeout(()=>{d.exec('COMMIT');d.close()},${ms})`;
  const c = spawn(process.execPath, ['-e', code], { stdio: ['ignore', 'pipe', 'inherit'], windowsHide: true });
  return { held: new Promise((r) => { c.stdout.once('data', r); }), over: new Promise((r) => { c.once('exit', r); }) };
}
export const rabbitctl = (...args) => spawnSync('sudo', ['rabbitmqctl', '-q', ...args], { encoding: 'utf8', timeout: 90_000 });
