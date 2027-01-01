// The whole app (app.js) with an empty database, and its lines, talked to over HTTP. The models of tests/ml/models are
// there besides the real ones. Every time a visitor would wait for is short here; give others with `ML_…` before the
// import, like ML_SERVER_RUN_MS. Nothing of it knows the real server.
import '../ownFolder.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const usual = {
  NODE_ENV: 'test', CRONS: 'off', ROOMS: 'off', RABBITMQ_URL: '', ML_GIVES_WAY: 'no', ML_SERVER_SLOTS: '1', ML_AHEADS: '1', VAULT_PASSWORD: 'a test password', VAULT_JWT_SECRET: 'a test session secret', GPU_WORKER_TOKEN: 'a test token',
  ML_TEST_MODELS: fileURLToPath(new URL('./models/', import.meta.url)), ML_DATA_DIR: path.resolve('data/ml'),
  ML_ALL_RUNS_PER_MINUTE: '1000', ...Object.fromEntries(['GUEST', 'ACCOUNT', 'IP'].flatMap((who) => [[`ML_${who}_RUNS_PER_MINUTE`, '1000'], [`ML_${who}_TRIES_PER_MINUTE`, '1000'], [`ML_${who}_CALLS_PER_MINUTE`, '100000'], [`ML_${who}_PIECES_PER_MINUTE`, '100000']])),
};
for (const [key, value] of Object.entries(usual)) process.env[key] ??= value;                // an empty one keeps what config.js says
// Cheap hashes, as in tests/player/stand.mjs: joining isn't what is tested here.
const { default: crypto } = await import('node:crypto');
const scrypt = crypto.scrypt;
crypto.scrypt = (password, salt, length, options, done) => scrypt(password, salt, length, { ...options, N: 16, p: 1 }, done);

/** Everything the server logged. */
export const log = [];
if (process.env.SHOW_LOG !== 'yes') for (const how of ['log', 'info', 'warn', 'error', 'debug']) console[how] = (...parts) => { log.push(parts.map((p) => (typeof p === 'string' ? p : JSON.stringify(p))).join(' ')); };

const { default: app } = await import('../../app.js');
export const { db } = await import('../../services/aiVideo/db.js');
export const ml = await import('../../services/ml/index.js');
export const { lanes } = await import('../../services/ml/line.js');
export const { tables } = await import('../../services/ml/schema.js');
export const config = await import('../../services/ml/config.js');
export const { pack, unpack } = await import('../../services/ml/pack.js');
const { closeStreams } = await import('../../controllers/ml/index.js');
const { signVaultToken } = await import('../../services/auth/vault.js');
ml.prepareMl();
const server = await new Promise((r, no) => { const s = app.listen(Number(process.env.ML_PORT) || 0, '127.0.0.1', (err) => (err ? no(new Error(err.code === 'EADDRINUSE' ? `Port ${process.env.ML_PORT} is taken. Take another one.` : err.message)) : r(s))); });
ml.startMl();
export const base = `http://127.0.0.1:${server.address().port}/api`;
// Every question to the databases that was really asked, and those that were asked with something missing or something a database doesn't know.
export const asked = new Set(), wrong = [];
for (const questions of [tables().q, tables().p]) for (const [name, statement] of Object.entries(questions)) for (const how of ['run', 'get', 'all']) {
  const real = statement[how];
  statement[how] = function ask(...given) { asked.add(name); try { return real.apply(this, given); } catch (err) { if (!/^SQLITE/.test(err.code ?? '')) wrong.push(`${name}: ${err.message}`); throw err; } };
}
export async function close() { if (wrong.length) { process.exitCode = 1; process.stdout.write(`# not ok: questions asked wrongly: ${[...new Set(wrong)].join('; ')}\n`); } closeStreams(); await ml.stopMl(); server.closeAllConnections(); server.close(); setTimeout(() => process.exit(), 300).unref(); }

const files = (folder = config.DATA_DIR) => fs.readdirSync(folder, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name));
/** How much there is in data/ml of one id, or of everybody: lines of private.db and files. */
export const remains = (id = '') => ['rows', 'events', 'results', 'inputs', 'keeps'].reduce((n, t) => n + tables().own.prepare(`SELECT COUNT(*) FROM ${t} WHERE id LIKE ? || '%'`).pluck().get(id), files().filter((f) => path.dirname(f) !== config.DATA_DIR && path.basename(f).startsWith(id)).length);
/** The files of data/ml, private.db and its log among them, in which these bytes lie. */
export const lieIn = (bytes) => files().filter((f) => { try { return fs.readFileSync(f).includes(bytes); } catch { return false; } }).map((f) => path.relative(config.DATA_DIR, f));

export const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
/** Waits for the thing itself: how long it takes says more about the computer than about the server. */
export async function until(what, test, ms = 60_000) {
  for (const end = performance.now() + ms; ;) { const v = await test(); if (v) return v; if (performance.now() > end) throw new Error(`timed out: ${what}\n${log.slice(-10).join('\n')}`); await sleep(15); }
}
export const PAGE = 'http://localhost:3170', PASS = 'quiet otters swim';
let people = 0;
const newKey = () => crypto.randomBytes(24).toString('hex');
export const address = () => { people += 1; return `10.9.${people >> 8}.${people & 255}`; };
export const bytes = (head, X, y) => pack({ n: X.length / (head.d ?? head.columns.length), ...head }, X, y);
export const sumOf = (buf) => zlib.crc32(buf).toString(16).padStart(8, '0');

/** Somebody at a browser of their own, with a key and a cookie jar. */
export function browser(more = {}) {
  const me = { base, cookie: null, key: newKey(), from: address(), ...more };
  me.ask = async (method, url, body, { headers = {}, origin = PAGE, signal } = {}) => {
    const raw = Buffer.isBuffer(body);
    const all = { origin, 'x-real-ip': me.from, ...(method === 'GET' ? {} : { 'content-type': raw ? 'application/octet-stream' : 'application/json', 'x-player': '1' }), ...(me.cookie ? { cookie: `sid_player=${me.cookie}` } : {}), 'x-client-key': me.key, ...headers };
    for (const name of Object.keys(all)) if (all[name] === null) delete all[name];
    const res = await fetch(me.base + url, { method, headers: all, body: raw ? body : body === undefined ? undefined : JSON.stringify(body), signal }).catch((err) => { throw new Error(`${method} ${url}: ${err.cause?.code ?? err.cause?.message ?? err.message}`); });
    const [, token, age] = /^sid_player=([^;]*); Max-Age=(\d+)/.exec(res.headers.get('set-cookie') ?? '') ?? [];
    if (age !== undefined) me.cookie = age === '0' ? null : token;
    const buf = Buffer.from(await res.arrayBuffer()), text = buf.toString('utf8');
    let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ }
    return { http: res.status, headers: res.headers, buf, text, ...json };
  };
  me.get = (url, opts) => me.ask('GET', `/ml${url}`, undefined, opts);
  me.post = (url, body = {}, opts) => me.ask('POST', `/ml${url}`, body, opts);
  me.patch = (url, body, opts) => me.ask('PATCH', `/ml${url}`, body, opts);
  me.put = (url, body, opts) => me.ask('PUT', `/ml${url}`, body, opts);
  me.del = (url, opts) => me.ask('DELETE', `/ml${url}`, undefined, opts);
  /** Orders a run and gives it, or fails with what the server said. */
  me.order = async (order) => { const a = await me.post('/runs', { where: 'server', data: null, ...order }); if (a.http !== 202) throw new Error(a.text); return a.data.run; };
  me.slow = (params = {}, more) => me.order({ model: 'test-slow', params, ...more });
  me.run = async (id) => { const a = await me.get(`/runs/${id}`); return a.data?.run ?? null; };
  me.ends = async (id, ms) => { let r = null; try { return await until('the end of a run', async () => { r = await me.run(id); return r?.finishedAt ? r : null; }, ms); } catch (err) { throw new Error(`it is ${r?.status} ${r?.why ?? ''}, position ${r?.position}, step ${r?.step}\n${err.message}`); } };
  me.runs = (id, ms) => until(`a run works`, async () => { const r = await me.run(id); if (r?.finishedAt) throw new Error(`over already: ${r.status} ${r.code}`); return r?.status === 'running' && r.step > 0 ? r : null; }, ms);
  me.save = async (name = 'Mine', X = Float64Array.from({ length: 60 }, (_, i) => i % 7), columns = [{ name: 'a', kind: 'number' }, { name: 'b', kind: 'number' }, { name: 'c', kind: 'number' }]) => {
    const a = await me.post('/datasets', bytes({ columns, name, source: 'made' }, X)); if (a.http !== 201) throw new Error(a.text); return a.data.dataset;
  };
  me.join = async (id) => { const a = await me.ask('POST', '/player/join', { id, name: 'Ada', password: PASS }); if (a.http !== 201) throw new Error(a.text); return a; };
  me.login = (id) => me.ask('POST', '/player/login', { id, password: PASS });
  me.listen = (id, after = 0, opts) => listen(me, id, after, opts);
  return me;
}
/** Reads the events of a run: { events, ended, close() }. */
export function listen(me, id, after = 0, { onEvent = () => {} } = {}) {
  const stop = new AbortController(), out = { events: [], ended: false, http: null, close: () => stop.abort() };
  out.done = (async () => {
    const res = await fetch(`${me.base}/ml/runs/${id}/events?after=${after}`, { headers: { origin: PAGE, 'x-real-ip': me.from, 'x-client-key': me.key, ...(me.cookie ? { cookie: `sid_player=${me.cookie}` } : {}) }, signal: stop.signal });
    out.http = res.status;
    if (res.status !== 200) { out.text = await res.text(); return; }
    let text = '';
    for await (const part of res.body) {
      text += Buffer.from(part).toString('utf8');
      for (let at; (at = text.indexOf('\n\n')) >= 0; text = text.slice(at + 2)) {
        const data = /^data: (.*)$/m.exec(text.slice(0, at))?.[1];
        if (data) { const event = JSON.parse(data); out.events.push(event); onEvent(event); }
      }
    }
  })().catch((err) => { if (!stop.signal.aborted) out.error = err; }).finally(() => { out.ended = true; });
  out.of = (type) => out.events.filter((e) => e.type === `run.${type}`);
  return out;
}
/** Another server in a process of its own, which may die. folder: that of one before, to go on with its files. */
export async function second({ folder = fs.mkdtempSync(path.join(os.tmpdir(), 'sid-be-test-')), env = {} } = {}) {
  const child = spawn(process.execPath, [fileURLToPath(new URL('./server.mjs', import.meta.url)), folder], { env: { ...process.env, ...env, ML_DATA_DIR: path.join(folder, 'data', 'ml') }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  const out = { folder, said: '', child: null }, asked = [];
  for (const from of [child.stdout, child.stderr]) from.on('data', (t) => { out.said += t; });
  const ready = new Promise((resolve, reject) => { child.on('message', (m) => { if (m.base) resolve(m.base); else asked.shift()?.(m); }); child.once('exit', () => reject(new Error(out.said))); });
  out.base = await ready;
  /** Runs `return …` in there, with { db, lanes, ml, tables, window }. */
  out.in = (code) => new Promise((r) => { asked.push((m) => r(m.value)); child.send({ code }); });
  out.child = () => until('a child works there', () => out.in('return lanes.server.jobs[0]?.hand?.pid'));
  const gone = new Promise((r) => { child.once('exit', r); });
  out.kill = () => { child.kill('SIGKILL'); return gone; };
  out.stop = () => { child.send({ stop: true }); return gone; };
  process.once('exit', () => child.kill('SIGKILL'));
  return out;
}
/** The PC with the graphics card. */
export const worker = (token = process.env.GPU_WORKER_TOKEN, workerId = 'the-pc', to = base) => {
  const ask = async (method, url, body) => {
    const res = await fetch(`${to}/gpu-worker${url}`, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }), 'x-worker-id': workerId }, body: body && JSON.stringify({ workerId, ...body }) });
    const buf = Buffer.from(await res.arrayBuffer()); let json = null; try { json = JSON.parse(buf); } catch { /* bytes */ }
    return { http: res.status, headers: res.headers, buf, ...json };
  };
  return {
    workerId, get: (url) => ask('GET', url), post: (url, body = {}) => ask('POST', url, body),
    beat: (more = {}) => ask('POST', '/ml-beat', { temperature: 50, memoryFree: 20e9, memoryTotal: 24e9, busy: null, models: null, ...more }),
  };
};
export const vault = () => ({ headers: { authorization: `Bearer ${signVaultToken()}` } });
