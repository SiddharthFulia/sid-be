// One complete copy for a test file: an API process, the judge's process with a room without walls (room.mjs), an empty
// database and a broker in memory. Files share nothing, so `node --test` runs them side by side.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes, randomInt } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Database from 'better-sqlite3';
import { startBroker } from '../swarm/broker.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
const preload = pathToFileURL(path.join(here, 'preload.mjs')).href;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ended = (child) => !child || child.exitCode !== null || child.signalCode;
const gone = (child, how) => new Promise((r) => { if (ended(child)) { r(); return; } child.asked = true; child.once('exit', r); how(child); });
export const quit = (child) => gone(child, (c) => c.send('shutdown'));
export const kill = (child) => gone(child, (c) => c.kill('SIGKILL'));
const freePort = () => new Promise((r) => { const look = () => { const port = 10_000 + randomInt(20_000), s = net.createServer().once('error', look).listen(port, '127.0.0.1', () => s.close(() => r(port))); }; look(); });

/** env: more for both processes. judge: false starts without it. broker: false has none. */
export async function startStack({ env: more = {}, judge = true, broker = true } = {}) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'judge-test-')), port = Number(process.env.JUDGE_PORT) || await freePort(), data = path.join(cwd, 'data', 'judge');
  const stack = { cwd, port, base: `http://127.0.0.1:${port}/api/judge`, broker: broker ? await startBroker() : null, api: null, judge: null };
  // Only what is listed here reaches the processes: no real key, broker or bot.
  const env = {
    PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, TMPDIR: process.env.TMPDIR, HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE,
    PORT: String(port), NODE_ENV: 'test', CRONS: 'off', ROOMS: 'off', DOTENV_CONFIG_PATH: path.join(cwd, 'none.env'), RABBITMQ_URL: broker ? `amqp://127.0.0.1:${stack.broker.port}` : '', VAULT_JWT_SECRET: 'test-secret', GPU_WORKER_TOKEN: 'x',
    JUDGE_TEST_ROOM: path.join(here, 'room.mjs'), JUDGE_SLOTS: '2', JUDGE_FREE_MB: '0', JUDGE_OTHERS_BUSY: '100000', JUDGE_API_LAG_MS: '100000', JUDGE_FENCE_MS: '300', JUDGE_START_MS: '12000', JUDGE_BEAT_MS: '1500',
    // Windows gives a process that steps back nothing at all while the computer is full.
    ...(process.platform === 'win32' && { JUDGE_NICE: '0' }), ...more,
  };
  stack.env = env;
  const start = (file, extra = {}) => {
    const child = spawn(process.execPath, ['--import', preload, path.join(root, file)], { cwd, env: { ...env, ...extra }, stdio: ['ignore', 'pipe', 'pipe', 'ipc'], windowsHide: true });
    child.log = '';
    for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { child.log += d; });
    child.once('close', (exit, signal) => { if (!child.asked) console.log(`${file} ended by itself with ${exit ?? signal}\n${child.log.slice(-3000)}`); });
    return child;
  };
  stack.until = async (what, fn, ms = 60_000) => {
    for (const end = Date.now() + ms; ;) {
      if (stack.closed) throw new Error(`closed: ${what}`);
      try { const v = await fn(); if (v) return v; } catch { /* not yet */ }
      if (Date.now() > end) throw new Error(`timed out: ${what}\n--- api\n${stack.api?.log.slice(-1500)}\n--- judge\n${stack.judge?.log.slice(-1500)}`);
      await sleep(40);
    }
  };
  stack.startApi = async (extra) => { stack.api = start('server.js', extra); await stack.until('api', async () => (await fetch(`http://127.0.0.1:${port}/api/health`)).ok); };
  stack.startJudge = async (extra) => { stack.judge = start('workers/judge.js', extra); await stack.until('judge', () => /at work, process/.test(stack.judge.log)); await stack.until('judge at the api', async () => (await stack.person().call('GET', '/languages')).data.ready); };
  stack.trouble = (what) => fs.writeFileSync(path.join(data, 'trouble.json'), JSON.stringify(what));
  /** One question to the judge's file. */
  stack.ask = (sql, ...args) => { const db = new Database(path.join(data, 'judge.db'), { readonly: true }); try { return db.prepare(sql).all(...args); } finally { db.close(); } };
  /** Seconds that are counted for somebody today: an owner, an address or 'all'. */
  stack.seconds = (name) => { const db = new Database(path.join(cwd, 'data', 'sid.db'), { readonly: true }); try { return db.prepare("SELECT COALESCE(SUM(count), 0) AS n FROM swarm_rate WHERE bucket LIKE ?").get(`judge:s:${name}:%`).n; } finally { db.close(); } };
  stack.close = async () => {
    stack.closed = true;
    await Promise.all([kill(stack.judge), kill(stack.api)]);
    await stack.broker?.close();
    for (let i = 0; i < 20; i++) try { fs.rmSync(cwd, { recursive: true, force: true }); break; } catch { await sleep(100); }
  };

  // Every person gets a new key and address, so tests don't share limits.
  let people = 0;
  stack.person = ({ ip = `198.51.${Math.floor(++people / 250)}.${(people % 250) + 1}`, key = randomBytes(24).toString('base64url') } = {}) => {
    const headers = { origin: 'http://localhost:3170', 'x-client-key': key, 'x-real-ip': ip, 'x-player': '1', 'content-type': 'application/json' };
    const call = async (method, url, body, extra = {}) => {
      const res = await fetch(stack.base + url, { method, headers: { ...headers, ...extra }, body: body === undefined ? undefined : JSON.stringify(body) });
      return { ...await res.json(), http: res.status, headers: res.headers };
    };
    /** Everything the stream says, until it ends or stopAt(event) is true. Each event also gets `came`, the time it arrived. */
    const watch = (id, options) => { const p = listen(id, options); p.catch(() => {}); return p; };   // whoever awaits it hears of it
    const listen = async (id, { after = 0, stopAt } = {}) => {
      const res = await fetch(`${stack.base}/runs/${id}/events?after=${after}`, { headers, signal: AbortSignal.timeout(150_000) }), events = [];
      if (res.status !== 200) return Object.assign(events, { http: res.status, body: await res.json() });
      const decoder = new TextDecoder();
      let rest = '';
      for await (const chunk of res.body) {
        rest += decoder.decode(chunk, { stream: true });
        const frames = rest.split('\n\n');
        rest = frames.pop();
        for (const frame of frames) {
          const lines = frame.split('\n'), line = lines.find((l) => l.startsWith('data: '));
          if (!line) continue;
          events.push({ ...JSON.parse(line.slice(6)), seq: Number(lines.find((l) => l.startsWith('id: '))?.slice(4)) || null, came: Date.now() });
          if (stopAt?.(events.at(-1))) return Object.assign(events, { ended: false });   // leaving the loop closes the connection
        }
      }
      return Object.assign(events, { ended: true });
    };
    const post = async (order) => { const r = await call('POST', '/runs', order); assert.equal(r.http, 202, JSON.stringify(r)); return r.data; };
    return { call, watch, post, press: async (order) => watch((await post(order)).id), key, ip, headers };
  };
  await stack.startApi();
  if (judge) await stack.startJudge();
  return stack;
}
