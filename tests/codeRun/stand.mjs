// The site's real app with a stand-in for the sandbox. No request leaves the machine.
import '../ownFolder.mjs';
import http from 'node:http';
import { once } from 'node:events';

const listen = async (server) => { server.listen(0, '127.0.0.1'); await once(server, 'listening'); return `http://127.0.0.1:${server.address().port}`; };
const realFetch = globalThis.fetch;

export const sandbox = { asked: [], closed: 0, answer: null };
export const result = (more = {}) => ({ ran: true, language: 'x', version: '1.2.3', output: 'hi\n', stdout: 'hi\n', stderr: '', ...more });
export const says = (body, status = 200, headers = {}) => (_req, res) => { res.writeHead(status, { 'content-type': 'application/json', ...headers }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); };

const stand = http.createServer(async (req, res) => {
  let text = '';
  for await (const part of req) text += part;
  sandbox.asked.push(JSON.parse(text));
  res.on('close', () => { if (!res.writableEnded) sandbox.closed += 1; });
  (sandbox.answer ?? says(result()))(req, res);
});
const standAt = await listen(stand);

export const outside = [];
globalThis.fetch = (address, init) => {
  const to = String(address?.url || address);
  if (to.startsWith('https://emkc.org/')) return realFetch(standAt, init);
  if (!to.startsWith('http://127.0.0.1')) { outside.push(to); return Promise.reject(new Error('no request may leave the machine')); }
  return realFetch(address, init);
};

export const log = [];
for (const kind of ['log', 'warn', 'error']) console[kind] = (...words) => { log.push(words.filter((w) => w !== '').map(String).join(' ')); };

const { default: app } = await import('../../app.js');
const api = http.createServer(app);
export const root = await listen(api);
export const stop = () => { for (const s of [stand, api]) { s.closeAllConnections(); s.close(); } };

let people = 0;
export const visitor = () => `198.51.${Math.floor(++people / 250)}.${(people % 250) + 1}`;
export async function send(body, { ip = visitor(), headers = {}, method = 'POST', path = '/api/code/run' } = {}) {
  const res = await realFetch(root + path, { method, headers: { 'content-type': 'application/json', 'x-real-ip': ip, ...headers }, body: typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body) });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = { text }; }
  return { ...json, http: res.status, wait: Number(res.headers.get('retry-after')), text };
}
let programs = 0;
export const fresh = (more = {}) => ({ language: 'python', code: `print(${++programs})`, ...more });
export const until = async (what, test) => { for (const end = Date.now() + 8_000; !test();) { if (Date.now() > end) throw new Error(`never: ${what}`); await new Promise((r) => setTimeout(r, 10)); } };
