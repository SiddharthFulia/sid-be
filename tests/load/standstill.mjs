// How long does the API hold its event loop, and where in the code? While it does, nobody else gets an answer.
//
//   node tests/load/standstill.mjs                     everything, with a full database (about 3 minutes)
//   node tests/load/standstill.mjs city admin/db       only the routes with one of these words in them
//     --full=0.2      a fifth of the rows          --rounds=3    how often each is asked
//     --root=<path>   another copy of the server   --data=<path> a folder full.mjs has filled already; it is copied first
//     --keep=<file>   the answers, to compare two copies of the server (answers.mjs)
//     --json=<file>   the whole result             --over=5      from how many ms on a standstill is told
//
// It starts the whole server in a folder of its own, asks every route of the catalog one after the other at an ordinary and
// at the largest size (calls.mjs), and then eight at once. The least of the rounds counts, so that a busy computer, which
// takes a core away now and then, is not taken for a slow route. Nothing leaves this computer (inside.mjs).

import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import zlib from 'node:zlib';
import { calm } from './answers.mjs';
import { CALLS, LEFT_OUT, ML } from './calls.mjs';
import { KEY, QR_KEY, SECRETS, TOOLBOX_KEY } from './who.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const run = (args, more) => new Promise((done, fail) => { const p = spawn(process.execPath, args, { stdio: ['ignore', 'inherit', 'inherit'], ...more }); p.on('exit', (code) => (code ? fail(new Error(`${args[0]} ended with ${code}`)) : done())); });
const freePort = () => new Promise((done) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });

export async function start({ root = path.resolve(HERE, '../..'), full = 1, data = null, over = 5, log = false } = {}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'sid-be-load-'));
  if (data) fs.cpSync(data, home, { recursive: true });
  else await run([path.join(HERE, 'full.mjs')], { cwd: home, env: { ...process.env, FULL: String(full) } });
  const films = (name) => fs.readdirSync(path.join(home, 'data', name)).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(home, 'data', name, f), 'utf8'))).filter((f) => !f.vault).map((f) => f.id);
  const has = { ...JSON.parse(fs.readFileSync(path.join(home, 'made.json'), 'utf8')), edit: films('edit-library'), realism: films('realism-library') };
  const port = await freePort(), made = pathToFileURL(path.join(HERE, 'inside.mjs')).href;
  // CORES=0,1 (Linux): the server on these two, as on the live machine. Start this one with taskset on the others.
  const words = ['--import', made, path.resolve(root, 'server.js')], [file, args] = process.env.CORES ? ['taskset', ['-c', process.env.CORES, process.execPath, ...words]] : [process.execPath, words];
  const child = spawn(file, args, {
    cwd: home, stdio: ['ignore', log ? 'inherit' : 'ignore', 'pipe', 'ipc'],
    env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: os.tmpdir(), HOME: os.homedir(), DOTENV_CONFIG_PATH: 'none.env', PORT: String(port), NODE_ENV: 'development', CRONS: 'off', ROOMS: 'off', COPIES: 'off', GROQ_API_KEY: 'made-up', NASA_API_KEY: 'made-up', CF_ACCOUNT_ID: 'made-up', CF_API_TOKEN: 'made-up', GOOGLE_TTS_KEY: 'made-up', HF_TOKEN: 'made-up', CLOUDINARY_CLOUD_NAME: 'test', CLOUDINARY_API_KEY: 'made-up', CLOUDINARY_API_SECRET: 'made-up', FFMPEG_PATH: process.execPath, FFPROBE_PATH: process.execPath, ...SECRETS, ...(process.env.OUTSIDE && { OUTSIDE: process.env.OUTSIDE }), ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('MALLOC_'))) },
  });
  let wrong = ''; child.stderr.on('data', (d) => { wrong = (wrong + d).slice(-4000); });
  const tell = (m, until) => new Promise((done, fail) => {
    const hear = (said) => { if (said.did === until) { child.off('message', hear); child.off('exit', gone); done(said); } };
    const gone = (code) => fail(new Error(`the server ended (${code}): ${wrong}`));
    child.on('message', hear); child.once('exit', gone); child.send(m);
  });
  const agent = new http.Agent({ keepAlive: true, maxSockets: 64 });
  const catalog = new Map((await catalogOf(root)).map((e) => [`${e.method} ${e.endpoint}`, e]));
  const server = { home, port, child, agent, catalog, has, cookie: '', vault: '', over, tell, wrong: () => wrong };
  for (let i = 0; ; i++) {
    const up = await ask(server, { method: 'GET', path: '/api/health' }).catch(() => null);
    if (up?.status === 200) break;
    if (i > 300 || child.exitCode !== null) throw new Error(`the server did not start: ${wrong}`);
    await new Promise((r) => setTimeout(r, 100));
  }
  server.vault = JSON.parse((await ask(server, { method: 'POST', path: '/api/auth/vault-login', json: { password: SECRETS.VAULT_PASSWORD } })).text).data?.token ?? '';
  const joined = await ask(server, { method: 'POST', path: '/api/player/join', json: { id: 'standstill', name: 'Ada', password: 'a long enough password' } });
  server.cookie = (joined.headers['set-cookie']?.[0] ?? '').split(';')[0];
  return server;
}

export async function stop(server) {
  const gone = new Promise((r) => { server.child.once('exit', r); });
  if (server.child.exitCode === null) server.child.send({ do: 'end' });
  const code = await Promise.race([gone, new Promise((r) => { setTimeout(r, 15_000, 'late'); })]);
  if (code === 'late') { server.child.kill('SIGKILL'); await gone; }
  server.agent.destroy();
  try { fs.rmSync(server.home, { recursive: true, force: true }); } catch { /* Windows holds a database for a moment */ }
  return code;
}

async function catalogOf(root) {
  const at = process.cwd(), home = fs.mkdtempSync(path.join(os.tmpdir(), 'sid-be-list-'));
  const code = `process.env.DOTENV_CONFIG_PATH='none.env';const {API_CATALOG}=await import(${JSON.stringify(pathToFileURL(path.resolve(root, 'services/apiCatalog/index.js')).href)});process.send(API_CATALOG.map(({method,endpoint,who,example_url})=>({method,endpoint,who,example_url})),()=>process.exit());`;
  const list = await new Promise((done, fail) => { const p = spawn(process.execPath, ['--input-type=module', '-e', code], { cwd: home, stdio: ['ignore', 'ignore', 'inherit', 'ipc'] }); p.once('message', done); p.once('exit', () => fail(new Error('no catalog'))); });
  process.chdir(at);
  try { fs.rmSync(home, { recursive: true, force: true }); } catch { /* as above */ }
  return list;
}

let address = 0;
// A stream has no end, or one that takes a while. It is read until `stream` stands in it, or until it has been silent for
// half a second, and for 10 s at most. (Cut 300 ms after its headers, it was sometimes empty and sometimes not.)
const SILENT = 500, STREAM = 10_000;
/** One request. Each comes from an address of its own, so that no limit of an address is in the way. */
export async function ask(server, { method, path: where, json, body, form, type, headers = {}, call, stream, who }) {
  let bytes = body ?? null, kind = type;
  if (json !== undefined) { bytes = Buffer.from(JSON.stringify(json)); kind = 'application/json'; }
  if (form) { const made = new Response(form()); bytes = Buffer.from(await made.arrayBuffer()); kind = made.headers.get('content-type'); }
  address += 1;
  const all = {
    'x-real-ip': `10.${(address >> 16) & 255}.${(address >> 8) & 255}.${address & 255}`, 'x-client-key': KEY, 'x-workspace-key': KEY, 'x-toolbox-key': TOOLBOX_KEY, 'x-qr-owner': QR_KEY, 'accept-encoding': 'gzip',
    ...(/^\/api\/(player|ml|algo|judge)/.test(where) ? { origin: 'http://localhost:3170', 'x-player': '1', cookie: server.cookie } : {}),
    ...(who === 'vault' ? { authorization: `Bearer ${server.vault}` } : who === 'worker' ? { authorization: `Bearer ${SECRETS.GPU_WORKER_TOKEN}` } : {}),
    ...(bytes ? { 'content-type': kind, 'content-length': bytes.length } : method !== 'GET' ? { 'content-type': 'application/json', 'content-length': 0 } : {}),
    ...(call !== undefined ? { 'x-call': String(call) } : {}), ...headers,
  };
  return new Promise((done, fail) => {
    const from = performance.now();
    const req = http.request({ host: '127.0.0.1', port: server.port, method, path: where, agent: server.agent, headers: all }, (res) => {
      const parts = []; let over, quiet;
      res.on('data', (d) => {
        parts.push(d); if (!stream) return;
        clearTimeout(quiet);
        if (stream === true) quiet = setTimeout(cut, SILENT); else if (Buffer.concat(parts).includes(stream)) cut();
      });
      const end = () => { clearTimeout(over); clearTimeout(quiet); const raw = Buffer.concat(parts); done({ status: res.statusCode, headers: res.headers, raw, ms: performance.now() - from, get text() { return raw.toString(); } }); };
      res.on('end', end); res.on('error', fail); res.on('aborted', end);
      const cut = () => { res.destroy(); end(); };
      if (stream) over = setTimeout(cut, STREAM);
    });
    req.on('error', fail);
    req.setTimeout(60_000, () => req.destroy(new Error(`no answer to ${method} ${where}`)));
    req.end(bytes ?? undefined);
  });
}

/** All requests of one round, in the order of calls.mjs. */
export function requests(server, k, words = []) {
  const all = [];
  for (const [at, make] of Object.entries(CALLS)) {
    if (words.length && !words.some((w) => at.includes(w))) continue;
    const entry = server.catalog.get(at);
    if (!entry) continue;
    const method = at.split(' ')[0];
    all.push({ at, make: () => make(k, server.has).map((r, i) => ({ at, name: `${at} ${r.size ?? 'ordinary'}${i}`, size: r.size ?? 'ordinary', method, who: entry.who, ...r, path: (r.path ?? entry.example_url) + (r.query ? `${(r.path ?? entry.example_url).includes('?') ? '&' : '?'}${r.query}` : '') })) });
  }
  return all;
}

export const notInside = (server) => [...server.catalog.keys()].filter((at) => !(at in CALLS) && !(at in LEFT_OUT) && !ML.test(at));
export const notThere = (server) => [...Object.keys(CALLS), ...Object.keys(LEFT_OUT)].filter((at) => !server.catalog.has(at));

/** Asks everything `rounds` times, one after the other. What can be deleted only once is something else in each round, so who asks again says `from` which. Answers a Map: name of the call → { at, size, status, rounds: [{ ms, where }] }. */
export async function measure(server, { rounds = 3, from = 0, words = [], keep = null, before } = {}) {
  const found = new Map();
  for (let k = from; k < from + rounds; k++) {
    const numbers = new Map(); let no = 0;
    await before?.(k);
    await server.tell({ do: 'start', over: server.over }, 'start');
    for (const { make } of requests(server, k, words)) for (const r of make()) {
      const call = `${k}-${no++}`;
      numbers.set(call, r.name);
      const got = await ask(server, { ...r, call }).catch((err) => ({ status: 0, text: err.message, raw: Buffer.alloc(0), headers: {}, ms: 0 }));
      const cookie = r.at.includes('/api/player/') && !r.headers?.cookie && /^sid_player=[^;]{20,}/.exec(got.headers['set-cookie']?.[0] ?? '');
      if (cookie) [server.cookie] = cookie;
      if (r.keep) { try { const d = JSON.parse(got.text); server.has[r.keep] = d.sessionId ?? d.data?.media?.id ?? d.data?.media?.mediaId; } catch { /* told by the status */ } }
      if (!found.has(r.name)) found.set(r.name, { at: r.at, size: r.size, path: r.path, status: [], rounds: [], answer: [] });
      const line = found.get(r.name);
      line.status[k] = got.status; line.rounds[k] ??= { ms: 0, where: '' }; line.took = Math.min(line.took ?? Infinity, got.ms);
      if (server.talk && got.ms > 3000) console.error(`  ${(got.ms / 1000).toFixed(1)} s for the answer to ${r.name}`);
      if (got.status >= 400 || got.status === 0) line.said = got.text.slice(0, 160);
      keep?.(k, r, got);
      // What is written after the answer belongs to this call too.
      await new Promise((ready) => { setTimeout(ready, 2); });
    }
    if (server.talk) console.error(`round ${k - from + 1} of ${rounds}: ${no} requests`);
    await new Promise((r) => { setTimeout(r, 300); });
    const { turns, memory } = await server.tell({ do: 'stop' }, 'stop');
    server.memory = Math.max(server.memory ?? 0, memory);
    for (const t of turns) for (const c of t.calls) {
      const line = found.get(numbers.get(c));
      if (line && t.ms > line.rounds[k].ms) line.rounds[k] = { ms: t.ms, where: t.where, also: t.also };
    }
  }
  for (const line of found.values()) line.least = line.rounds.reduce((a, b) => (b.ms < a.ms ? b : a));
  return found;
}

/** Eight visitors at once, who ask for something else each. Answers the turns that were too long. */
export async function together(server, { words = [], many = 8 } = {}) {
  const all = requests(server, 7, words).flatMap(({ make }) => make()).filter((r) => !r.stream);
  const order = all.map((r, i) => [crypto.createHash('md5').update(`${i}`).digest('hex'), r]).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, r]) => r);
  const numbers = new Map(); let no = 0;
  await server.tell({ do: 'start', over: server.over }, 'start');
  await Promise.all(Array.from({ length: many }, async () => {
    while (no < order.length) { const r = order[no], call = `t-${no++}`; numbers.set(call, r.name); await ask(server, { ...r, call }).catch(() => null); }
  }));
  const { turns } = await server.tell({ do: 'stop' }, 'stop');
  return turns.map((t) => ({ ...t, calls: t.calls.map((c) => numbers.get(c)) })).sort((a, b) => b.ms - a.ms);
}

// ── From the command line ───────────────────────────────────────
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const given = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, ...v] = a.slice(2).split('='); return [k, v.join('=') || true]; }));
  const words = process.argv.slice(2).filter((a) => !a.startsWith('--')), over = Number(given.over ?? 5);
  const server = await start({ root: given.root && path.resolve(given.root), full: Number(given.full ?? 1), data: given.data && path.resolve(given.data), over, log: !!given.log });
  server.talk = true;
  const answers = {};
  const keep = given.keep ? (k, r, got) => {
    const raw = got.headers['content-encoding'] === 'gzip' && got.raw.length ? zlib.gunzipSync(got.raw) : got.raw, text = /json|text/.test(got.headers['content-type'] ?? '') ? calm(raw.toString()) : null;
    answers[`${k} ${r.name}`] = { path: r.path, status: got.status, headers: got.headers, hash: crypto.createHash('sha256').update(text ?? raw).digest('hex'), text: text?.length < 4_000_000 ? text : null };
  } : null;
  const found = [...(await measure(server, { rounds: Number(given.rounds ?? 3), words, keep })).entries()].sort(([, a], [, b]) => b.least.ms - a.least.ms);
  console.log(`\n${'ms'.padStart(8)}  ${'all rounds'.padEnd(24)} ${'route'.padEnd(64)} status  where`);
  for (const [name, l] of found) if (l.least.ms > over) console.log(`${l.least.ms.toFixed(1).padStart(8)}  ${l.rounds.map((r) => r.ms.toFixed(0)).join(' ').padEnd(24)} ${name.slice(0, 64).padEnd(64)} ${l.status[0]}  ${l.least.where}`);
  console.log(`\n${found.length} requests to ${new Set(found.map(([, l]) => l.at)).size} routes, ${found.filter(([, l]) => l.least.ms > over).length} hold the loop for more than ${over} ms`);
  if (given.status) for (const [name, l] of found) if (l.status.some((s) => s >= 400 || !s)) console.log(`  ${l.status.join(' ')} ${name}  ${l.said}`);
  const turns = given.alone ? [] : await together(server, { words });
  if (turns.length) { console.log('\nEight at once, the longest:'); for (const t of turns.slice(0, 15)) console.log(`${t.ms.toFixed(1).padStart(8)}  ${t.where}  (${t.calls.slice(0, 4).join(', ')}${t.calls.length > 4 ? ', …' : ''})`); }
  const missing = notInside(server); if (missing.length) console.log(`\nnot in calls.mjs: ${missing.join(', ')}`);
  const old = notThere(server); if (old.length) console.log(`not in the catalog: ${old.join(', ')}`);
  if (given.json) fs.writeFileSync(given.json, JSON.stringify({ found: Object.fromEntries(found), turns: turns.slice(0, 60), memory: server.memory }, null, 1));
  if (given.keep) fs.writeFileSync(given.keep, JSON.stringify(answers));
  console.log(`\nmemory ${Math.round(server.memory / 1048576)} MB, ended with ${await stop(server)}`);
  process.exit();
}
