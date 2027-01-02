// A made-up PC: takes messages as the real one does (one at a time, confirmed when the result is safe), asks before it
// begins, and works for a moment. What it really did goes into a list of its own, one line for each beginning and end.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const { PC_NAME: worker, PC_LANES, PC_BASE: base, PC_TOKEN, PC_BROKER, PC_BOOK: book, CHECK_VERSION, CHECK_REAL_BROKER } = process.env;
const amqp = CHECK_REAL_BROKER ? createRequire(path.join(CHECK_VERSION, 'package.json'))('amqplib') : await import(new URL('./client.mjs', import.meta.url).href);
const lanes = PC_LANES.split(','), LANE = { mesh: ['mesh_queue', 'mesh'], audio: ['audio_queue', 'audio'], image: ['image_enhance_queue', 'image'], lipsync: ['lipsync_queue', 'lipsync'] };
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const write = (o) => fs.appendFileSync(book, `${JSON.stringify({ at: Date.now(), worker, ...o })}\n`);
const box = `${book}.${worker}.box`;                 // results the server has not taken yet
const held = () => { try { return JSON.parse(fs.readFileSync(box, 'utf8')); } catch { return {}; } };
const keep = (all) => fs.writeFileSync(box, JSON.stringify(all));
// Its sign of life: who it is, every order it still answers for, and the last answer it has read.
const hands = new Map(); let after = 0;       // id -> the queue it came from
(async () => { for (;;) { try { const r = await fetch(`${base}/api/gpu-worker/register`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${PC_TOKEN}` }, body: JSON.stringify({ role: 'local', workerId: 'the PC', worker, holds: [...new Map([...Object.entries(held()).map(([id, x]) => [id, x.queue]), ...hands])].map(([jobId, queue]) => ({ queue, jobId })), after }), signal: AbortSignal.timeout(15_000) }); after = (await r.json()).data?.now ?? after; } catch { /* the server is away */ } await sleep(1000); } })();
/** Asks until somebody answers, as long as it takes. */
async function ask(url, body) {
  for (;;) {
    try {
      const r = await fetch(`${base}/api/gpu-worker${url}`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${PC_TOKEN}` }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) });
      if (r.status < 500 && ![401, 403, 408, 429].includes(r.status)) return { ...(await r.json()), status: r.status };
    } catch { /* the server is away */ }
    await sleep(500);
  }
}
async function send(id, { url, body }) { const r = await ask(url, body); write({ what: 'result', id, attempt: body.attempt, taken: r.data?.taken ?? null, status: r.status }); const all = held(); delete all[id]; keep(all); hands.delete(id); }
for (const [id, item] of Object.entries(held())) await send(id, item);

let channel = null;
async function connect() {
  for (;;) {
    try { const c = await amqp.connect(PC_BROKER, { heartbeat: 30 }); c.on('error', () => {}); c.on('close', () => { channel = null; }); const ch = await c.createChannel(); ch.on('error', () => {}); ch.on('close', () => { channel = null; }); channel = ch; return ch; } catch { await sleep(700); }
  }
}
write({ what: 'here' });
for (;;) {
  const ch = channel ?? await connect(); let any = false;
  for (const lane of lanes) {
    const [queue, name] = LANE[lane]; let m = null;
    try { m = await ch.get(queue); } catch { break; }
    if (!m) continue;
    any = true;
    const { jobId, imageId } = JSON.parse(m.content), id = jobId ?? imageId, ok = () => { try { ch.ack(m); } catch { /* it comes again */ } };
    hands.set(id, queue);          // before it asks, so that no list lacks an order whose claim is on its way
    const c = await ask('/claim', { queue, jobId: id, worker });
    if (c.status !== 200 || c.data.claim === 'drop') { write({ what: 'dropped', id, why: c.data?.why ?? c.code ?? c.status }); hands.delete(id); ok(); continue; }
    const { attempt } = c.data; write({ what: 'begun', id, attempt, claim: c.data.claim });
    const key = lane === 'image' ? 'imageId' : 'jobId';
    await ask(`/${name}-progress`, { [key]: id, message: 'at work', logLine: 'at work', attempt });
    await sleep(40 + Math.random() * 160);
    write({ what: 'worked', id, attempt });
    const item = { queue, url: `/${name}-complete`, body: { [key]: id, attempt, ...(lane === 'mesh' ? { glbUrl: `https://x.test/${attempt}-${worker}.glb` } : { outputUrl: `https://x.test/${attempt}-${worker}` }) } };
    keep({ ...held(), [id]: item }); await send(id, item); ok();
  }
  if (!any) await sleep(150);
}
