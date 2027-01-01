// The accounts on the whole app (app.js) with an own database, talked to over HTTP.
// A hash is made cheap here, so that a file of tests doesn't take minutes; how the
// real ones behave is in hash.test.mjs. The clock and the free disk are ours too.
import '../ownFolder.mjs';
import crypto from 'node:crypto';
import fs from 'node:fs';

export const GB = 1024 ** 3;
export const disk = { free: 500 * GB };
fs.statfsSync = () => ({ bavail: disk.free, bsize: 1 });
export const clock = { now: Date.parse('2027-01-13T12:00:00Z') };
Date.now = () => clock.now;
export const later = (ms) => { clock.now += ms; };
export const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;

// `hashing.before` is waited for before each hash: that is how two requests meet. `all` is
// what was asked for each time, the cost and the lengths: that is what a hash takes.
export const hashing = { n: 0, before: null, all: [] };
const { hasher, derive } = await import('../../services/player/hash.js'), real = hasher.scrypt;
hasher.scrypt = async (password, salt, length, options) => {
  hashing.n += 1; hashing.all.push({ ...options, salt: salt.length, length });
  await hashing.before?.();
  return process.env.REAL_HASHES === 'yes' ? real(password, salt, length, options) : derive(password, salt, length, { ...options, N: 16, p: 1 });
};

Object.assign(process.env, { NODE_ENV: 'test', CRONS: 'off', ROOMS: 'off', VAULT_PASSWORD: 'a test password', VAULT_JWT_SECRET: 'a test session secret' });
export const log = [];
for (const how of ['log', 'info', 'warn', 'error', 'debug']) console[how] = (...parts) => { log.push(parts.map((p) => (typeof p === 'string' ? p : JSON.stringify(p))).join(' ')); };

const { default: app } = await import('../../app.js');
export const { db } = await import('../../services/aiVideo/db.js');
const { signVaultToken } = await import('../../services/auth/vault.js');
const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
// How many requests the server still has to answer. Whoever hangs up counts until the server has noticed it.
let open = 0;
server.on('request', (req, res) => { open += 1; res.once('close', () => { open -= 1; }); });
export const unanswered = () => open;
/** Waits for the thing itself: how long it takes says more about the computer than about the server. */
export async function until(what, test, ms = 60_000) {
  for (const end = performance.now() + ms; !(await test());) { if (performance.now() > end) throw new Error(`timed out: ${what}`); await new Promise((r) => { setTimeout(r, 5); }); }
}
export const base = `http://127.0.0.1:${server.address().port}/api`;
export const close = () => { server.closeAllConnections(); server.close(); setTimeout(() => process.exit(), 200).unref(); };

export const PAGE = 'http://localhost:3170';
let people = 0;
export const address = () => { people += 1; return `10.${people >> 16}.${(people >> 8) & 255}.${people & 255}`; };

/** Somebody at a browser of their own. It keeps the cookie as a browser does, and with `key` it sends the one its likes stand under. */
export function browser(more = {}) {
  const me = { cookie: null, key: null, from: address(), set: null, ...more };
  me.ask = async (method, path, body, { headers = {}, raw, origin = PAGE, cookie = me.cookie, signal } = {}) => {
    const all = { origin, 'x-real-ip': me.from, ...(method === 'GET' ? {} : { 'content-type': 'application/json', 'x-player': '1' }), ...(cookie ? { cookie: `other=1; sid_player=${cookie}` } : {}), 'x-client-key': me.key, ...headers };
    for (const name of Object.keys(all)) if (all[name] === null) delete all[name];
    const res = await fetch(base + path, { method, headers: all, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)), signal });
    me.set = res.headers.get('set-cookie');
    const [, token, age] = /^sid_player=([^;]*); Max-Age=(\d+)/.exec(me.set ?? '') ?? [];
    if (age !== undefined) me.cookie = age === '0' ? null : token;
    const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ }
    return { http: res.status, headers: res.headers, text, ...json };
  };
  me.get = (path, opts) => me.ask('GET', `/player${path}`, undefined, opts);
  me.post = (path, body = {}, opts) => me.ask('POST', `/player${path}`, body, opts);
  me.put = (path, body, opts) => me.ask('PUT', `/player${path}`, body, opts);
  me.join = async (id, extra = {}) => { const a = await me.post('/join', { id, name: 'Ada', password: PASS, ...extra }); me.code = a.data?.code; return a; };
  me.login = (id, password = PASS) => me.post('/login', { id, password });
  me.who = async () => { const a = await me.get('/me'); return a.data.player?.id ?? null; };
  return me;
}
export const PASS = 'quiet otters swim';
export const visitor = { ip: 'somebody', network: 'somewhere', shared: true, isGone: () => false, onGone() {} };
let n = 0;
/** A new account and the browser it was made in. */
export async function player(extra) { n += 1; const me = browser(); me.id = `player${n}`; const a = await me.join(me.id, extra); if (a.http !== 201) throw new Error(a.text); return me; }
export const vault = () => ({ headers: { authorization: `Bearer ${signVaultToken()}`, 'x-player': null } });
export const rowOf = (id) => db.prepare('SELECT * FROM player_accounts WHERE handle = ?').get(id);

/** What the counters say has to be what is there. */
export function counted() {
  const q = (sql) => db.prepare(sql).get();
  const totals = q('SELECT accounts, bytes, results FROM player_totals');
  const real = { accounts: q('SELECT COUNT(*) AS n FROM player_accounts').n, bytes: q('SELECT COALESCE(SUM(octet_length(value)), 0) AS n FROM player_saves').n, results: q('SELECT COUNT(*) AS n FROM player_results').n };
  const wrong = db.prepare(`SELECT id FROM player_accounts a WHERE bytes <> (SELECT COALESCE(SUM(octet_length(value)), 0) FROM player_saves WHERE playerId = a.id)
    OR results <> (SELECT COUNT(*) FROM player_results WHERE playerId = a.id) OR games <> (SELECT COUNT(DISTINCT game) FROM player_results WHERE playerId = a.id)`).all();
  return { totals, real, wrong };
}
