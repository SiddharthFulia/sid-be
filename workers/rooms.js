// The rooms of /play: a process of its own, started by the API (services/rooms/handover.js),
// which hands it the sockets of the players. See services/rooms/README.md.

import http from 'http';
import os from 'os';
import logger from '../helpers/logger.js';
import { accept, checkConnections, closeConnections, conns } from '../services/rooms/connections.js';
import { loadGames } from '../services/rooms/games.js';
import { anyLive, everySecond, stepAll } from '../services/rooms/hall.js';
import { clock, lateStats, startLoop } from '../services/rooms/loop.js';
import { watchLoad } from '../services/rooms/hardest.js';
import { answerOwner } from '../services/rooms/owner.js';
import { forgetPid, readRooms, saveRooms, waitForThePrevious } from '../services/rooms/restart.js';
import { liveNow, rooms } from '../services/rooms/room.js';
import { closeStore, openStore } from '../services/rooms/store.js';
import { takeSecret } from '../services/rooms/tickets.js';
import { warmUp } from '../services/rooms/warm.js';

const MOST_MEMORY = 400 * 1024 ** 2;
const PORT = Number(process.env.ROOMS_PORT ?? 4005);
const born = Date.now();

let stopLoop = null, closing = false;
const tell = (message) => { if (process.connected) process.send(message, () => {}); };      // the API may be gone meanwhile

/** Writes the running rooms down first: whatever comes after may be cut short. */
async function end(why, { code = 0, save = true } = {}) {
  if (closing) return;
  closing = true;
  stopLoop?.();
  let kept = 0;
  if (stopLoop && save) try { kept = saveRooms(); } catch (err) { logger.error('[rooms] the running rooms could not be written down', err.message); }
  logger.info(`[rooms] ${why}, ${kept} rooms written down`);
  closeConnections();
  await Promise.race([Promise.all([closeStore(), new Promise((r) => { setTimeout(r, 200); })]), new Promise((r) => { setTimeout(r, 1500); })]);
  forgetPid();
  process.exit(code);
}
process.on('SIGTERM', () => end('SIGTERM'));
process.on('SIGINT', () => end('SIGINT'));
process.on('disconnect', () => end('the API is gone'));
if (process.connected === false) end('the API is gone');      // it went while this process was still being loaded
// Rooms that bring the process down right after a start are not tried again.
process.on('uncaughtException', (err) => { logger.error('[rooms] crashed', err?.stack || err); end('crash', { code: 1, save: Date.now() - born > 60_000 }); });

process.on('message', (m, socket) => {
  if (m?.t === 'secret') { takeSecret(m.secret); return; }
  // A visitor who left on the way comes without a socket.
  if (m?.t === 'conn') { if (socket && !closing) accept(m.req, socket, Buffer.from(m.head, 'base64')); else socket?.destroy(); } else if (m?.ask) tell({ answer: m.ask, ...answerOwner(m) });
});

// Also here, for the day nginx sends the players directly. Without the port everything else works.
const server = http.createServer((req, res) => { res.writeHead(404).end(); });
server.on('upgrade', (req, socket, head) => { socket.on('error', () => {}); if (closing) socket.destroy(); else accept(req, socket, head); });
let said = -Infinity;
server.on('error', (err) => {
  if (Date.now() - said > 3_600_000) { said = Date.now(); logger.warn(`[rooms] port ${PORT}: ${err.code}`); }
  setTimeout(listen, 5000).unref();
});
function listen() { if (PORT && !closing) server.listen({ port: PORT, host: '127.0.0.1', exclusive: true }); }

const figures = (memory) => {
  let players = 0;
  for (const room of rooms.values()) for (const m of room.members) if (m.conn && m.seat >= 0) players++;
  return { rooms: rooms.size, players, ...liveNow(), connections: conns.size, memory, full: clock.full, ...lateStats() };
};

function second() {
  everySecond();
  checkConnections();
  const memory = process.memoryUsage.rss();
  watchLoad(memory);
  if (memory > MOST_MEMORY) end(`${Math.round(memory / 1024 ** 2)} MB of memory`);
}
// By the clock on the wall, not by the steps: on a busy machine the loop may wake up only every few
// seconds and do 32 steps each time. Counted in steps the word would come too late, and the API would
// end a process that is alive, with every match in it.
const beat = () => { if (!closing) tell({ t: 'beat', figures: figures(process.memoryUsage.rss()) }); };

try { os.setPriority(10); } catch { /* not allowed here */ }
// Told to end while it is still being loaded: nothing more is begun. The thread of a store that is
// just being opened would hold up the end.
if (!closing) await waitForThePrevious();
const games = closing ? [] : await loadGames();
await warmUp(games, () => closing);
if (!closing) {
  openStore();
  const kept = readRooms();
  stopLoop = startLoop({ live: anyLive, step: stepAll, second });
  listen();
  tell({ t: 'ready', games: games.length, kept });
  setInterval(beat, 2000);
}
