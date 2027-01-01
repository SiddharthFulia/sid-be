// A small Nginx in front of the server, as on the real one, to see what a browser gets while the
// server is away. It runs as a child of the test, on a port of its own, with everything it writes in
// the folder of the run. Needs Nginx on the machine; only the workflow on GitHub has it.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const NGINX = '/usr/sbin/nginx', ORIGIN = 'http://localhost:3000';
export const nginxThere = () => fs.existsSync(NGINX);

/** `hosts`: the addresses behind the name in proxy_pass. "localhost" has two on some machines: 127.0.0.1 and [::1]. */
export async function startFront({ run, port, to, hosts }) {
  const at = (what) => path.join(run, `nginx-${port}${what}`), dir = at('');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(at('.conf'), `daemon off; worker_processes 1; pid ${at('.pid')}; error_log ${at('.log')} warn;
events { worker_connections 1024; }
http {
  access_log off; client_max_body_size 200m;
  ${['client_body', 'proxy', 'fastcgi', 'uwsgi', 'scgi'].map((k) => `${k}_temp_path ${path.join(dir, k)};`).join(' ')}
  upstream app { ${hosts.map((h) => `server ${h}:${to};`).join(' ')} }
  server {
    listen 127.0.0.1:${port};
    location / { proxy_pass http://app; proxy_http_version 1.1; proxy_set_header Host $host; }
  }
}
`);
  const child = spawn(NGINX, ['-p', dir, '-c', at('.conf')], { stdio: 'ignore' }), base = `http://127.0.0.1:${port}`;
  for (const end = Date.now() + 10_000; ; await sleep(50)) {
    if (await fetch(`${base}/api/health`).then((r) => r.ok, () => false)) break;
    if (Date.now() > end || child.exitCode !== null) { child.kill(); throw new Error(`Nginx does not answer: ${fs.existsSync(at('.log')) ? fs.readFileSync(at('.log'), 'utf8').slice(-500) : 'it has written nothing'}`); }
  }
  return { base, log: () => fs.readFileSync(at('.log'), 'utf8'), close: () => new Promise((r) => { if (child.exitCode !== null || child.signalCode) { r(); return; } child.once('exit', r); child.kill('SIGQUIT'); setTimeout(() => child.kill('SIGKILL'), 3000).unref(); }) };
}

/** Asks as the page does, twenty times a second, and once in a while the question a browser sends before a POST. Gives back a function that ends it. */
export function watchFront(base) {
  const list = [], open = new Set(); let n = 0;
  const timer = setInterval(() => {
    const first = (n += 1) % 4 === 0, at = Date.now();
    const one = fetch(`${base}${first ? '/api/swarm/messages' : '/api/health'}`, {
      method: first ? 'OPTIONS' : 'GET', signal: AbortSignal.timeout(20_000),
      headers: { origin: ORIGIN, connection: 'close', ...(first && { 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type' }) },
    }).then(async (r) => { await r.arrayBuffer(); return { status: r.status, cors: r.headers.has('access-control-allow-origin') }; }, (err) => ({ status: 0, why: err.cause?.code ?? err.name, cors: false }))
      .then((r) => list.push({ ...r, first, at, ms: Date.now() - at })).finally(() => open.delete(one));
    open.add(one);
  }, 50);
  return async () => { clearInterval(timer); await Promise.all(open); return list.sort((a, b) => a.at - b.at); };
}

/** What the script of a page gets to know: an answer without the CORS header is no answer for it, whatever its number is. */
export const forPage = (r) => (r.status && r.cors ? String(r.status) : 'no answer');

/** { bad, away, kinds: { '502 without CORS, so "no answer"': n }, slowest, late }   away: from the first bad answer to the first good one after the last bad one */
export function seenThrough(list) {
  const good = (r) => r.status >= 200 && r.status < 400 && r.cors, bad = list.filter((r) => !good(r)), kinds = {};
  for (const r of bad) { const k = `${r.first ? 'before a POST: ' : ''}${r.status || r.why}${r.cors ? '' : ' without CORS'}, the page sees ${forPage(r)}`; kinds[k] = (kinds[k] ?? 0) + 1; }
  const last = bad.at(-1), after = last && list.find((r) => good(r) && r.at > last.at);
  return { all: list.length, bad: bad.length, kinds, away: last ? (after ? after.at + after.ms : Infinity) - bad[0].at : 0, slowest: Math.max(0, ...bad.map((r) => r.ms)), longest: Math.max(0, ...list.filter(good).map((r) => r.ms)) };
}
