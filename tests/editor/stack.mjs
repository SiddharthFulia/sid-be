// The real thing for a test file: an API process and a worker process on an empty
// database and folder, talked to over HTTP. Files share nothing, so `node --test`
// runs them side by side.

import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Database from 'better-sqlite3';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const preload = pathToFileURL(path.join(here, 'preload.mjs')).href;

export const CHUNK = 64 * 1024;
export const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
export const sha = (b) => createHash('sha256').update(b).digest('hex');
const ended = (child) => !child || child.exitCode !== null || child.signalCode;
export const quit = (child) => new Promise((r) => { if (ended(child)) return r(); child.once('exit', r); child.send('shutdown'); });
export const kill = (child) => new Promise((r) => { if (ended(child)) return r(); child.once('exit', r); child.kill('SIGKILL'); });
// A port of our own choice: one the system hands out can go to the next test file before our server has it.
const freePort = () => new Promise((r) => {
  const look = () => { const port = 10_000 + randomInt(20_000), s = net.createServer().once('error', look).listen(port, () => s.close(() => r(port))); };
  look();
});

/** `preload`: more modules to load before the server and the worker. The rest of the settings are environment variables. */
export async function startStack({ preload: more = [], ...settings } = {}) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'editor-test-'));
  const port = await freePort();
  const stack = { cwd, port, root: `http://127.0.0.1:${port}`, base: `http://127.0.0.1:${port}/api/editor`, api: null, worker: null, db: null };
  // Only what is listed here reaches the processes.
  const env = {
    PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE, FFMPEG_PATH: process.env.FFMPEG_PATH, FFPROBE_PATH: process.env.FFPROBE_PATH,
    PORT: String(port), NODE_ENV: 'development', CRONS: 'off', ROOMS: 'off', DOTENV_CONFIG_PATH: path.join(cwd, 'none.env'), VAULT_JWT_SECRET: 'test-secret',
    EDITOR_WORKER: 'off', EDITOR_CHUNK_KB: String(CHUNK / 1024), EDITOR_POLL_MS: '100', TEST_FREE_BYTES: String(500 * 1024 ** 3), ...settings,
  };
  for (const key of Object.keys(env)) if (env[key] === undefined) delete env[key];
  const start = (file, extra) => {
    const child = spawn(process.execPath, [...[preload, ...more].flatMap((url) => ['--import', url]), path.join(root, file)], { cwd, env: { ...env, ...extra }, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
    child.log = '';
    for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { child.log += d; });
    return child;
  };
  stack.until = async (what, fn, ms = 30_000) => {
    const end = Date.now() + ms; let wrong; let pause = 60;
    for (;;) {
      try { const v = await fn(); if (v) return v; } catch (err) { wrong = err; }
      if (Date.now() > end) throw new Error(`timed out: ${what} ${wrong?.message || ''}\n--- api\n${stack.api?.log.slice(-1500)}\n--- worker\n${stack.worker?.log.slice(-2500)}`);
      await sleep(pause); pause = Math.min(900, pause * 1.3); // a long wait must not use up the requests per minute
    }
  };
  stack.startApi = async (extra) => {
    stack.api = start('server.js', extra);
    await stack.until('api', async () => (await fetch(`${stack.root}/api/health`)).ok);
    stack.db ||= new Database(path.join(cwd, 'data', 'sid.db'));
  };
  stack.startWorker = async (extra) => { stack.worker = start('workers/videoEditor.js', extra); await stack.until('worker', () => /worker ready/.test(stack.worker.log)); };
  stack.row = (table, id) => stack.db.prepare(`SELECT * FROM editor_${table} WHERE ${{ media: 'mediaId', projects: 'projectId', renders: 'renderId' }[table]} = ?`).get(id);
  stack.folder = (kind, id) => path.join(cwd, 'data', 'editor', kind, id);
  stack.close = async () => {
    stack.db?.close();
    await Promise.all([kill(stack.worker), kill(stack.api)]);
    fs.rmSync(cwd, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 });
  };

  // Every person gets a new key and address, so tests don't share limits.
  let people = 0;
  stack.person = ({ ip = `198.51.${Math.floor(++people / 250)}.${(people % 250) + 1}`, key = randomBytes(24).toString('base64url') } = {}) => {
    const me = { ip, key };
    me.call = async (method, url, body, headers = {}) => {
      const raw = Buffer.isBuffer(body);
      // Making a clip blocks this process. The server may have closed the idle
      // connection meanwhile, and a request at once would still go out on it.
      await sleep(5);
      const res = await fetch(stack.base + url, { method, headers: { 'x-workspace-key': key, 'x-real-ip': ip, ...(raw || body === undefined ? {} : { 'content-type': 'application/json' }), ...headers }, body: raw ? body : body === undefined ? undefined : JSON.stringify(body) });
      const text = await res.text(); let json; try { json = JSON.parse(text); } catch { json = { text }; }
      return { ...json, http: res.status, headers: res.headers };
    };
    me.begin = (buf, more = {}) => me.call('POST', '/media', { name: 'clip.mp4', bytes: buf.length, type: 'video/mp4', ...more });
    me.chunk = (id, buf, i, headers = {}) => { const part = Buffer.from(buf.subarray(i * CHUNK, (i + 1) * CHUNK)); return me.call('PUT', `/media/${id}/chunks/${i}`, part, { 'content-type': 'application/octet-stream', 'x-chunk-sha256': sha(part), ...headers }); };
    me.settled = (id) => stack.until(`file ${id}`, async () => { const m = await me.call('GET', `/media/${id}`); return m.http !== 200 || ['ready', 'failed'].includes(m.data.status) ? m : null; });
    /** A whole upload. The answer is the finished media, or the first refusal. */
    me.upload = async (file, more) => {
      const buf = Buffer.isBuffer(file) ? file : fs.readFileSync(file);
      const s = await me.begin(buf, more); if (!s.data) return s;
      for (let i = 0; i < Math.ceil(buf.length / CHUNK); i += 1) if (!s.data.received.includes(i)) { const r = await me.chunk(s.data.media.id, buf, i); if (r.http !== 200) return r; }
      const done = await me.call('POST', `/media/${s.data.media.id}/complete`); if (done.http !== 200) return done;
      return me.settled(s.data.media.id);
    };
    me.save = async (doc, title = 'Test') => { const r = await me.call('POST', '/projects', { title, doc }); if (r.http !== 201) throw new Error(`${r.http} ${r.message} ${JSON.stringify(r.data)}`); return r.data; };
    me.finished = (id, ms = 90_000) => stack.until(`export ${id}`, async () => { const r = await me.call('GET', `/renders/${id}`); return ['done', 'failed', 'stopped'].includes(r.data.status) ? r.data : null; }, ms);
    return me;
  };

  await stack.startApi();
  if (settings.worker !== false) await stack.startWorker();
  return stack;
}

export const errorOf = (r) => [r.http, r.code];
