// What only Linux with the real PM2 and the real RabbitMQ can show: who gets a signal, who is left
// behind, what the broker gives out again, and when PM2 gives up.
//
//   node tests/drain/linux.mjs                 STRESS_PM2=yes and RABBITMQ_REAL=amqp://… are needed
//   node tests/drain/linux.mjs --steps l,m     only these steps
//
// Each step says what it saw, then ok or not ok. Red at the end when one of them is not ok.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { onlyThere, processes } from './pm2.mjs';
import { startStand } from './stand.mjs';
import { Cut, Refused, secondsOf } from './work.mjs';
import Database from 'better-sqlite3';

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); }), started = Date.now();
const say = (text) => console.log(`${String(Math.round((Date.now() - started) / 1000)).padStart(4)} s ${text}`);
let red = 0;
const check = (good, text) => { if (!good) red += 1; say(`${good ? 'ok     ' : 'not ok '} ${text}`); return good; };
process.env.STRESS_PM2 ??= 'yes';
onlyThere();
const count = { all: 0, done: 0, lost: 0, hanging: 0, told: 0, 'line broke': 0, half: 0 };
const S = await startStand({ port: Number(process.env.PORT ?? 4179), name: 'linux', say });
const NAMES = ['sid-be', 'sid-be-consumer', 'sid-be-editor'];
const pm2 = async (...args) => { execFileSync('pm2', args, { stdio: 'ignore' }); };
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
  const wrong = r.state === 'done' && k.whole ? await k.whole(o, o.v, r).catch((err) => err.message) : null;
  count.all += 1; count[wrong ? 'half' : { done: 'done', gone: 'lost', 'still open': 'hanging', failed: 'told', refused: 'told', 'line broke': 'line broke' }[r.state] ?? 'lost'] += 1;
  return `${wrong ? `done, but ${wrong}` : r.state}${r.say ? `, the visitor reads "${String(r.say).slice(0, 140)}"` : ''}`;
};
/** The variables a process was started with, as the system keeps them. */
const surroundings = (pid) => { try { return fs.readFileSync(`/proc/${pid}/environ`, 'utf8').split('\0'); } catch { return []; } };
const tool = (pid) => below(pid).find((p) => /ff(mpeg|probe)/.test(p.what));
/** The long one that joins, not an ffprobe that is over in a few milliseconds. It has to have run for a moment. */
const joining = async (pid) => { const p = below(pid).find((x) => /(^|\/)ffmpeg /.test(x.what) && /libx264|concat/.test(x.what)); if (!p) return null; await sleep(400); return alive([p.pid]).length ? p : null; };
const only = process.argv.includes('--steps') ? process.argv[process.argv.indexOf('--steps') + 1].split(',') : null;
let did = 0;
const scene = async (title, f) => { if (only && !only.includes(title.split('.')[0])) return; did += 1; say(''); say(title); S.calm(); try { await f(); } catch (err) { check(false, `this step broke: ${err.message.split('\n')[0]}`); } };

await scene('a. An ordinary pm2 restart while the API has an ffmpeg at work, a room with a match and a training with a large file', async () => {
  const pid = S.hands.pid('sid-be'), feed = await give('feed'), learn = await give('learn'), join = await give('join');
  const ff = await until(25_000, () => joining(pid));
  check(ff, `the ffmpeg of the joining runs below the API: ${ff ? short(ff) : 'none came, so the lines about it prove nothing'}`);
  const kids = below(pid), from = Date.now(), ends = new Map(), dog = setInterval(() => { const now = new Set(processes().filter((p) => !/<defunct>/.test(p.what)).map((p) => p.pid)); for (const p of [{ pid, what: 'the API itself' }, ...kids]) if (!now.has(p.pid) && !ends.has(p.pid)) ends.set(p.pid, Date.now() - from); }, 15);
  await S.hands.restart({ only: ['sid-be'] });
  await S.hands.ready(`${S.base}/api/health`);
  clearInterval(dog);
  say(`  ended after: ${[{ pid, what: 'the API itself' }, ...kids].map((p) => `${short(p)} ${ends.has(p.pid) ? `${ends.get(p.pid)} ms` : 'NOT'}`).join(' | ')}`);
  check(!alive([pid, ...kids.map((p) => p.pid)]).length, 'nothing of the old tree is left over');
  if (ff) say(`  the API ended after ${ends.get(pid)} ms, its ffmpeg ${ends.has(ff.pid) ? `after ${ends.get(ff.pid)} ms` : 'not at all'}`);
  for (const o of [join, learn, feed]) { const e = await ending(o); check(e === 'done', `${o.kind}: ${e}`); }
});

await scene('b. The API alone is killed: are its children left behind?', async () => {
  const pid = S.hands.pid('sid-be'), learn = await give('learn'), feed = await give('feed'), join = await give('join');
  const ff = await until(25_000, () => joining(pid));
  await until(3000, () => below(pid).length >= 3);
  const kids = below(pid);
  check(kids.some((p) => /rooms\.js/.test(p.what)) && kids.some((p) => /mlRun|--permission/.test(p.what)) && ff && alive([ff.pid]).length, `the rooms, a training and an ffmpeg ran below it, else this would prove nothing: ${kids.map(short).join(' | ')}`);
  const programs = path.join(S.home, 'services', 'care', 'work', 'programs.js');
  if (ff && fs.existsSync(programs) && /'nice'/.test(fs.readFileSync(programs, 'utf8'))) {
    const ni = execFileSync('ps', ['-o', 'ni=', '-p', String(ff.pid)]).toString().trim(), io = execFileSync('ionice', ['-p', String(ff.pid)]).toString().trim();
    check(ni === '15' && /^idle/.test(io), `the ffmpeg gives way: nice ${ni}, disk ${io}`);
  }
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

await scene('f. Right after a deploy each process falls again and again: does it come back every time, and how long is it down in all?', async () => {
  const rooms = () => below(S.hands.pid('sid-be')).find((p) => /workers\/rooms\.js/.test(p.what))?.pid;
  // PM2 counts a fall only in the first time after a process was made or restarted by hand, and gives up after so many.
  // For the API it only counts one in the first second after its start, so that one falls as soon as it is there.
  const TURNS = [['sid-be-consumer', 'the consumer', 12, 1000], ['sid-be-editor', 'the editor', 12, 1000], ['rooms', 'the rooms', 7, 1000], ['sid-be', 'the API', 18, 0]];
  for (const [name, title, times, pause] of TURNS) {
    await pm2('startOrRestart', S.hands.file, '--update-env'); await S.hands.ready(`${S.base}/api/health`);
    if (name === 'rooms') await until(10_000, async () => rooms());
    const find = async () => { await S.hands.look(); return name === 'rooms' ? rooms() : S.hands.pid(name); };
    let kills = 0, down = 0, longest = 0;
    for (let i = 0; i < times; i += 1) {
      const pid = await find();
      if (!pid || !alive([pid]).length) break;
      const from = Date.now();
      process.kill(pid, 'SIGKILL'); kills += 1;
      // Back is a new process that is there. Asking PM2 takes a moment itself, so this is a little too long rather than too short.
      const back = await until(25_000, async () => { const now = await find(); return (now && now !== pid && alive([now]).length) || S.hands.known(name)?.status === 'errored'; });
      const took = Date.now() - from; down += took; longest = Math.max(longest, took);
      if (!back || S.hands.known(name)?.status === 'errored') break;
      await sleep(Math.max(0, pause - took));
    }
    await until(20_000, async () => { const now = await find(); return now && alive([now]).length; });
    const there = await find(), a = S.hands.known(name);
    check(kills === times && there && alive([there]).length && (!a || a.status === 'online'), `${title}: ${kills} of ${times} falls, down for ${(down / 1000).toFixed(1)} s in all, ${(longest / 1000).toFixed(1)} s the longest${a ? `, PM2 says ${a.status} after ${a.restarts} starts` : ''}`);
    if (a && a.status !== 'online') await S.hands.restart({ only: [name] });
    await S.hands.ready(`${S.base}/api/health`);
  }
  for (const k of ['prepare', 'chat', 'learn', 'join', 'video']) { const e = await ending(await give(k), 90_000); check(e === 'done', `${k} afterwards: ${e}`); }
  await sleep(Math.max(0, 31_000 - 5000));
  const words = fs.existsSync(`${process.env.HOME}/.pm2/pm2.log`) ? fs.readFileSync(`${process.env.HOME}/.pm2/pm2.log`, 'utf8') : '';
  say(`  PM2's log says ${(words.match(/Reset the restart delay/g) ?? []).length} times that a pause begins anew`);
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
  pm2('delete', 'all'); pm2('start', file); await S.hands.ready(`${S.base}/api/health`);
  say(`  old: ${await pick()}`);
  for (const k of [1, 2]) { pm2('startOrRestart', S.hands.file, '--update-env'); await S.hands.ready(`${S.base}/api/health`); say(`  after startOrRestart ${k}: ${await pick()}`); }
  const now = await pick();
  check(wanted.every((a) => now.includes(`${a.name}: kill_timeout ${a.kill_timeout}, treekill ${a.treekill ?? 'as PM2 has it'}`) || (a.treekill === undefined && now.includes(`${a.name}: kill_timeout ${a.kill_timeout}, treekill true`))), 'the values of the file are in force');
});

await scene('i. A program that is stopped on purpose: does it stay stopped, and does PM2 say so?', async () => {
  // PM2 writes "will restart in 100ms" for every end, also for one that was asked for, and care.sh goes by the status it reads.
  const name = 'sid-be-consumer', read = [];
  for (let i = 0; i < 8; i += 1) {
    await pm2('stop', name);
    await sleep(i % 2 ? 1500 : 100); await S.hands.look();
    const a = S.hands.known(name); read.push(`${a?.status}${a?.pid && alive([a.pid]).length ? ' and runs' : ''}`);
    await pm2('start', name); await sleep(700);
  }
  check(read.every((r) => r === 'stopped'), `after pm2 stop, 8 times: ${[...new Set(read)].map((r) => `${read.filter((x) => x === r).length} ${r}`).join(', ')}`);
  await S.hands.look(); check(S.hands.known(name)?.status === 'online', `after pm2 start: ${S.hands.known(name)?.status}`);
});

await scene('j. After many falls PM2 waits longer and longer: what brings a program back at once in such a wait?', async () => {
  // PM2 6, lib/God: while it waits, "pm2 restart" only says that the old process "already exists" and leaves the wait as it is.
  const name = 'sid-be-consumer', now = async () => { await S.hands.look(); return S.hands.pid(name); };
  const back = (old) => until(25_000, async () => { const pid = await now(); return pid && pid !== old && alive([pid]).length; });
  const WAYS = [
    ['pm2 restart', () => pm2('restart', name)],
    ['pm2 startOrRestart, as a deploy does it', () => pm2('startOrRestart', S.hands.file, '--update-env')],
    ['pm2 stop and then pm2 start', async () => { await pm2('stop', name); await pm2('start', name); }],
    ['pm2 stop and then pm2 restart, as care.sh does it', async () => { await pm2('stop', name); await pm2('restart', name); }],
    ['pm2 startOrRestart with other settings', () => pm2('startOrRestart', other, '--update-env')],
  ];
  // A deploy that brings new settings, while PM2 lets the program wait: do they count from then on?
  const other = path.join(S.run, 'other.config.cjs'), { apps } = createRequire(import.meta.url)(S.hands.file);
  fs.writeFileSync(other, `module.exports = ${JSON.stringify({ apps: apps.map((a) => (a.name === name ? { ...a, kill_timeout: 4321, env: { ...a.env, STRESS_NEW: 'yes' } } : a)) })};`);
  for (const [title, act] of WAYS) {
    await pm2('stop', name); await pm2('start', name);
    let alone = 0;
    for (let i = 0; i < 9; i += 1) { const pid = await now(), at = Date.now(); if (!pid) break; process.kill(pid, 'SIGKILL'); await back(pid); alone = Date.now() - at; }
    const pid = await now(); if (pid) process.kill(pid, 'SIGKILL');
    await sleep(300);
    const at = Date.now(), failed = await act().then(() => false, () => true);
    await back(pid);
    const took = Date.now() - at;
    say(`  ${title}: ${failed ? 'PM2 refused it' : 'PM2 took it'}, back after ${(took / 1000).toFixed(1)} s. By itself it took ${(alone / 1000).toFixed(1)} s the time before`);
    await S.hands.ready(`${S.base}/api/health`);
    const first = await now(); await sleep(7000);
    check(first && (await now()) === first && alive([first]).length, `${title}: it runs, and is not started a second time`);
    if (/^pm2 stop/.test(title)) check(!failed && took < 2500, 'this way nobody waits for PM2');
    if (/other settings/.test(title)) {
      const a = JSON.parse(execFileSync('pm2', ['jlist'], { maxBuffer: 2 ** 26, env: { ...process.env, PM2_DISCRETE_MODE: 'true' } }).toString().replace(/^[^[]*(?=\[)/, '')).find((x) => x.name === name);
      say(`  the settings of that deploy: kill_timeout ${a.pm2_env.kill_timeout === 4321 ? 'is the new one' : `is still ${a.pm2_env.kill_timeout}`}, the new variable ${surroundings(first).includes('STRESS_NEW=yes') ? 'is there' : 'is NOT there'}`);
      await pm2('startOrRestart', S.hands.file, '--update-env'); await S.hands.ready(`${S.base}/api/health`);
    }
  }
});

await scene('k. Settings for the memory of the API alone: who has them, and do they go when they are taken out again?', async () => {
  const { apps } = createRequire(import.meta.url)(S.hands.file), mine = apps.find((a) => a.name === 'sid-be').env, names = Object.keys(mine).filter((n) => n.startsWith('MALLOC_'));
  if (!names.length) { say('  this version has none'); return; }
  const has = (pid) => surroundings(pid).filter((x) => x.startsWith('MALLOC_')), file = (name, change) => { const f = path.join(S.run, name); fs.writeFileSync(f, `module.exports = ${JSON.stringify({ apps: apps.map((a) => (a.name === 'sid-be' ? { ...a, env: change({ ...a.env }) } : a)) })};`); return f; };
  // A copy of the database two seconds after the start, which is usually made in the night.
  await pm2('startOrRestart', file('copies.config.cjs', (env) => ({ ...env, COPIES: 'on', COPIES_SOON_SECONDS: '2' })), '--update-env');
  await S.hands.ready(`${S.base}/api/health`);
  const api = S.hands.pid('sid-be'), own = processes().find((p) => p.pid === api)?.what, seen = new Map();
  // Between its birth and its own program a child is still a copy of the API, so each is read until it is gone and the last word counts.
  const watch = setInterval(() => {
    const all = processes(), ours = new Set(NAMES.map(S.hands.pid));
    for (let n = -1; n !== ours.size;) { n = ours.size; for (const p of all) if (ours.has(p.ppid)) ours.add(p.pid); }
    for (const p of all) if (ours.has(p.pid) && p.pid !== api && p.what !== own && !/<defunct>/.test(p.what)) { const env = surroundings(p.pid); if (env.length > 1) seen.set(p.pid, { what: p.what, has: env.filter((x) => x.startsWith('MALLOC_')) }); }
  }, 60);
  const some = []; for (const k of ['join', 'learn', 'feed', 'tool', 'chat']) some.push(await give(k));
  for (const o of some) { const e = await ending(o, 90_000); check(e === 'done', `${o.kind}: ${e}`); }
  clearInterval(watch);
  check(names.every((n) => has(api).includes(`${n}=${mine[n]}`)), `the API has ${has(api).join(', ') || 'none of them'}`);
  const kinds = { 'the rooms': /rooms\.js/, 'an ffmpeg': /(^|\/)ffmpeg /, 'a training': /mlRun|--permission/, 'the copy of the database': /databaseCopy/, 'the consumer': /consumers\/index/, 'the editor': /videoEditor/ };
  for (const [title, like] of Object.entries(kinds)) { const these = [...seen.values()].filter((p) => like.test(p.what)); check(these.length && these.every((p) => !p.has.length), `${title}: ${these.length ? `${these.length} seen, ${these.filter((p) => p.has.length).length} of them with the settings` : 'none was seen, so this proves nothing'}`); }
  const rest = [...seen.values()].filter((p) => p.has.length); if (rest.length) say(`  with the settings: ${rest.map(short).join(' | ')}`);
  // And back: the next version has them no more.
  const without = file('without.config.cjs', (env) => Object.fromEntries(Object.entries(env).filter(([n]) => !n.startsWith('MALLOC_'))));
  await pm2('startOrRestart', without, '--update-env'); await S.hands.ready(`${S.base}/api/health`);
  say(`  taken out of the file, then startOrRestart --update-env as in a deploy: ${has(S.hands.pid('sid-be')).length ? `the API STILL has ${has(S.hands.pid('sid-be')).join(', ')}` : 'the API has none any more'}`);
  await pm2('delete', 'sid-be'); await pm2('start', without); await S.hands.ready(`${S.base}/api/health`);
  check(!has(S.hands.pid('sid-be')).length, 'taken out, then pm2 delete and start: the API has none any more');
  await pm2('startOrRestart', S.hands.file, '--update-env'); await S.hands.ready(`${S.base}/api/health`);
  check(names.every((n) => has(S.hands.pid('sid-be')).includes(`${n}=${mine[n]}`)), 'put in again with startOrRestart: the API has them');
});

/** data/sid.db in the state of a good copy: one file, without a log beside it. PM2 has stopped all three before. */
const asCopy = async (i) => {
  const data = path.join(S.home, 'data'), file = path.join(data, 'sid.db'), copy = path.join(S.run, `copy-${i}.db`), aside = path.join(data, `set-aside-${i}`);
  const from = new Database(file); await from.backup(copy); from.close();
  const made = new Database(copy); made.pragma('journal_mode = DELETE'); made.close();
  fs.mkdirSync(aside);
  for (const n of ['sid.db', 'sid.db-wal', 'sid.db-shm']) if (fs.existsSync(path.join(data, n))) fs.renameSync(path.join(data, n), path.join(aside, n));
  fs.copyFileSync(copy, file);
  return file;
};
const starts = (from) => NAMES.map((n) => S.hands.starts(n, from)).join(', ');
const words = () => { try { return fs.statSync(S.log).size; } catch { return 0; } };

await scene('l. Going back to a copy of the database, as services/dbCopies/index.js says it: do all three begin again, each time?', async () => {
  let well = 0; const all = 8;
  for (let i = 1; i <= all; i += 1) {
    S.letGo(); await pm2('stop', ...NAMES); await asCopy(i);
    const from = S.hands.written(), log = words(), at = Date.now();
    await pm2('restart', ...NAMES);
    const dead = await S.dead(30_000), took = ((Date.now() - at) / 1000).toFixed(1), why = S.errors(log);
    if (!dead.length) well += 1;
    if (dead.length || why) say(`  time ${i}: ${dead.length ? `"online" and never began: ${dead.join(', ')}` : `all three have begun after ${took} s`}; started ${starts(from)} times; ${why || 'no error in the log'}`);
    if (dead.length) { await pm2('restart', ...dead); await S.dead(30_000); }
  }
  check(well === all, `${well} of ${all} times all three began by themselves`);
  await S.hands.ready(`${S.base}/api/health`);
  for (const k of ['chat', 'tool', 'video']) { const e = await ending(await give(k)); check(e === 'done', `${k} afterwards: ${e}`); }
});

await scene('m. Another program has the database in its hands for 20 seconds while all three start on such a copy', async () => {
  S.letGo(); await pm2('stop', ...NAMES); const file = await asCopy('m');
  const other = new Database(file), free = S.holdsBack('the database was held'); other.exec('BEGIN IMMEDIATE');
  const from = S.hands.written(), log = words();
  await pm2('restart', ...NAMES);
  const soon = await S.dead(3000, true);
  check(soon.length === 3, `none can begin as long as it is held, and this test sees that: ${soon.join(', ') || 'all have begun, so this proves nothing'}`);
  await sleep(17_000); other.exec('COMMIT'); other.close(); free();
  const at = Date.now(), dead = await S.dead(40_000);
  say(`  started ${starts(from)} times; ${S.errors(log) || 'no error in the log'}`);
  check(!dead.length, dead.length ? `40 s after it was let go this is "online" and has never begun: ${dead.join(', ')}` : `all three have begun by themselves, ${((Date.now() - at) / 1000).toFixed(1)} s after it was let go`);
  if (dead.length) { await pm2('restart', ...dead); await S.dead(30_000); }
  await S.hands.ready(`${S.base}/api/health`);
  for (const k of ['chat', 'tool']) { const e = await ending(await give(k)); check(e === 'done', `${k} afterwards: ${e}`); }
});

await scene('n. A file is missing for 15 seconds while all three start: does PM2 try again and again, and do they begin once it is there?', async () => {
  const file = path.join(S.home, 'helpers', 'logger.js'), away = `${file}.away`, from = S.hands.written(), log = words();
  const free = S.holdsBack('a file was missing'); fs.renameSync(file, away);
  try { await pm2('restart', ...NAMES); const soon = await S.dead(3000, true); check(soon.length === 3, `none can begin without it, and this test sees that: ${soon.join(', ') || 'all have begun, so this proves nothing'}`); await sleep(12_000); } finally { fs.renameSync(away, file); free(); }
  const tries = NAMES.map((n) => S.hands.starts(n, from)), at = Date.now(), dead = await S.dead(40_000);
  check(tries.every((n) => n > 3), `PM2 started them ${tries.join(', ')} times in those 15 s; ${S.errors(log) || 'no error in the log'}`);
  check(!dead.length, dead.length ? `40 s after it was back this has never begun: ${dead.join(', ')}` : `all three have begun by themselves, ${((Date.now() - at) / 1000).toFixed(1)} s after it was back; the longest wait of PM2 would be 15 s`);
  if (dead.length) { await pm2('restart', ...dead); await S.dead(30_000); }
  await S.hands.ready(`${S.base}/api/health`);
  for (const k of ['chat', 'tool']) { const e = await ending(await give(k)); check(e === 'done', `${k} afterwards: ${e}`); }
});

say(''); say(`In all ${count.all} orders: ${Object.entries(count).slice(1).map(([k, n]) => `${n} ${k}`).join(', ')}`); if (!did) { red += 1; say('None of these steps is there, so nothing was tested'); } say(red ? `RED: ${red} not ok` : 'GREEN');
await S.close();
process.exit(red ? 1 : 0);
