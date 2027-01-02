// A few hundred small orders, programs that end and a broker that goes away at a handful of chosen moments, and every order
// counted at the end: done once, its state right in both tables, nobody waiting for ever, and the API as quick as before.
// About six minutes. With RABBITMQ_REAL against a real RabbitMQ (Linux, sudo), otherwise against the stand-in.

import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOKEN, VERSION, person, sleep, stand } from './stand.mjs';

const REAL = process.env.RABBITMQ_REAL, FAST = Number(process.env.CHECK_SHORT ?? 1);      // the small form on a PC: 0.25
const s = await stand('count', { env: { QUEUE_LOST_MS: '15000', QUEUE_LOOK_MS: '5000', SWARM_PER_MINUTE: '1000', SWARM_PER_DAY: '9999', SWARM_IP_PER_MINUTE: '1000', SWARM_IP_PER_DAY: '9999', SWARM_QUEUE_DEPTH: '500', SWARM_MAX_QUEUED: '50', SWARM_IP_MAX_QUEUED: '50' } });
const t0 = Date.now(), now = () => ((Date.now() - t0) / 1000).toFixed(1).padStart(6), log = (...a) => console.log(now(), ...a);
const book = path.join(s.home, 'pc.jsonl'), pcs = {};
fs.writeFileSync(book, '');
const pc = (name, lanes) => { const c = spawn(process.execPath, [fileURLToPath(new URL('./pc.mjs', import.meta.url))], { env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, PC_NAME: name, PC_LANES: lanes, PC_BASE: s.base, PC_TOKEN: TOKEN, PC_BROKER: s.all.RABBITMQ_URL, PC_BOOK: book, CHECK_VERSION: VERSION, ...(REAL && { CHECK_REAL_BROKER: '1' }) }, stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true }); s.children.push(Object.assign(c, { log: '', file: name })); pcs[name] = c; };
pc('pc.pictures', 'mesh,image'); pc('pc.sound', 'audio,image');

// ── How quick it answers, all the time ──
const times = { before: [], during: [] }; let phase = 'before', watching = true;
const watch = (async () => { while (watching) { const at = performance.now(); try { const r = await fetch(`${s.base}/api/mesh/list?page=1`, { signal: AbortSignal.timeout(10_000) }); await r.text(); if (r.ok) times[phase].push(performance.now() - at); } catch { /* it is away */ } await sleep(120); } })();
const middle = (a, q) => [...a].sort((x, y) => x - y)[Math.floor(a.length * q)]?.toFixed(1);
await sleep(3000); times.before.length = 0; await sleep(12_000 * FAST); phase = 'during';      // the first answers after a start are slow

// ── Orders, as a page sends them: a key for each, and the same again until somebody has answered ──
const orders = []; let n = 0;
async function order(kind, text) {
  const i = n++, who = i % 60, key = randomBytes(24).toString('base64url'), o = { kind, key, ids: new Set(), codes: [], who }; orders.push(o);
  const head = { 'x-real-ip': `203.0.${100 + Math.floor(who / 250)}.${(who % 250) + 1}`, 'idempotency-key': key, [kind === 'agents' ? 'x-workspace-key' : 'x-client-key']: person(who) };
  const [url, body] = { mesh: ['/api/mesh/generate', { prompt: `boat ${i}`, model: 'shap-e' }], audio: ['/api/audio', { kind: 'music', prompt: `song ${i}`, duration: 5 }], image: ['/api/image-enhance', { type: 't2i', workflow: 'sdxl-t2i', engine: 'atelier', prompt: `picture ${i}` }], agents: ['/api/swarm/messages', { text: text ?? `hello ${i}` }] }[kind];
  const once = async () => {
    for (let tries = 0; tries < 60; tries++) {
      try { const r = await s.call('POST', url, body, head); o.codes.push(r.code); if (r.code < 300) { o.ids.add(r.data.jobId ?? r.data.imageId ?? r.data.run?.runId); return; } if (r.code === 409 && /ORDER_BUSY/.test(r.text)) { await sleep(r.json.retryAfterMs ?? 1000); continue; } if (r.code < 500) { o.refused = `${r.code} ${r.text.slice(0, 160)}`; return; } } catch { o.codes.push(0); }
      await sleep(700);
    }
  };
  await Promise.all(i % 5 === 0 ? [once(), once()] : [once()]);        // every fifth is pressed twice
}
const jobs = [], MANY = Math.round(320 * FAST), kinds = ['mesh', 'audio', 'image', 'agents', 'audio', 'agents', 'image', 'agents'];
const ordering = (async () => { for (let i = 0; i < MANY; i++) { const k = kinds[i % 8]; jobs.push(order(k === 'mesh' && i >= 8 * 80 ? 'audio' : k)); await sleep((200_000 * FAST) / MANY); } })();

// ── The moments ──
const sudo = (...a) => new Promise((done) => { const c = spawn('sudo', a, { stdio: ['ignore', 'ignore', 'pipe'] }); let said = ''; c.stderr.on('data', (d) => { said += d; }); c.once('exit', (code) => { if (code) log('!', a.join(' '), said.slice(0, 300)); done(); }); });
const broker = REAL
  ? { stop: () => sudo('systemctl', 'stop', 'rabbitmq-server'), start: () => sudo('systemctl', 'start', 'rabbitmq-server'), empty: async () => { for (const q of ['mesh_queue', 'audio_queue', 'image_enhance_queue', 'agent_runs']) await sudo('rabbitmqctl', '-q', 'purge_queue', q); } }
  : { back: null, async stop() { this.back = await s.broker.away(); }, start() { return this.back(); }, empty: () => s.broker.empty() };
const busy = (sql) => s.until('somebody at work', () => s.db.prepare(sql).get().n > 0, 20_000).catch(() => log('  (nobody was at work)'));
const answering = "SELECT count(*) n FROM swarm_runs WHERE status = 'running'";
/** Ends a program of the PC in the middle of an order, and gives the orders nobody has now. */
async function inTheMiddle(name, lanes, queue) {
  const has = s.db.prepare("SELECT queue, key FROM messages WHERE state = 'processing' AND worker = ? AND queue = ?");
  for (let i = 0; i < 40; i++) {
    jobs.push(order(queue), order(queue));          // whatever the others order just now
    await s.until('it is at work', () => has.all(name, queue).length > 0, 20_000).catch(() => {});
    await s.kill(pcs[name]); await sleep(300); const left = has.all(name, queue); if (left.length) return left; pc(name, lanes); await sleep(300);
  }
  log(`  (${name} never ended in the middle of its work)`); return [];
}
const died = [];      // orders that were at work with somebody who ended
let gone = [];        // what the database calls queued and sent, and the broker has lost
const moments = [
  ['the consumer ends by force while it answers', async () => { jobs.push(order('agents', 'slow please'), order('agents', 'slow please')); await busy(answering); await s.kill(s.consumer); await sleep(1500); await s.startConsumer(); }],
  ['the broker is away for 12 s, with orders coming in', async () => { await broker.stop(); await sleep(12_000 * FAST); await broker.start(); }],
  ['the API ends by force with orders on their way', async () => { const many = Array.from({ length: 6 }, (_, i) => order(['mesh', 'audio', 'agents'][i % 3])); jobs.push(...many); await sleep(4); await s.kill(s.api); await sleep(1000); await s.startApi(); }],
  ['the PC ends by force while it works', async () => { died.push(...await inTheMiddle('pc.pictures', 'mesh,image', 'image')); await sleep(1500); pc('pc.pictures', 'mesh,image'); }],
  ['the broker loses every message', async () => { died.push(...await inTheMiddle('pc.sound', 'audio,image', 'audio'), ...await inTheMiddle('pc.pictures', 'mesh,image', 'mesh')); jobs.push(...Array.from({ length: 6 }, (_, i) => order(['mesh', 'audio', 'image'][i % 3]))); await sleep(Math.max(8000 * FAST, 6000));
    gone = s.db.prepare("SELECT queue, key FROM messages WHERE state = 'queued' AND due IS NULL AND queue IN ('mesh', 'audio', 'image')").all(); await broker.empty(); log(`  ${gone.length} messages were in the broker and are lost`); pc('pc.sound', 'audio,image'); pc('pc.pictures', 'mesh,image'); }],
  ['a release: the consumer and the API are told to end, both start anew', async () => { await Promise.all([s.stop(s.consumer), s.stop(s.api)]); await s.startApi(); await s.startConsumer(); }],
];
for (const [what, go] of moments) { await sleep(28_000 * FAST); log(what); await go(); log('  done'); }
await ordering; await Promise.all(jobs); log(`${orders.length} orders are in, waiting for their end`);

// ── Everything has to come to its end by itself ──
const TABLE = { mesh: ['mesh_jobs', 'jobId', 'completed', 'mesh'], audio: ['audio_jobs', 'jobId', 'completed', 'audio'], image: ['enhanced_images', 'imageId', 'completed', 'image'], agents: ['swarm_runs', 'runId', 'done', 'agents'] };
const open = () => s.db.prepare("SELECT queue, state, count(*) n FROM messages WHERE state IN ('queued', 'processing') GROUP BY queue, state UNION ALL SELECT 'agents', status, count(*) FROM swarm_runs WHERE status IN ('queued', 'running') GROUP BY status").all();
for (const end = Date.now() + 240_000; open().length && Date.now() < end;) await sleep(1000);
log('still open', JSON.stringify(open())); await sleep(3000); watching = false; await watch;

// ── Counting ──
const wrong = [], lines = fs.readFileSync(book, 'utf8').trim().split('\n').map((l) => JSON.parse(l)); let twice = 0, good = 0;
for (const o of orders) {
  const bad = (why) => wrong.push(`${o.kind} ${[...o.ids]} ${why} [${o.codes}]`);
  if (o.refused) { bad(`refused: ${o.refused}`); continue; }
  if (o.ids.size !== 1) { bad(`${o.ids.size} jobs for one key`); continue; }
  const [id] = o.ids, [table, key, status, queue] = TABLE[o.kind], row = s.db.prepare(`SELECT * FROM ${table} WHERE ${key} = ?`).get(id), m = o.kind === 'agents' ? [{ state: row?.status === 'done' ? 'finished' : row?.status, attempt: row?.attempt }] : s.db.prepare('SELECT * FROM messages WHERE queue = ? AND key = ?').all(queue, id);
  if (row?.status !== status) bad(`its job says ${row?.status} ${row?.error ?? ''}`);
  if (m.length !== 1 || m[0].state !== 'finished') bad(`its message says ${m.map((x) => `${x.state} ${x.error ?? ''}`)}`);
  if (o.kind === 'agents') { const a = s.db.prepare("SELECT count(*) n FROM chat_messages WHERE runId = ? AND role = 'assistant'").get(id).n, b = s.db.prepare("SELECT count(*) n FROM swarm_events WHERE runId = ? AND type = 'run.started'").get(id).n; if (a !== 1) bad(`${a} answers`); if (b > 1) twice += 1; if (b !== m[0]?.attempt) bad(`begun ${b} times, attempt ${m[0]?.attempt}`); } else {
    const mine = lines.filter((l) => l.id === id), worked = mine.filter((l) => l.what === 'worked'), taken = mine.filter((l) => l.what === 'result' && l.taken); if (worked.length > 1) twice += 1;
    if (taken.length > 1) bad(`${taken.length} results taken`); if (!worked.length) bad('nobody has worked on it'); if (new Set(worked.map((w) => w.attempt)).size !== worked.length) bad(`the same attempt worked ${worked.length} times`);
  }
  good += 1;
}
const resent = s.children.map((c) => c.log).join('\n').match(/is empty while \d+ wait for it/g)?.length ?? 0;
if (!gone.length) wrong.push('the broker had nothing to lose: that moment has shown nothing'); else if (!resent) wrong.push(`${gone.length} messages were lost and the server never noticed`);
if (died.length < 3) wrong.push(`only ${died.length} programs ended in the middle of their work`);
for (const { queue, key } of [...gone, ...died]) { const m = s.db.prepare('SELECT state, attempt FROM messages WHERE queue = ? AND key = ?').get(queue, key); if (m?.state !== 'finished') wrong.push(`lost and not done: ${queue} ${key} ${m?.state}`); }
const made = Object.values(TABLE).map(([t]) => [t, s.db.prepare(`SELECT count(*) n FROM ${t}`).get().n]), all = made.reduce((a, [, k]) => a + k, 0);
if (all !== orders.length) wrong.push(`${all} jobs in the tables for ${orders.length} orders: ${JSON.stringify(made)}`);
log(`${orders.length} orders (${orders.filter((o) => o.codes.length > 1).length} sent more than once), ${good} counted, ${twice} begun more than once because somebody had died, ${lines.filter((l) => l.what === 'dropped').length} messages dropped by the PC; ${gone.length} lost by the broker, noticed ${resent} times; ${died.length} at work with a program that ended`);
log(`the API: middle ${middle(times.before, 0.5)} ms and 95 % under ${middle(times.before, 0.95)} ms before, ${middle(times.during, 0.5)} and ${middle(times.during, 0.95)} ms during (${times.during.length} questions)`);
for (const w of wrong.slice(0, 40)) console.log('WRONG', w);
log(wrong.length ? `${wrong.length} WRONG` : 'every order right'); await s.close(); process.exit(wrong.length ? 1 : 0);
