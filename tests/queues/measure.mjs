// How quick the API stays while made-up work is in all places. The numbers of README.md in services/queues come from here.
//   node tests/queues/measure.mjs <seconds> answers <places...> films <places...>
// The server has two cores, so on a larger computer: taskset -c 0,1 node tests/queues/measure.mjs 30 answers 0 3 10 films 0 1 2 4
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { VERSION, person, sleep, stand } from './stand.mjs';

const [seconds, ...rest] = process.argv.slice(2), delay = new URL('./delay.mjs', import.meta.url).href;
const part = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] ?? 0, r1 = (n) => Math.round(n * 10) / 10;
const three = (a) => `${r1(part(a, 0.5))} / ${r1(part(a, 0.99))} / ${r1(Math.max(...a))}`;
let people = 0, clip = null;
const somebody = () => { people += 1; return { 'x-client-key': person(people), 'x-workspace-key': person(people), 'x-real-ip': `198.51.${100 + (people >> 8)}.${people & 255}` }; };

// Each kind: the setting of its places, what has to be there first, one more order, and how many wait, work and are done.
const KINDS = {
  answers: {
    env: (n) => ({ SWARM_CONCURRENCY: String(n) }),
    order: (s) => s.call('POST', '/api/swarm/messages', { text: 'slow please' }, somebody()),
    count: (s, from) => ({ waits: s.db.prepare("SELECT count(*) FROM swarm_runs WHERE status = 'queued'").pluck().get(), works: s.db.prepare("SELECT count(*) FROM swarm_runs WHERE status = 'running'").pluck().get(), done: s.db.prepare("SELECT count(*) FROM swarm_runs WHERE status = 'done' AND finishedAt > ?").pluck().get(from) }),
  },
  // Two parts that an mp4 can't hold as they are, so the film is computed anew.
  films: {
    env: (n) => ({ FILMS_AT_ONCE: String(n) }),
    // Before the server starts. This program stands still meanwhile, and a line that is silent for five seconds is closed by the server.
    first() {
      const home = fs.mkdtempSync(path.join(os.tmpdir(), 'measure-')), file = path.join(home, 'part.webm'), r = clip ? { status: 0 } : spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=30:duration=10', '-f', 'lavfi', '-i', 'sine=duration=10', '-c:v', 'libvpx', '-deadline', 'realtime', '-cpu-used', '8', '-b:v', '2M', '-c:a', 'libopus', '-shortest', file]);
      if (r.status !== 0) throw new Error(`no part: ${r.stderr ?? r.error}`);
      clip ??= fs.readFileSync(file); fs.rmSync(home, { recursive: true, force: true });
    },
    async before(s) {
      const send = async () => { const form = new FormData(); form.set('file', new Blob([clip]), 'part.webm'); const r2 = await fetch(`${s.base}/api/combine/upload`, { method: 'POST', headers: somebody(), body: form }); const { data, message } = await r2.json(); if (!data?.uploadId) throw new Error(message); return { uploadId: data.uploadId }; };
      s.parts = [await send(), await send()];
    },
    order: (s) => s.call('POST', '/api/combine', { sources: s.parts }, somebody()),
    count(s, from) {
      const open = s.db.prepare("SELECT count(*) FROM combined_videos WHERE status NOT IN ('completed', 'failed')").pluck().get(), works = Math.min(open, Number(s.all.FILMS_AT_ONCE));
      return { waits: open - works, works, done: s.db.prepare("SELECT count(*) FROM combined_videos WHERE status = 'completed' AND completedAt > ?").pluck().get(new Date(from).toISOString()) };
    },
  },
};

async function measure(name, n) {
  const kind = KINDS[name]; if (n) kind.first?.();
  const s = await stand(`measure-${name}-${n}`, { env: { ...kind.env(Math.max(n, 1)), SWARM_IP_API_PER_MINUTE: '100000', NODE_OPTIONS: `--import ${delay}` } });
  const order = async () => { const r = await kind.order(s); if (r.code >= 400) throw new Error(`${name}: ${r.text}`); };
  try {
    if (n) await kind.before?.(s);
    for (let i = 0; i < n * 2; i++) await order();
    await sleep(3000);
    const from = Date.now(), asks = [], orders = [], reader = somebody();
    while (Date.now() - from < seconds * 1000) {
      if (n && kind.count(s, from).waits < n) await order();
      for (const url of ['/api/health', '/api/swarm/chats', '/api/image-enhance/history']) { const at = performance.now(); await s.call('GET', url, undefined, reader); asks.push(performance.now() - at); }
      // Sixty of them in an hour are enough for the site, more would only measure the refusal.
      if (orders.length >= Math.min(55, (Date.now() - from) / 250)) { await sleep(30); continue; }
      const at = performance.now(), r = await s.call('POST', '/api/mesh/generate', { prompt: 'a boat', model: 'shap-e' }, { ...somebody(), 'idempotency-key': `measure-${people}-${'k'.repeat(16)}` });
      orders.push(performance.now() - at);
      if (r.code !== 200) throw new Error(`an order: ${r.text}`);
      await sleep(30);
    }
    const { works, done } = kind.count(s, from), lines = fs.readFileSync(path.join(s.home, 'delay.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((l) => l.at > from + 1000);
    const [api, consumer] = ['api', 'consumer'].map((who) => lines.filter((l) => l.who === who)), cpu = (list) => Math.round(part(list.map((l) => l.cpu), 0.5) * 100);
    console.log(`${name}, ${n} places, ${works} at work | ${r1(done / seconds * 60)} | ${r1(part(api.map((l) => l.p99), 0.5))} / ${r1(Math.max(...api.map((l) => l.max)))} | ${cpu(api)} | ${cpu(consumer)} | ${three(asks)} | ${three(orders)}`);
  } catch (err) { console.log(s.api.log.slice(-3000)); throw err; } finally { await s.close(); }
}

console.log(`${os.availableParallelism()} cores to use, ${os.cpus()[0].model || os.arch()}, ${seconds} s each, ${path.basename(VERSION)}`);
console.log('work | done a minute | event loop of the API late by, p99 (median of the seconds) / worst, ms | API processor % | consumer processor % | answer of a page p50 / p99 / worst, ms | order p50 / p99 / worst, ms');
for (let kind = null; rest.length;) { const word = rest.shift(); if (KINDS[word]) kind = word; else await measure(kind, Number(word)); }
process.exit(0);
