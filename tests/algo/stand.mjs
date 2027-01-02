// The whole app (app.js) with empty databases, talked to over HTTP. The questions are those of the real list. The clock
// and the free disk are ours, also in the thread that writes: it gets every time from here.
import '../ownFolder.mjs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const GB = 1024 ** 3, MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
export const disk = { free: 500 * GB };
fs.statfsSync = () => ({ bavail: disk.free, bsize: 1 });
const real = Date.now.bind(Date);
export const clock = { ahead: 0 };
Date.now = () => real() + clock.ahead;
export const later = (ms) => { clock.ahead += ms; };

const scrypt = crypto.scrypt;
crypto.scrypt = (password, salt, length, options, done) => scrypt(password, salt, length, { ...options, N: 16, p: 1 }, done);
const usual = { NODE_ENV: 'test', CRONS: 'off', ROOMS: 'off', RABBITMQ_URL: '', GROQ_API_KEY: 'nobody', VAULT_PASSWORD: 'a test password', VAULT_JWT_SECRET: 'a test session secret', ALGO_IP_CALLS_PER_MINUTE: '1000000', ALGO_IP_WRITES_PER_MINUTE: '1000000' };
for (const [key, value] of Object.entries(usual)) process.env[key] ??= value;

/** Everything the server logged. */
export const log = [];
if (process.env.SHOW_LOG !== 'yes') for (const how of ['log', 'info', 'warn', 'error', 'debug']) console[how] = (...parts) => { log.push(parts.map((p) => (typeof p === 'string' ? p : JSON.stringify(p))).join(' ')); };

const { default: app } = await import('../../app.js');
export const { db: accounts } = await import('../../services/aiVideo/db.js');
export const algo = await import('../../services/algo/index.js');
export const store = await import('../../services/algo/store.js');
export const config = await import('../../services/algo/config.js');
export const { questions } = await import('../../services/algo/list.js');
export const { keep } = await import('../../services/algo/fromJudge.js');
const { openToRead } = await import('../../services/algo/file.js');
const { signVaultToken } = await import('../../services/auth/vault.js');
await store.ready();
const server = await new Promise((r, no) => { const s = app.listen(Number(process.env.ALGO_PORT) || 0, '127.0.0.1', (err) => (err ? no(err) : r(s))); });
export const base = `http://127.0.0.1:${server.address().port}/api`;
export const SLUGS = [...questions().keys()];

let file = null;
/** Looks into data/algo/algo.db, on a connection of its own. */
export const look = (sql, ...given) => { file ??= openToRead(); return file.prepare(sql).all(...given); };
export const one = (sql, ...given) => Object.values(look(sql, ...given)[0])[0];
export async function close() { file?.close(); server.closeAllConnections(); server.close(); await algo.stopAlgo(); setTimeout(() => process.exit(), 200).unref(); }
export const unlook = () => { file?.close(); file = null; };
/** The files of data/algo in which these words lie. What is in the -shm are only numbers, and Windows keeps others out of it. */
export const lieIn = (words) => fs.readdirSync(config.DATA_DIR, { withFileTypes: true }).filter((f) => f.isFile() && !f.name.endsWith('-shm') && fs.readFileSync(path.join(config.DATA_DIR, f.name)).includes(words)).map((f) => f.name);

/**
 * Counts everything anew and compares it with the numbers that are kept: [] when they are the same. However a number
 * came to be wrong, this finds it.
 */
export function wrongNumbers() {
  const same = (name, a, b) => (JSON.stringify(a) === JSON.stringify(b) ? [] : [`${name}: ${JSON.stringify(a).slice(0, 300)} is kept, ${JSON.stringify(b).slice(0, 300)} is there`]);
  const solved = 'solved IS NOT NULL AND counted > 0', since = config.dayNo(Date.now()) - config.LIMITS.countDays;       // older days are gone
  return [
    ...same('questions', look('SELECT id, stars, solved, tried, done FROM algo_questions WHERE stars + solved + tried + done > 0 ORDER BY id'),
      look(`SELECT question AS id, COUNT(star) AS stars, SUM(${solved}) AS solved, COUNT(tried) AS tried, SUM(solved IS NOT NULL AND tried IS NOT NULL) AS done FROM algo_marks GROUP BY question HAVING COUNT(star) + SUM(${solved}) + COUNT(tried) > 0 ORDER BY question`)),
    ...same('stars by day', look('SELECT day, question, stars AS n FROM algo_days WHERE stars > 0 ORDER BY 1, 2'), look('SELECT star / 86400000 AS day, question, COUNT(*) AS n FROM algo_marks WHERE star / 86400000 >= ? GROUP BY 1, 2 ORDER BY 1, 2', since)),
    ...same('solved by day', look('SELECT day, question, solved AS n FROM algo_days WHERE solved > 0 ORDER BY 1, 2'), look(`SELECT counted AS day, question, COUNT(*) AS n FROM algo_marks WHERE ${solved} AND counted >= ? GROUP BY 1, 2 ORDER BY 1, 2`, since)),
    ...same('people', look('SELECT id, runs, texts, bytes FROM algo_people ORDER BY id'), look('SELECT id, (SELECT COUNT(*) FROM algo_runs WHERE person = p.id) AS runs, (SELECT COUNT(*) FROM algo_texts WHERE person = p.id) AS texts, (SELECT TOTAL(octet_length(body)) FROM algo_texts WHERE person = p.id) AS bytes FROM algo_people p ORDER BY id')),
    ...same('totals', look('SELECT people, guests, marks, runs, texts, bytes FROM algo_totals')[0], look('SELECT (SELECT COUNT(*) FROM algo_people) AS people, (SELECT COUNT(*) FROM algo_people WHERE guest = 1) AS guests, (SELECT COUNT(*) FROM algo_marks) AS marks, (SELECT COUNT(*) FROM algo_runs) AS runs, (SELECT COUNT(*) FROM algo_texts) AS texts, (SELECT TOTAL(octet_length(body)) FROM algo_texts) AS bytes')[0]),
    ...same('texts nobody needs', [], look('SELECT id FROM algo_texts t WHERE NOT EXISTS (SELECT 1 FROM algo_runs r WHERE r.person = t.person AND (r.code = t.id OR r.error = t.id))')),
    ...same('texts that are missing', [], look('SELECT at FROM algo_runs r WHERE (code IS NOT NULL AND NOT EXISTS (SELECT 1 FROM algo_texts t WHERE t.id = r.code AND t.person = r.person)) OR (error IS NOT NULL AND NOT EXISTS (SELECT 1 FROM algo_texts t WHERE t.id = r.error AND t.person = r.person))')),
    ...same('marks of nobody', [], look('SELECT person FROM algo_marks WHERE person NOT IN (SELECT id FROM algo_people)')),
    ...same('newest runs that are gone', [], look('SELECT id FROM algo_newest n WHERE NOT EXISTS (SELECT 1 FROM algo_runs r WHERE r.person = n.person AND r.at = n.at)')),
  ];
}

export const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
export async function until(what, test, ms = 30_000) {
  for (const end = performance.now() + ms; ;) { const v = await test(); if (v) return v; if (performance.now() > end) throw new Error(`timed out: ${what}\n${log.slice(-10).join('\n')}`); await sleep(15); }
}
/** Ends a second server by force and waits until it is gone. Until then it still holds its files, and Windows lets nobody else shorten them. */
export const ended = (child) => new Promise((done) => { if (child.exitCode !== null || child.signalCode !== null) return done(); child.once('exit', done); child.kill('SIGKILL'); });
/** A second server with an environment of its own: { child, base }. End it with ended(child). */
export async function second(more) {
  const env = { ...process.env, ...more }; delete env.NODE_TEST_CONTEXT; delete env.ALGO_PORT;
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url)], { env, stdio: ['ignore', 'pipe', 'inherit'] });
  let out = ''; child.stdout.on('data', (d) => { out += d; });
  return { child, base: await until('the second server is up', () => /at (http\S+)\n/.exec(out)?.[1]) };
}
export const PAGE = 'http://localhost:3170', PASS = 'quiet otters swim';
let people = 0;
const newKey = () => crypto.randomBytes(24).toString('hex');
export const address = () => { people += 1; return `10.7.${people >> 8}.${people & 255}`; };
export const owner = { authorization: `Bearer ${signVaultToken()}` };

/** Somebody at a browser of their own, with a key and a cookie jar. */
export function browser(more = {}) {
  const me = { cookie: null, key: newKey(), from: address(), ...more };
  me.ask = async (method, url, body, { headers = {}, origin = PAGE, raw } = {}) => {
    const all = { origin, 'x-real-ip': me.from, ...(method === 'GET' ? {} : { 'content-type': 'application/json', 'x-player': '1' }), ...(me.cookie ? { cookie: `sid_player=${me.cookie}` } : {}), 'x-client-key': me.key, ...headers };
    for (const name of Object.keys(all)) if (all[name] === null) delete all[name];
    const res = await fetch(base + url, { method, headers: all, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)) }).catch((err) => { throw new Error(`${method} ${url}: ${err.cause?.code ?? err.cause?.message ?? err.message}`); });
    const [, token, age] = /^sid_player=([^;]*); Max-Age=(\d+)/.exec(res.headers.get('set-cookie') ?? '') ?? [];
    if (age !== undefined) me.cookie = age === '0' ? null : token;
    const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ }
    return { http: res.status, headers: res.headers, text, ...json };
  };
  me.get = (url, opts) => me.ask('GET', `/algo${url}`, undefined, opts);
  me.post = (url, body = {}, opts) => me.ask('POST', `/algo${url}`, body, opts);
  me.put = (url, body = {}, opts) => me.ask('PUT', `/algo${url}`, body, opts);
  me.drop = (url, body = {}, opts) => me.ask('DELETE', `/algo${url}`, body, opts);
  me.star = (slug, on = true) => (on ? me.put : me.drop)(`/stars/${slug}`);
  me.run = (slug, run = {}, opts) => me.post('/runs', { slug, ...RUN, ...run }, opts);
  me.join = async (id) => { const r = await me.ask('POST', '/player/join', { id, name: `Ada ${id}`, password: PASS }); if (r.http !== 201) throw new Error(`join: ${r.http} ${r.text}`); return r; };
  me.login = async (id) => { const r = await me.ask('POST', '/player/login', { id, password: PASS }); if (r.http !== 200) throw new Error(`login: ${r.http} ${r.text}`); return r; };
  return me;
}
export const RUN = { kind: 'submit', lang: 'python', verdict: 'accepted', passed: 9, total: 9, ms: 12, memory: 3_000_000, failed: null, error: null, code: 'def solve(rows):\n    return sorted(rows)\n' };
/**
 * These requests in one moment: first everybody is connected, then all of them speak. ([me, method, url, body] each.)
 * fetch connects while it speaks, and Windows turns connections away when 500 come at once.
 */
export async function atOnce(list) {
  const { port } = server.address(), socks = [];
  for (let i = 0; i < list.length; i += 50) socks.push(...await Promise.all(list.slice(i, i + 50).map(() => new Promise((ok, no) => { const s = net.connect(port, '127.0.0.1', () => ok(s)); s.once('error', no); }))));
  return Promise.all(list.map(([me, method, url, body = {}], i) => new Promise((ok, no) => {
    const s = socks[i], text = JSON.stringify(body), parts = [];
    s.on('data', (d) => parts.push(d)); s.on('error', no);
    s.on('end', () => { const all = Buffer.concat(parts).toString(), cut = all.indexOf('\r\n\r\n'); try { ok({ http: Number(all.slice(9, 12)), ...JSON.parse(all.slice(cut + 4)) }); } catch { no(new Error(`not JSON: ${all.slice(0, 300)}`)); } });
    s.write([`${method} /api/algo${url} HTTP/1.1`, 'Host: 127.0.0.1', `Origin: ${PAGE}`, `X-Real-Ip: ${me.from}`, 'X-Player: 1', `X-Client-Key: ${me.key}`, ...(me.cookie ? [`Cookie: sid_player=${me.cookie}`] : []), 'Content-Type: application/json', `Content-Length: ${Buffer.byteLength(text)}`, 'Connection: close', '', text].join('\r\n'));
  })));
}
/** A run of our own judge, as services/judge hands it over. */
export const judged = (me, slug, more = {}) => ({ runId: crypto.randomUUID(), owner: me.owner, ip: me.ip ?? `ip-${me.from}`, slug, kind: 'submit', lang: 'python', version: '3.12', code: RUN.code, result: { verdict: 'accepted', passed: 9, total: 9, ms: 40, memory: 9_000_000, tests: [] }, ...more });

// Started by itself it is a second server, for the tests that end one in the middle.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.stdout.write(`at ${base}\n`);
