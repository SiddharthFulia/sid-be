// The real API with its rooms process, on an empty folder and a port of its own.
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { askToEnd, endOurs, taken } from '../endItself.mjs';
import { connect, sleep } from './client.mjs';
import { TEST_GAMES } from './preload.mjs';

export { sleep } from './client.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
const preload = pathToFileURL(path.join(here, 'preload.mjs')).href;
const versions = Object.fromEntries(Object.entries(TEST_GAMES).map(([id, g]) => [id, g.v]));

export const freePort = () => new Promise((done) => {
  const look = () => { const port = 30_000 + randomInt(20_000), s = net.createServer().once('error', look).listen(port, '127.0.0.1', () => s.close(() => done(port))); };
  look();
});

export async function startServer(settings = {}) {
  const cwd = settings.cwd || fs.mkdtempSync(path.join(os.tmpdir(), 'rooms-test-')), port = await freePort();
  let signals = 0;
  const S = { cwd, port, ws: `ws://127.0.0.1:${port}`, root: `http://127.0.0.1:${port}`, api: null, log: '' };
  S.start = async (extra = {}) => {
    const signal = path.join(cwd, `signal-${++signals}`);
    const env = {
      PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE,
      PORT: String(port), NODE_ENV: 'development', CRONS: 'off', EDITOR_WORKER: 'off', ROOMS_PORT: '0', ROOMS_LIVE: '60', ROOMS_LIVE_PEOPLE: '600', ROOMS_CONNECTIONS: '600', DOTENV_CONFIG_PATH: path.join(cwd, 'none.env'), VAULT_JWT_SECRET: 'test-secret', TEST_SIGNAL: signal, ...settings.env, ...extra,
    };
    for (const key of Object.keys(env)) if (env[key] === undefined) delete env[key];
    const from = Date.now(), api = spawn(process.execPath, ['--import', preload, path.join(root, 'server.js')], { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
    for (const s of [api.stdout, api.stderr]) s.on('data', (d) => { S.log += d; });
    api.signal = () => fs.writeFileSync(signal, '');      // SIGINT for the API and its rooms, both at once
    api.swell = () => fs.writeFileSync(`${signal}-memory`, '');
    api.ended = new Promise((done) => { api.once('exit', (code, sig) => { api.life = { from, to: Date.now() }; done(sig || code); }); });
    S.api = api;
    await S.until('the API', async () => (await fetch(`${S.root}/api/health`)).ok);
  };
  S.until = async (what, test, ms = 30_000) => {
    const end = Date.now() + ms; let wrong;
    for (;;) {
      try { const v = await test(); if (v) return v; } catch (err) { wrong = err; }
      if (Date.now() > end) throw new Error(`timed out: ${what} ${wrong?.message || ''}\n${S.log.slice(-3000)}`);
      await sleep(60);
    }
  };
  /** Waits until so many rooms processes were ready, the ones before included. */
  S.ready = (times = 1) => S.until(`rooms ready ${times}`, () => S.log.split('[rooms] ready:').length > times, 60_000);
  S.pid = () => { try { return Number(fs.readFileSync(path.join(cwd, 'data/rooms.pid'), 'utf8')); } catch { return 0; } };
  /** The rooms process dies without a word. */
  S.endRooms = () => askToEnd(cwd, S.pid());
  // Every player gets an address of their own, so that tests don't share limits.
  let players = 0;
  S.player = (options = {}) => connect(S.ws, { ip: `198.51.${Math.floor(++players / 250)}.${(players % 250) + 1}`, ...options, games: { ...versions, ...options.games } });
  S.stop = async () => {
    const pid = S.pid();
    if (S.api.exitCode === null && !S.api.signalCode) { S.api.kill('SIGKILL'); await S.api.ended; }
    // Without a pid they went in good order. One that is still there after a while hangs, or the number belongs to somebody else by now.
    if (pid && !await S.until('the rooms process is gone', () => !taken(pid), 8000).catch(() => false)) console.log(`process ${pid}, of the rooms: ${endOurs(pid, { parent: S.api.pid, life: S.api.life, script: 'rooms.js', folder: cwd })}`);
    // Windows lets go of the folder of a process that was killed a little later. It lies in the temp folder, so that's no reason to fail.
    if (!settings.cwd) await S.until('the folder is free', () => { fs.rmSync(cwd, { recursive: true, force: true }); return true; }, 10_000).catch((err) => { console.log(`left behind: ${err.message.split('\n')[0]}`); });
  };
  await S.start();
  if (settings.env?.ROOMS !== 'off') await S.ready();
  return S;
}

/** Two players in one room of this game, both ready; comes back when the match runs. */
export async function twoIn(S, game = 'test-live', { options = {}, ...room } = {}) {
  const a = await S.player({ name: 'Ada' }), b = await S.player({ name: 'Ben' });
  a.send('open', { game, isOpen: true, watch: true, seats: 2, options, ...room });
  await a.until(() => a.room);
  b.send('join', { code: a.room.isOpen ? a.room.id : a.room.key });
  if (!a.room.isOpen) { await a.until(() => a.room.asks.length); a.send('answer', { who: a.room.asks[0].pid, yes: true }); }
  await b.until(() => b.room);
  a.send('ready', { on: true });
  b.send('ready', { on: true });
  return { a, b, begun: async () => { await Promise.all([a, b].map((p) => p.until(() => p.playing))); return { a, b }; } };
}
