// How much do many rooms cost, and does the API feel it?
//
//   node scripts/rooms-load.mjs [rooms, usually 8] [players, usually 50] [seconds, usually 60]
//   node scripts/rooms-load.mjs memory [rooms, usually 200] [minutes, usually 10]
//   SLOWER=3 node scripts/rooms-load.mjs       an estimate of a core with a third of the speed
//   SLOWER=3,1 node scripts/rooms-load.mjs     only the games are slower, not the sockets (1,3: the other way round)
//   GAMES=thin-floor,ribbon-arena node scripts/rooms-load.mjs     only these live games
//   TABLES=42 node scripts/rooms-load.mjs      and so many games in turns, two people each, a move every 2 to 3 s
//
// The ceilings of services/rooms/room.js count here too: ROOMS_LIVE=60 ROOMS_LIVE_PEOPLE=600 for more.
//
// Starts the real API with its rooms process on an empty folder and a free port, and
// the players in a third process, so that their work is not counted. The first form
// prints, before and during: the part of a core of either process, memory, and what
// /api/health and a route with a database query take; then how late the steps came
// and the bytes of a player (what is in the messages, without the frames around it).
// The second opens and closes rooms one after the other and prints the memory, always
// soon after Node was made to collect its garbage, so that a rise means a leak.
//
// Lateness on Windows: a timer there wakes up to 15.6 ms late whatever the program
// does. So in this script alone a thread that watches the clock wakes the loop
// (`probe` below, loaded with --import; its own work is taken off the figures). What
// is left is our own work and other programs, which is what a Linux server shows with
// its ordinary timers. For the same reason the rooms run above other programs here,
// not below them as on the server. SLOWER: after every wake the loop does nothing for twice as
// long as everything since the last one took, so the loop and its rules for sending
// less often see a slower machine. The memory and the disk of a slower machine are
// not in it.

import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fork, spawn } from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import v8 from 'node:v8';
import vm from 'node:vm';
import { Worker, isMainThread } from 'node:worker_threads';

const me = fileURLToPath(import.meta.url), root = path.resolve(path.dirname(me), '..');
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const at = (list, part) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) * part)] ?? 0;
const ms = (n) => `${n.toFixed(1)} ms`, mb = (n) => `${Math.round(n / 1024 ** 2)} MB`, percent = (n) => `${(n * 100).toFixed(1)} %`;

/** Inside the API and the rooms process: writes down what they use, and wakes the loop on time. */
function probe() {
  const isRooms = /rooms\.js$/.test(process.argv[1] || '');
  if (!isRooms && !/server\.js$/.test(process.argv[1] || '')) return;
  const file = path.join(process.cwd(), isRooms ? 'use-rooms.json' : 'use-api.json');
  const shared = new Float64Array(new SharedArrayBuffer(16));       // when to wake, and what the waker has used, in ms
  let spun = 0, tidied = 0;
  v8.setFlagsFromString('--expose-gc');
  const tidy = vm.runInNewContext('gc');
  setInterval(() => {
    if (process.env.ROOMS_LOAD_TIDY && performance.now() - tidied > 20_000) { tidy(); tidied = performance.now(); }
    const { user, system } = process.cpuUsage(), { rss, heapUsed, external } = process.memoryUsage();
    const { active } = performance.eventLoopUtilization();
    fs.writeFileSync(file, JSON.stringify({ cpu: (user + system) / 1000 - shared[1] - spun, busy: active, at: performance.timeOrigin + performance.now(), rss, heapUsed, external }));
  }, 500).unref();
  if (!isRooms) return;
  try { os.setPriority(-7); } catch { /* not allowed here */ }
  os.setPriority = () => {};
  syncBuiltinESMExports();
  if (process.platform !== 'win32') return;
  // Windows looks 64 times a second which thread is at work and calls that its processor time. Our
  // loop wakes exactly twice as often, so it is caught always or never, and the figure can be five
  // times too large or too small. The time the loop did not rest is close to the truth here.
  process.threadCpuUsage = () => ({ user: performance.eventLoopUtilization().active * 1000, system: 0 });

  const waker = new Worker(`const { parentPort, workerData } = require('worker_threads');
    for (let last = 0, n = 0;;) {
      const t = workerData[0];
      if (t !== last && performance.timeOrigin + performance.now() >= t) { last = t; parentPort.postMessage(0); }
      if (++n % 100000 === 0) { const { user, system } = process.threadCpuUsage(); workerData[1] = (user + system) / 1000; }
    }`, { eval: true, workerData: shared });
  waker.unref();
  const later = globalThis.setTimeout, [games, sockets = games] = process.env.SLOWER.split(',').map(Number);
  let due = null, before = 0, writing = 0, rested = true;
  if (games !== 1 || sockets !== 1) {
    const { write } = net.Socket.prototype;
    net.Socket.prototype.write = function timed(...what) { const from = performance.now(), more = write.apply(this, what); writing += performance.now() - from; return more; };
  }
  waker.on('message', () => {
    // What was done while the loop rested, loading included, holds nobody up.
    if (rested) { before = performance.eventLoopUtilization().active; rested = false; }
    const run = due, start = performance.now();
    due = null;
    writing = 0;
    run?.();
    if (games === 1 && sockets === 1) return;
    const from = performance.now(), inGames = from - start - writing, all = performance.eventLoopUtilization().active - before;
    const wait = inGames * (games - 1) + (all - inGames) * (sockets - 1);
    while (performance.now() - from < wait);
    spun += performance.now() - from;
    before = performance.eventLoopUtilization().active;
  });
  globalThis.setTimeout = (what, wait, ...more) => {
    if (what.name === 'run' && wait > 8) rested = true;
    if (!(wait <= 8) || due) return later(what, wait, ...more);
    due = what;
    shared[0] = performance.timeOrigin + performance.now() + wait;
    return { unref() {} };
  };
}

// ── The players ─────────────────────────────────────────────────

let n = 0;
async function table(base) {
  const { connect } = await import('../tests/rooms/client.mjs');
  const { GAMES } = await import('../services/rooms/shared/games/list.js');
  const games = [];
  const rulesOf = async (id) => (await import(`../services/rooms/shared/games/${id}.js`)).default;
  const chosen = process.env.GAMES?.split(',');
  for (const [id, g] of Object.entries(GAMES)) if (g.kind === 'live' && (!chosen || chosen.includes(id)) && fs.existsSync(path.join(root, `services/rooms/shared/games/${id}.js`))) games.push({ id, seats: g.seats, rules: await rulesOf(id) });
  const inTurns = [];
  for (const id of ['chess', 'connect-four', 'reversi', 'checkers']) inTurns.push({ id, rules: await rulesOf(id) });
  const come = async () => {
    const who = { name: `Guest${++n}`, ip: `198.51.${(n >> 8) & 255}.${n & 255}` };
    // A busy PC has no buffer for a new connection now and then (ENOBUFS). That is no fault of ours.
    for (let again = 0; ; again++) try { return await connect(base, who); } catch (err) { if (again === 8) throw err; await sleep(500); }
  };
  /**
   * Somebody who plays like a computer player and sends as much as a page while a mouse
   * moves: 60 inputs a second as long as 64 pictures come, else 30.
   */
  const join = async (code, open) => {
    const p = await come();
    p.send(...(code ? ['join', { code }] : ['open', { isOpen: true, ...open }]));
    await p.until(() => p.room || p.last('no')?.code === 'FULL', 20_000);
    if (!p.room) return null;
    const { rules } = games.find((g) => g.id === p.room.game), mind = { level: 2, rand: n };
    let often = true, shown = 0, turns = 0;
    const play = setInterval(() => {
      if (p.closed) { clearInterval(play); return; }
      if (!often && ++turns % 2) return;
      if (['gather', 'result'].includes(p.room?.status) && !p.room.seats[p.seat]?.ready) p.send('ready', { on: true });
      if (p.playing && p.picture && p.seat >= 0) try { p.input(rules, rules.bot(p.state(rules), p.seat, mind)); } catch { /* the picture of a match that is over */ }
    }, 16);
    const ping = setInterval(() => { if (p.closed) clearInterval(ping); else p.ping(); often = p.pictures - shown > 42; shown = p.pictures; }, 1000);
    return p;
  };
  /** Two people at a game in turns: the move of an easy computer every 2 to 3 seconds, and once more after the end. */
  const pair = async (r) => {
    const { id, rules } = inTurns[r % inTurns.length], a = await come(), b = await come();
    a.send('open', { game: id, isOpen: true });
    await a.until(() => a.room, 20_000);
    b.send('join', { code: a.room.id });
    await b.until(() => b.room, 20_000);
    const ping = setInterval(() => { for (const p of [a, b]) if (!p.closed) p.ping(); }, 1000);
    const play = () => {
      if (a.closed || b.closed) { clearInterval(ping); return; }
      for (const p of [a, b]) {
        if (['gather', 'result'].includes(p.room?.status) && !p.room.seats[p.seat]?.ready) p.send('ready', { on: true });
        else if (p.playing && p.table?.turn === p.seat) p.send('move', { n: p.table.n, m: rules.bot({ ...p.table.view, seed: 1, lot: 1 }, p.seat, 1) });
      }
      setTimeout(play, 2000 + Math.random() * 1000);
    };
    play();
    return [a, b];
  };
  return { games, pair, room: async (r, most) => {
    const { id, seats } = games[r % games.length], size = Math.min(most, Math.max(...seats));
    const first = await join(null, { game: id, seats: Math.min(...seats.filter((s) => s >= size)) });
    if (!first) return null;
    return [first, ...await Promise.all(Array.from({ length: size - 1 }, () => join(first.room.id)))];
  } };
}

async function players([base, rooms, people, seconds]) {
  const { games, room, pair } = await table(base), all = [], atTables = [];
  let opened = 0;
  for (; opened < rooms; opened++) {
    // Some games have few seats, so the others get more people.
    const them = await room(opened, Math.ceil((people - all.length) / (rooms - opened) * 1.35));
    if (!them) break;
    all.push(...them.filter(Boolean));
  }
  const count = () => all.reduce((sum, p) => ({ in: sum.in + p.bytesIn, out: sum.out + p.bytesOut, pictures: sum.pictures + p.pictures }), { in: 0, out: 0, pictures: 0 });
  for (let r = 0; r < Number(process.env.TABLES || 0); r += 6) atTables.push(...(await Promise.all(Array.from({ length: Math.min(6, process.env.TABLES - r) }, (_, i) => pair(r + i)))).flat());
  await sleep(4000);
  const before = count(), from = performance.now();
  process.send({ opened, playing: all.filter((p) => p.playing).length, tables: atTables.filter((p) => p.playing).length / 2, games: games.map((g) => g.id) });
  await sleep(seconds * 1000);
  const after = count(), per = (what) => (after[what] - before[what]) / all.length / ((performance.now() - from) / 1000);
  process.send({ in: per('in'), out: per('out'), pictures: per('pictures'), lost: [...all, ...atTables].filter((p) => p.closed).length, late: all.filter((p) => p.margin < 0).length });
  process.exit(0);
}

/** One room after the other: four people come, play for a while and go. */
async function comers([base, rooms, minutes]) {
  const { room } = await table(base), every = (minutes * 60_000) / rooms;
  await Promise.all(Array.from({ length: Number(rooms) }, async (_, r) => {
    await sleep(r * every);
    const them = await room(r, 4);
    await sleep(15_000);
    for (const p of them || []) if (!p.closed) { p.send('leave'); await sleep(50); p.kill(); }
  }));
  process.exit(0);
}

// ── The measuring ───────────────────────────────────────────────

/** The part of all cores of this PC that everything together uses. */
function machine() {
  const sum = () => os.cpus().reduce(([idle, all], { times }) => [idle + times.idle, all + Object.values(times).reduce((a, b) => a + b)], [0, 0]);
  const [idle, all] = sum();
  return () => { const [i, a] = sum(); return 1 - (i - idle) / (a - all); };
}

async function main() {
  const forMemory = process.argv[2] === 'memory';
  const [rooms, people, seconds] = (forMemory ? [200, 10] : [8, 50, 60]).map((usual, i) => Number(process.argv[i + (forMemory ? 3 : 2)]) || usual);
  const { freePort } = await import('../tests/rooms/server.mjs');
  const { default: jwt } = await import('jsonwebtoken');
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'rooms-load-')), port = await freePort(), url = `http://127.0.0.1:${port}`;
  const { PATH, SystemRoot, TEMP, HOME, USERPROFILE, SLOWER = '1', ROOMS_LIVE, ROOMS_LIVE_PEOPLE, ROOMS_CONNECTIONS = '600' } = process.env;
  const api = spawn(process.execPath, ['--import', pathToFileURL(me).href, path.join(root, 'server.js')], {
    cwd, stdio: 'ignore',
    env: { PATH, SystemRoot, TEMP, HOME, USERPROFILE, SLOWER, PORT: String(port), NODE_ENV: 'development', CRONS: 'off', EDITOR_WORKER: 'off', ROOMS_PORT: '0', ROOMS_LIVE, ROOMS_LIVE_PEOPLE, ROOMS_CONNECTIONS, DOTENV_CONFIG_PATH: path.join(cwd, 'none.env'), VAULT_JWT_SECRET: 'load', ROOMS_LOAD: 'probe', ...(forMemory && { ROOMS_LOAD_TIDY: '1' }) },
  });
  const headers = { authorization: `Bearer ${jwt.sign({ scope: 'vault' }, 'load')}` };
  const get = async (way) => (await (await fetch(url + way, { headers })).json()).data;
  const use = () => ['api', 'rooms'].map((who) => { for (;;) try { return JSON.parse(fs.readFileSync(path.join(cwd, `use-${who}.json`), 'utf8')); } catch { /* it is being written */ } });
  const start = (kind, ...given) => fork(me, [kind, `ws://127.0.0.1:${port}`, ...given], { env: { ...process.env, ROOMS_LOAD: '' } });
  /** Asks both routes again and again for so long, and says what was used meanwhile. */
  const measure = async (time) => {
    const from = use(), all = machine(), health = [], base = [];
    for (const end = Date.now() + time; Date.now() < end; await sleep(60)) for (const [list, way] of [[health, '/api/health'], [base, '/api/admin/rooms/matches']]) { const t = performance.now(); await (await fetch(url + way, { headers })).arrayBuffer(); list.push(performance.now() - t); }
    const to = use(), part = (i, what) => percent((to[i][what] - from[i][what]) / (to[i].at - from[i].at));
    return { 'API, of a core': part(0, 'cpu'), 'rooms, of a core': SLOWER === '1' && process.platform !== 'win32' ? part(1, 'cpu') : 'not counted', 'rooms, loop busy': part(1, 'busy'), 'rooms, memory': mb(to[1].rss), 'health p50 / p99': `${ms(at(health, 0.5))} / ${ms(at(health, 0.99))}`, 'database p50 / p99': `${ms(at(base, 0.5))} / ${ms(at(base, 0.99))}`, 'the whole PC': percent(all()) };
  };
  try {
    for (let i = 0; ; i++) { await sleep(300); if (await get('/api/admin/rooms').then((d) => d?.on, () => false)) break; if (i > 100) throw new Error('the server does not start'); }
    await sleep(1500);
    if (forMemory) {
      const say = (when) => { const [, u] = use(); console.log(`${when}: ${mb(u.rss)}, of it in use by JavaScript ${mb(u.heapUsed)} and buffers ${mb(u.external)}`); };
      say('at the start');
      const them = start('comers', rooms, people);
      const from = Date.now(), timer = setInterval(() => say(`after ${Math.round((Date.now() - from) / 60_000)} min`), 60_000);
      await new Promise((done) => { them.once('exit', done); });
      clearInterval(timer);
      await sleep(25_000);
      say(`${rooms} rooms were opened and closed`);
      const { rooms: left, connections } = await get('/api/admin/rooms');
      console.log(`${left.length} rooms and ${connections} connections are left`);
      return;
    }
    const before = await measure(8000);
    const them = start('players', rooms, people, seconds), heard = [];
    them.on('message', (m) => heard.push(m));
    const ended = new Promise((done) => { them.once('exit', done); });
    while (!heard.length && them.exitCode === null) await sleep(100);
    if (!heard.length) throw new Error('the players could not come in');
    const during = await measure(seconds * 1000 - 3000), { tick } = await get('/api/admin/rooms');
    await ended;
    const [{ opened, playing, tables, games }, p] = heard;
    console.log(`${opened} rooms${opened < rooms ? `, then the server said that it is full` : ''} (${games.join(', ')}), ${playing} people playing${tables ? `, and ${tables} games in turns` : ''}, ${seconds} s, Node ${process.version}, ${os.cpus().length} cores${SLOWER === '1' ? '' : `, an estimate: ${SLOWER.includes(',') ? `the games take ${SLOWER.split(',')[0]} and the sockets ${SLOWER.split(',')[1]} times` : `everything takes ${SLOWER} times`} as long`}`);
    console.table({ before, during });
    console.log(`steps late: p50 ${ms(tick.late50)}, p99 ${ms(tick.late99)}, longest ${ms(tick.longest)}; the loop is busy ${percent(tick.load)} of the time, pictures at ${tick.rate} a second at most`);
    console.log(`a player: ${(p.in / 1024).toFixed(1)} KB/s in ${p.pictures.toFixed(0)} pictures, ${p.out.toFixed(0)} B/s out; ${p.lost} lost the line, ${p.late} with a late input at the end`);
  } finally {
    api.kill('SIGKILL');
    await sleep(2500);
    try { fs.rmSync(cwd, { recursive: true, force: true }); } catch { /* Windows lets go of it later */ }
  }
}

if (process.env.ROOMS_LOAD === 'probe') { if (isMainThread) probe(); }
else if (process.argv[2] === 'players') await players(process.argv.slice(3));
else if (process.argv[2] === 'comers') await comers(process.argv.slice(3));
else await main();
