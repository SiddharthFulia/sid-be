// What only Linux with the real PM2 and the real RabbitMQ can show: who gets a signal, who is left
// behind, what the broker gives out again, and when PM2 gives up.
//
//   node tests/drain/linux.mjs          STRESS_PM2=yes and RABBITMQ_REAL=amqp://… are needed
//
// Each step says what it saw, then ok or not ok. Red at the end when one of them is not ok.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { processes } from './pm2.mjs';
import { startStand } from './stand.mjs';
import { Cut, Refused, secondsOf } from './work.mjs';

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); }), started = Date.now();
const say = (text) => console.log(`${String(Math.round((Date.now() - started) / 1000)).padStart(4)} s ${text}`);
let red = 0;
const check = (good, text) => { if (!good) red += 1; say(`${good ? 'ok     ' : 'not ok '} ${text}`); return good; };
process.env.STRESS_PM2 ??= 'yes';
const S = await startStand({ port: Number(process.env.PORT ?? 4179), name: 'linux', say });
const NAMES = ['sid-be', 'sid-be-consumer', 'sid-be-editor'];
const short = (p) => p.what.replace(/^\S*\/(?=[^/\s]+(\s|$))/, '').replace(/--import \S+ ?/, '').slice(0, 70);
/** What runs below this process now. */
const below = (pid) => { const all = processes(), out = []; for (let wave = [pid]; wave.length;) { const next = all.filter((p) => wave.includes(p.ppid)); out.push(...next); wave = next.map((p) => p.pid); } return out; };
const alive = (pids) => processes().filter((p) => pids.includes(p.pid) && !/<defunct>/.test(p.what));
const until = async (ms, f) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(20)) { const r = await f(); if (r) return r; } return null; };
/** An order in the middle of its work. */
const give = async (kind) => { const v = S.visitor(), o = { kind, v }; v.mark = `mark-${kind}-${Date.now().toString(36)}`; const k = S.kinds[kind], line = k.order(v).then((r) => Object.assign(o, r ?? {}), (err) => { o.say = err.message; o.state = err instanceof Refused ? 'refused' : err instanceof Cut ? 'line broke' : 'broken'; }); if (!k.waits) await line; else o.line = line; return o; };
const ending = async (o, ms = 60_000) => {
  const k = S.kinds[o.kind];
  const r = o.state ? { state: o.state, say: o.say } : await until(ms, async () => { const l = await k.look(o.v, o).catch(() => null); return l && l.state !== 'open' ? l : null; }) ?? { state: 'still open' };
  const wrong = r.state === 'done' && k.whole ? await k.whole(o, o.v).catch((err) => err.message) : null;
  return `${wrong ? `done, but ${wrong}` : r.state}${r.say ? `, the visitor reads "${String(r.say).slice(0, 140)}"` : ''}`;
};
const tool = (pid) => below(pid).find((p) => /ff(mpeg|probe)/.test(p.what));
const scene = async (title, f) => { say(''); say(title); S.calm(); try { await f(); } catch (err) { check(false, `this step broke: ${err.message.split('\n')[0]}`); } };

await scene('a. An ordinary pm2 restart while the API has an ffmpeg at work, a room with a match and a training with a large file', async () => {
  const pid = S.hands.pid('sid-be'), feed = await give('feed'), learn = await give('learn'), join = await give('join');
  const ff = await until(20_000, () => tool(pid));
  check(ff, `an ffmpeg runs below the API: ${ff ? short(ff) : 'none came'}`);
  const kids = below(pid), from = Date.now(), ends = new Map(), dog = setInterval(() => { const now = new Set(processes().filter((p) => !/<defunct>/.test(p.what)).map((p) => p.pid)); for (const p of [{ pid, what: 'the API itself' }, ...kids]) if (!now.has(p.pid) && !ends.has(p.pid)) ends.set(p.pid, Date.now() - from); }, 15);
  await S.hands.restart({ only: ['sid-be'] });
  await S.hands.ready(`${S.base}/api/health`);
  clearInterval(dog);
  say(`  ended after: ${[{ pid, what: 'the API itself' }, ...kids].map((p) => `${short(p)} ${ends.has(p.pid) ? `${ends.get(p.pid)} ms` : 'NOT'}`).join(' | ')}`);
  check(!alive([pid, ...kids.map((p) => p.pid)]).length, 'nothing of the old tree is left over');
  check(!ff || !ends.has(ff.pid) || ends.get(ff.pid) >= (ends.get(pid) ?? 0) - 120, 'the ffmpeg was not ended long before the API');
  for (const o of [join, learn, feed]) { const e = await ending(o); check(e === 'done', `${o.kind}: ${e}`); }
});

await scene('b. The API alone is killed: are its children left behind?', async () => {
  const pid = S.hands.pid('sid-be'), learn = await give('learn'), feed = await give('feed'), join = await give('join');
  await until(20_000, () => tool(pid));
  await until(3000, () => below(pid).length >= 3);
  const kids = below(pid);
  check(kids.some((p) => /rooms\.js/.test(p.what)) && kids.some((p) => /mlRun|--permission/.test(p.what)) && kids.some((p) => /ff(mpeg|probe)/.test(p.what)), `the rooms, a training and an ffmpeg ran below it, else this would prove nothing: ${kids.map(short).join(' | ')}`);
  process.kill(pid, 'SIGKILL');
  await sleep(500);
  const soon = alive(kids.map((p) => p.pid));
  await S.hands.ready(`${S.base}/api/health`); await sleep(3000);
  const late = alive(kids.map((p) => p.pid));
  say(`  ${kids.length} children before; half a second later ${soon.length} still run (${soon.map(short).join(' | ')})`);
  check(!late.length, late.length ? `3 s after the new start ${late.length} of the old ones still work: ${late.map(short).join(' | ')}` : 'none of the old ones works beside the new server');
  for (const o of [join, learn, feed]) { const e = await ending(o); check(!/still open/.test(e), `${o.kind}: ${e}`); }
  for (const p of alive(kids.map((x) => x.pid))) process.kill(p.pid, 'SIGKILL');
});

await scene('c. The restart of the new version: word first, then PM2', async () => {
  if (!S.drains()) { say('  this version has none'); return; }
  const join = await give('join'), chat = await give('chat'), pids = NAMES.map(S.hands.pid);
  await sleep(800);
  for (const n of NAMES) process.kill(S.hands.pid(n), 0);
  const r = await S.restart('normal', { hold: 30_000 });
  check(NAMES.every((n, i) => S.hands.pid(n) !== pids[i]), `all three were started anew, ${(r.waited / 1000).toFixed(1)} s were given to open work`);
  for (const o of [join, chat]) { const e = await ending(o); check(e === 'done', `${o.kind}: ${e}`); }
});

await scene('c2. After the word, SIGINT alone: does each process end by itself, and how fast?', async () => {
  if (!S.drains()) { say('  this version knows no word'); return; }
  const chat = await give('chat'), video = await give('video'), old = NAMES.map((n) => [n, S.hands.pid(n)]);
  for (const [, pid] of old) process.kill(pid, 'SIGUSR2');
  await sleep(1000);
  check(alive(old.map(([, pid]) => pid)).length === 3, 'the word alone ends nobody');
  const from = Date.now(), took = {};
  for (const [, pid] of old) process.kill(pid, 'SIGINT');
  await until(25_000, () => { for (const [n, pid] of old) if (!took[n] && !alive([pid]).length) took[n] = Date.now() - from; return Object.keys(took).length === 3; });
  check(old.every(([n]) => took[n] < 20_000), old.map(([n]) => `${n} ${took[n] ? `${(took[n] / 1000).toFixed(1)} s` : 'still runs'}`).join(', '));
  await S.hands.ready(`${S.base}/api/health`);
  for (const o of [chat, video]) { const e = await ending(o, 90_000); check(e === 'done', `${o.kind}: ${e}`); }
});

await scene('d. By force: stop, kill the main processes, kill the rest', async () => {
  const jobs = [await give('join'), await give('learn'), await give('tool'), await give('video'), await give('chat')];
  await until(20_000, () => tool(S.hands.pid('sid-be')) && tool(S.hands.pid('sid-be-editor')));
  const before = NAMES.flatMap((n) => [S.hands.pid(n), ...below(S.hands.pid(n)).map((p) => p.pid)]), from = Date.now();
  await S.restart('force');
  check(!alive(before).length, `${before.length} processes ended, none is left; the API answers again after ${((Date.now() - from) / 1000).toFixed(1)} s`);
  for (const o of jobs) { const e = await ending(o, 90_000); check(!/still open|half/.test(e), `${o.kind}: ${e}`); }
});

await scene('e. The consumer is killed with messages in its hands', async () => {
  const some = []; for (let i = 0; i < 3; i += 1) some.push(await give('chat'));
  await sleep(900);
  const held = () => execFileSync('sudo', ['rabbitmqctl', 'list_queues', '-q', 'name', 'messages_ready', 'messages_unacknowledged', 'consumers']).toString().split('\n').map((l) => l.split('\t')).filter((q) => Number(q[1]) + Number(q[2]) > 0).map((q) => `${q[0]} ${q[1]} waiting, ${q[2]} in hand`).join(' | ');
  say(`  before: ${held()}`);
  process.kill(S.hands.pid('sid-be-consumer'), 'SIGKILL');
  await sleep(600); say(`  after: ${held()}`);
  for (const o of some) { const e = await ending(o, 90_000), n = S.db().prepare("SELECT COUNT(*) n FROM chat_messages WHERE chatId = ? AND role = 'assistant'").get(o.chat)?.n; check(e === 'done' && n === 1, `chat: ${e}, ${n} answers`); }
  await S.hands.look();
});

await scene('f. Twelve kills of the editor, one every second: does PM2 give up on it?', async () => {
  for (let i = 0; i < 12; i += 1) { await S.hands.look(); S.hands.signal('sid-be-editor', 'SIGKILL'); await sleep(1000); }
  await sleep(2000);
  const a = (await S.hands.look()).find((x) => x.name === 'sid-be-editor');
  check(a.status === 'online', `PM2 says ${a.status} after ${a.restarts} starts`);
  if (a.status !== 'online') await S.hands.restart({ only: ['sid-be-editor'] });
  const o = await give('prepare'), e = await ending(o); check(e === 'done', `prepare afterwards: ${e}`);
});

await scene('g. Does a half file count as a film?', async () => {
  const folder = path.join(S.home, 'data', 'combined-videos'), files = fs.existsSync(folder) ? fs.readdirSync(folder).filter((f) => f.endsWith('.mp4')) : [];
  const rows = S.db().prepare("SELECT id, status FROM combined_videos").all(), half = files.filter((f) => secondsOf(path.join(folder, f)) < 20 && rows.find((r) => `${r.id}.mp4` === f)?.status === 'completed');
  check(!half.length, `${files.length} joined films on the disk, ${half.length} of those called finished are half`);
  const old = files.filter((f) => rows.find((r) => `${r.id}.mp4` === f)?.status !== 'completed');
  say(`  ${old.length} files belong to no finished film`);
});

await scene('h. The first deploy: does PM2 take over new values for a process that runs with old ones?', async () => {
  const pick = async () => JSON.parse(execFileSync('pm2', ['jlist'], { maxBuffer: 2 ** 26, env: { ...process.env, PM2_DISCRETE_MODE: 'true' } }).toString().replace(/^[^[]*(?=\[)/, '')).map((a) => `${a.name}: kill_timeout ${a.pm2_env.kill_timeout}, treekill ${a.pm2_env.treekill ?? 'as PM2 has it'}`).join(' | ');
  const wanted = createRequire(import.meta.url)(S.hands.file).apps, old = wanted.map((a) => { const { treekill, ...rest } = a; void treekill; return { ...rest, kill_timeout: 4321 }; }), file = path.join(S.run, 'old.config.cjs');
  fs.writeFileSync(file, `module.exports = ${JSON.stringify({ apps: old })};`);
  const pm2 = (...args) => execFileSync('pm2', args, { stdio: 'ignore' });
  pm2('delete', 'all'); pm2('start', file); await S.hands.ready(`${S.base}/api/health`);
  say(`  old: ${await pick()}`);
  for (const k of [1, 2]) { pm2('startOrRestart', S.hands.file, '--update-env'); await S.hands.ready(`${S.base}/api/health`); say(`  after startOrRestart ${k}: ${await pick()}`); }
  const now = await pick();
  check(wanted.every((a) => now.includes(`${a.name}: kill_timeout ${a.kill_timeout}, treekill ${a.treekill ?? 'as PM2 has it'}`) || (a.treekill === undefined && now.includes(`${a.name}: kill_timeout ${a.kill_timeout}, treekill true`))), 'the values of the file are in force');
});

say(''); say(red ? `RED: ${red} not ok` : 'GREEN');
await S.close();
process.exit(red ? 1 : 0);
