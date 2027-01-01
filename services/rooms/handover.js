// The API's side of the rooms. It starts their process (workers/rooms.js) and hands it
// the sockets of the players. After that no byte of a room passes the API.
//
// Nothing in here may hurt the API: a rooms process that is not there, hangs or dies
// again and again costs a visitor of /play a 503 and nobody else anything.

import { fork } from 'child_process';
import { fileURLToPath } from 'url';
import logger from '../../helpers/logger.js';
import { MOST, allowed, isRooms, turnAway } from './doors.js';
import { groupOf, theSecret } from './tickets.js';

const FILE = fileURLToPath(new URL('../../workers/rooms.js', import.meta.url));
const HEAP = '--max-old-space-size=320';
const NEW = { aSecond: 100, atOnce: 300 };     // connections. After a restart everybody comes back at the same time
const OF_ADDRESS = { aSecond: 2, atOnce: 2 * MOST.ofAddress, known: 20_000 };
const ON_THE_WAY = 200;                        // sockets that are being handed over
const [SOON, LATEST] = [1000, 15_000];         // ms until the next start. Players wait for a match for 15 s, and PM2 waits no longer either
const STEADY = 60_000;                         // one that lived so long fell for another reason than the one before it
const LOOK = 5000, SILENT = 3;                 // so many looks without a word from the process: it hangs
const START = 30_000;                          // ms it may take to get ready. It waits 4 s for the one before it

let child = null, ready = false, stopping = false, pause = 0, born = 0, next = null, silent = 0;
let figures = null;
let tokens = NEW.atOnce, filled = Date.now();
const leaving = new Set();                     // sockets on their way
const asked = new Map(); let asks = 0;

/** How long after this fall the next one starts: it lived so long, and before it they waited so long. */
export const pauseAfter = (lived, before) => (lived > STEADY || !before ? SOON : Math.min(before * 2, LATEST));

function ended(why) {
  // The socket whose arrival it did not confirm any more: Node would keep that one open for
  // ever. The field is Node's own; without it there is only the leak, and a test that says so.
  const last = child?._pendingMessage;
  if (last?.handle?.close) { child._pendingMessage = null; last.handle.close(); }
  child = null;
  ready = false;
  figures = null;
  for (const socket of leaving) socket.destroy();
  leaving.clear();
  for (const { fail, timer } of asked.values()) { clearTimeout(timer); fail(new Error('The rooms are being started.')); }
  asked.clear();
  if (stopping) return;
  pause = pauseAfter(Date.now() - born, pause);
  logger.warn(`[rooms] the process ended (${why}), the next one starts in ${pause / 1000} s`);
  next = setTimeout(startRooms, pause);
  next.unref();
}

export function startRooms() {
  if (child || stopping || process.env.ROOMS === 'off') return;
  born = Date.now();
  silent = 0;
  let mine;
  try { mine = fork(FILE, [], { execArgv: [...process.execArgv.filter((a) => !a.startsWith('--inspect')), HEAP] }); } catch (err) { ended(err.message); return; }
  child = mine;
  mine.send({ t: 'secret', secret: theSecret() }, () => {});      // before the first socket
  const gone = (why) => { if (child === mine) ended(why); };
  mine.on('error', (err) => { logger.warn(`[rooms] ${err.message}`); if (!mine.pid) gone(err.message); });
  mine.on('exit', (code, signal) => gone(signal || `code ${code}`));
  mine.on('message', (m) => {
    silent = 0;
    if (m.t === 'ready') { ready = true; logger.info(`[rooms] ready: ${m.games} games, ${m.kept} rooms go on`); }
    else if (m.t === 'beat') figures = m.figures;
    else if (m.answer && asked.has(m.answer)) { const { done, timer } = asked.get(m.answer); clearTimeout(timer); asked.delete(m.answer); done(m); }
  });
  mine.on('disconnect', () => { if (child === mine) ready = false; });
}

function mayCome() {
  const now = Date.now();
  tokens = Math.min(NEW.atOnce, tokens + ((now - filled) / 1000) * NEW.aSecond);
  filled = now;
  if (tokens < 1) return false;
  tokens -= 1;
  return true;
}
// The same for every address, before anybody is counted in the pot of all: else one alone could
// keep it empty. Who was not here for a while has a full pot again and is forgotten, so there
// are two maps, and every so often the older one goes.
let pots = new Map(), older = new Map(), turned = Date.now();
function mayComeFrom(address) {
  const now = Date.now();
  if (now - turned > (OF_ADDRESS.atOnce / OF_ADDRESS.aSecond) * 1000 || pots.size >= OF_ADDRESS.known) { older = pots; pots = new Map(); turned = now; }
  const pot = pots.get(address) || older.get(address) || { left: OF_ADDRESS.atOnce, at: now };
  pot.left = Math.min(OF_ADDRESS.atOnce, pot.left + ((now - pot.at) / 1000) * OF_ADDRESS.aSecond);
  pot.at = now;
  pots.set(address, pot);
  if (pot.left < 1) return false;
  pot.left -= 1;
  return true;
}
const sizeOf = (list) => list.reduce((sum, text) => sum + text.length + 2, 0);

export function initRooms(server) {
  server.on('upgrade', (req, socket, head) => {
    if (!isRooms(req.url)) return undefined;
    socket.on('error', () => {});
    if (!allowed(req.headers)) return turnAway(socket, 403, 'Forbidden');
    if (sizeOf(req.rawHeaders) > MOST.header || head.length > MOST.header) return turnAway(socket, 431, 'Request Header Fields Too Large');
    // Nothing is counted while they are not there: after a restart everybody tries a few times.
    if (!ready || !child?.connected) return turnAway(socket, 503, 'Service Unavailable');
    if (!mayComeFrom(groupOf(req.headers))) return turnAway(socket, 429, 'Too Many Requests');
    if (leaving.size >= ON_THE_WAY || figures?.connections >= MOST.all || !mayCome()) return turnAway(socket, 503, 'Service Unavailable');
    return handOver(req, socket, head);
  });
  // A process whose loop stands still, or that never gets ready, would keep everybody waiting for ever.
  setInterval(() => {
    if (!child || stopping || (ready ? ++silent <= SILENT : Date.now() - born < START)) return;
    logger.error(`[rooms] the process does not ${ready ? 'answer any more' : 'get ready'}`);
    ready = false;
    child.kill('SIGKILL');
  }, LOOK).unref();
}

function handOver(req, socket, head) {
  const { method, url, headers } = req;
  // Node counts a socket that went to a child as open until the child says otherwise, and
  // server.close() waits for it. Without `server` it is not counted there, and destroy()
  // takes what is left of it here, an empty shell, off the API's own list.
  socket.server = null;
  // Until the child has confirmed it, the socket is open in both processes. What the API
  // still read of it, a page's hello for instance, would be lost. pause() is not enough:
  // it only stops handing on. The field is Node's own.
  socket._handle?.readStop?.();
  leaving.add(socket);
  const gone = () => { leaving.delete(socket); socket.destroy(); };
  try { child.send({ t: 'conn', req: { method, url, headers }, head: head.toString('base64') }, socket, gone); } catch (err) { logger.warn(`[rooms] a socket could not be handed over: ${err.message}`); gone(); }
}

/** What the process said about itself last, or null. */
export const roomsFigures = () => figures;

/** Asks the process something for the owner's page. */
export const askRooms = (what, more = {}) => new Promise((done, fail) => {
  if (!ready || !child?.connected) { fail(new Error('The rooms are being started.')); return; }
  const ask = ++asks;
  asked.set(ask, { done, fail, timer: setTimeout(() => { asked.delete(ask); fail(new Error('The rooms did not answer.')); }, 3000) });
  child.send({ ask, what, ...more }, () => {});
});

/** Lets the rooms write themselves down and end. Resolves when they have, after 4 seconds at the latest. */
export function stopRooms() {
  stopping = true;
  ready = false;
  clearTimeout(next);
  const mine = child;
  if (!mine || mine.exitCode !== null || mine.signalCode) return Promise.resolve();
  return new Promise((done) => {
    const late = setTimeout(() => { mine.kill('SIGKILL'); done(); }, 4000);
    mine.once('exit', () => { clearTimeout(late); done(); });
    if (mine.connected) mine.disconnect();
  });
}
