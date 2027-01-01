// The server of these tests: the real processes (API, consumer, worker of the editor) in an empty folder,
// with everything around them made up (around.mjs). A restart here does what the script and PM2 do on the
// real one, as far as Windows can: the signals come over IPC, and a kill is a kill.

import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { askToEnd, taken } from '../endItself.mjs';
import { startBroker } from '../swarm/broker.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url)), around = new URL('./around.mjs', import.meta.url).href;
export const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const FILES = { 'sid-be': 'server.js', 'sid-be-consumer': 'consumers/index.js', 'sid-be-editor': 'workers/videoEditor.js' };
const PASS = 'a password of the tests', TOKEN = 'a token of the tests';
// The tests of this folder run side by side on a PC where others need ports too: 4170 to 4174 are ours, one for each file.
const over = (child) => !child || child.exitCode !== null || child.signalCode !== null;
/** Windows lets go of the folder of a process a little after its end, on a full PC after more than ten seconds. rmSync does not try again for that one. */
export async function clear(folder) {
  for (const last = Date.now() + 60_000; ;) { try { fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5 }); return; } catch (err) { if (Date.now() > last) throw err; await sleep(200); } }
}
export const ended = (child) => (over(child) ? Promise.resolve(child?.exitCode ?? null) : new Promise((r) => { child.once('exit', (code) => r(code)); }));

export async function startSmall({ port, env: more = {}, broker: withBroker = true } = {}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'drain-test-')), hold = path.join(home, 'hold');
  fs.mkdirSync(hold); fs.mkdirSync(path.join(home, 'tmp'));
  const broker = withBroker ? await startBroker() : null;
  const env = {
    PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: path.join(home, 'tmp'), TMP: path.join(home, 'tmp'), TMPDIR: path.join(home, 'tmp'), HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE,
    DRAIN_HOME: home, PORT: String(port), NODE_ENV: 'development', DOTENV_CONFIG_PATH: path.join(home, 'none.env'), CRONS: 'off', ROOMS: 'off', EDITOR_WORKER: 'off',
    VAULT_JWT_SECRET: 'a secret of the tests', VAULT_PASSWORD: PASS, GPU_WORKER_TOKEN: TOKEN, ...(broker && { RABBITMQ_URL: `amqp://127.0.0.1:${broker.port}` }),
    GROQ_API_KEY: 'x', GEMINI_API_KEY: 'x', GEMINI_ENABLED: '1', CLOUDINARY_CLOUD_NAME: 'x', CLOUDINARY_API_KEY: 'x', CLOUDINARY_API_SECRET: 'x', COBALT_API_URL: 'https://cobalt.test',
    EDITOR_POLL_MS: '100', CARE_RESUME_MS: '200', ...more,
  };
  const S = { home, port, broker, base: `http://127.0.0.1:${port}/api`, children: {}, logs: {}, db: null, token: null };
  S.hold = (what) => fs.writeFileSync(path.join(hold, what), '');
  S.free = (what) => fs.rmSync(path.join(hold, what), { force: true });
  const lines = (file) => { try { return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; } };
  /** What went out of the house: { what: 'ffmpeg' | 'upload' | 'gemini' | ... } */
  S.out = (what) => lines(path.join(home, 'out.jsonl')).filter((l) => !what || l.what === what);
  S.log = (job) => lines(path.join(home, 'data', 'care', `${job}.jsonl`));
  S.care = (name) => { try { return JSON.parse(fs.readFileSync(path.join(home, 'data', 'care', name), 'utf8')); } catch { return null; } };
  S.writeCare = (name, value) => { fs.mkdirSync(path.join(home, 'data', 'care'), { recursive: true }); fs.writeFileSync(path.join(home, 'data', 'care', name), JSON.stringify(value)); };
  S.until = async (what, fn, ms = 20_000) => {
    const end = Date.now() + ms; let wrong = null;
    for (;;) {
      try { const v = await fn(); if (v) return v; } catch (err) { wrong = err; }
      if (Date.now() > end) throw new Error(`timed out: ${what} ${wrong?.stack ?? ''}\n${Object.entries(S.logs).map(([n, l]) => `--- ${n}\n${l.slice(-2500)}`).join('\n')}`);
      await sleep(40);
    }
  };
  S.start = async (name = 'sid-be', extra = {}) => {
    const child = spawn(process.execPath, ['--import', around, path.join(root, FILES[name])], { cwd: home, env: { ...env, ...extra }, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
    S.children[name] = child; S.logs[name] ??= '';
    for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { S.logs[name] += d; });
    if (name === 'sid-be') {
      await S.until('the API', async () => { if (over(child)) throw new Error('it ended'); return (await fetch(`${S.base}/health`)).ok; });
      S.db ??= new Database(path.join(home, 'data', 'sid.db'));
    } else await S.until(name, () => { if (over(child)) throw new Error(`it ended with ${child.exitCode ?? child.signalCode}`); return S.care(`process-${name}.json`)?.pid === child.pid; });
    return child;
  };
  S.signal = (name, signal) => { S.children[name].send({ signal }); };
  S.affected = (order) => new Promise((r) => { const child = S.children['sid-be']; child.once('message', (m) => r(m.affected)); child.send({ affected: order }); });
  /** What the script does for a restart in order: the order in a file, then the signal. */
  S.drain = (job, ms, names = Object.keys(S.children)) => { S.writeCare('restart.json', { job, mode: 'normal', at: new Date().toISOString(), until: new Date(Date.now() + ms).toISOString() }); for (const name of names) S.signal(name, 'SIGUSR2'); };
  /** As PM2: SIGINT, and the end comes by itself. */
  S.stop = async (name = 'sid-be') => { const at = Date.now(), child = S.children[name]; S.signal(name, 'SIGINT'); const code = await Promise.race([ended(child), sleep(25_000).then(() => 'late')]); return { code, ms: Date.now() - at }; };
  /** As a restart by force: nobody gets a word in. The programs of these tests are ended too. */
  S.kill = async (name = 'sid-be') => {
    const child = S.children[name]; child.kill('SIGKILL'); await ended(child);
    const left = S.out('ffmpeg').map((f) => f.pid).filter(taken);
    for (const pid of left) askToEnd(home, pid);
    // A number that is somebody else's by now stays taken, and nobody hears us there.
    for (const last = Date.now() + 3000; left.some(taken) && Date.now() < last;) await sleep(20);
  };
  S.programs = () => S.out('ffmpeg').filter((f) => taken(f.pid)).length;

  let people = 0;
  S.call = async (method, url, body, { headers = {}, signal } = {}) => {
    const form = body instanceof FormData;
    const res = await fetch(S.base + url, { method, signal, body: body === undefined ? undefined : form ? body : JSON.stringify(body), headers: { 'x-real-ip': `198.51.100.${1 + (people += 1) % 250}`, ...(body !== undefined && !form && { 'content-type': 'application/json' }), ...headers } });
    return { http: res.status, retryAfter: res.headers.get('retry-after'), ...(await res.json().catch(() => ({}))) };
  };
  S.owner = async () => { S.token ??= (await S.call('POST', '/auth/vault-login', { password: PASS })).data.token; return { headers: { authorization: `Bearer ${S.token}` } }; };
  S.worker = { headers: { authorization: `Bearer ${TOKEN}` } };
  S.work = async () => (await S.call('GET', '/admin/care/work', undefined, await S.owner())).data;
  /** Two videos of a visitor come up. */
  S.twoVideos = async () => {
    const ids = [];
    for (const name of ['a.mp4', 'b.mp4']) {
      const form = new FormData(); form.append('file', new Blob([Buffer.alloc(5000, 7)], { type: 'video/mp4' }), name);
      const r = await S.call('POST', '/combine/upload', form); if (!r.data?.uploadId) throw new Error(JSON.stringify(r));
      ids.push({ uploadId: r.data.uploadId });
    }
    return ids;
  };
  /** They are joined, as the page does it. */
  S.join = async (sources) => {
    const r = await S.call('POST', '/combine', { sources: sources ?? await S.twoVideos(), title: 'Two' });
    if (r.http !== 200) throw new Error(JSON.stringify(r));
    return r.data.jobId;
  };
  S.close = async () => {
    S.db?.close();
    for (const name of Object.keys(S.children)) if (!over(S.children[name])) await S.kill(name);
    await broker?.close();
    await clear(home);
  };
  return S;
}
export const job = () => randomBytes(6).toString('hex');
