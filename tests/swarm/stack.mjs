// One complete copy of the system for a test file: an API process and a consumer
// process on an empty database, joined by the in-memory broker, with scripted
// models. Files share nothing, so `node --test` runs them side by side.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { randomBytes, randomInt } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Database from 'better-sqlite3';
import { startBroker } from './broker.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const preload = pathToFileURL(path.join(here, 'preload.mjs')).href;

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const types = (events) => events.filter((e) => e.seq).map((e) => e.type);
const ended = (child) => child.exitCode !== null || child.signalCode;
export const quit = (child) => new Promise((r) => { if (ended(child)) return r(); child.once('exit', r); child.send('shutdown'); });
export const kill = (child) => new Promise((r) => { if (ended(child)) return r(); child.once('exit', r); child.kill('SIGKILL'); });
// A port of our own choice: one the system hands out can go to the next test file before our server has it.
const freePort = () => new Promise((r) => {
  const look = () => { const port = 10_000 + randomInt(20_000), s = net.createServer().once('error', look).listen(port, () => s.close(() => r(port))); };
  look();
});

export async function startStack() {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'swarm-test-'));
  const port = await freePort();
  const stack = { base: `http://127.0.0.1:${port}/api/swarm`, broker: await startBroker(), api: null, consumer: null, db: null };

  // Only what is listed here reaches the processes: no real key, broker or bot.
  const env = {
    PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE,
    PORT: String(port), NODE_ENV: 'development', CRONS: 'off', ROOMS: 'off', DOTENV_CONFIG_PATH: path.join(cwd, 'none.env'), RABBITMQ_URL: `amqp://127.0.0.1:${stack.broker.port}`,
    GROQ_API_KEY: 'x', CF_ACCOUNT_ID: 'x', CF_API_TOKEN: 'x', VAULT_JWT_SECRET: 'test-secret', KEEP_ALIVE_BASE: `http://127.0.0.1:${port}`,
    CLOUDINARY_CLOUD_NAME: 'test', CLOUDINARY_API_KEY: 'x', CLOUDINARY_API_SECRET: 'x',
  };
  const start = (file, extra = {}) => {
    const child = spawn(process.execPath, ['--import', preload, path.join(root, file)], { cwd, env: { ...env, ...extra }, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
    child.log = '';
    for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { child.log += d; });
    return child;
  };

  stack.until = async (what, fn, ms = 15_000) => {
    const end = Date.now() + ms;
    for (;;) {
      try { const v = await fn(); if (v) return v; } catch { /* not yet */ }
      if (Date.now() > end) throw new Error(`timed out: ${what}\n--- api\n${stack.api?.log.slice(-1500)}\n--- consumer\n${stack.consumer?.log.slice(-1500)}`);
      await sleep(60);
    }
  };
  stack.startConsumer = async (extra) => {
    stack.consumer = start('consumers/index.js', extra);
    await stack.until('consumer', () => stack.broker.consumers('agent_runs') === 1);
  };
  stack.close = async () => {
    stack.db?.close();
    await Promise.all([kill(stack.consumer), kill(stack.api)]);
    await stack.broker.close();
    fs.rmSync(cwd, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  };

  // Every person gets a new key and address, so tests don't share limits.
  let people = 0;
  stack.person = ({ ip = `198.51.${Math.floor(++people / 250)}.${(people % 250) + 1}`, key = randomBytes(24).toString('base64url'), headers = {} } = {}) => {
    const base = { 'x-workspace-key': key, 'x-real-ip': ip, ...headers };
    const call = async (method, url, body) => {
      const res = await fetch(stack.base + url, { method, headers: { 'content-type': 'application/json', ...base }, body: body && JSON.stringify(body) });
      return { ...await res.json(), status: res.status, headers: res.headers };
    };
    // Follow a run the way the browser does. Returns early when stopAt() is true.
    const watch = async (runId, { after = 0, stopAt } = {}) => {
      const res = await fetch(`${stack.base}/runs/${runId}/events?after=${after}`, { headers: base });
      assert.equal(res.status, 200);
      const events = []; let text = ''; let buffer = '';
      const decoder = new TextDecoder();
      for await (const chunk of res.body) {
        buffer += decoder.decode(chunk, { stream: true });
        const frames = buffer.split('\n\n'); buffer = frames.pop();
        for (const frame of frames) {
          const line = frame.split('\n').find((l) => l.startsWith('data:'));
          if (!line) continue;
          const e = JSON.parse(line.slice(5));
          events.push(e);
          if (e.type === 'snapshot') text = e.text;
          if (e.type === 'run.started') text = '';
          if (e.type === 'delta') { assert.ok(e.offset <= text.length, 'delta starts inside the known text'); text = text.slice(0, e.offset) + e.text; }
          if (stopAt?.(e, text)) return { events, text };
        }
      }
      return { events, text };
    };
    const say = async (text, extra = {}) => { const r = await call('POST', '/messages', { text, ...extra }); assert.equal(r.status, 202, JSON.stringify(r)); return r.data; };
    return { call, watch, say, key, ip };
  };

  stack.api = start('server.js');
  await stack.until('api', async () => (await fetch(`http://127.0.0.1:${port}/api/health`)).ok);
  await stack.startConsumer();
  stack.db = new Database(path.join(cwd, 'data/sid.db'));
  return stack;
}
