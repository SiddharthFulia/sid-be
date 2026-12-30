// The connections of the rooms process: how many, how much each may say, and which of
// them are not really there any more.

import { performance } from 'perf_hooks';
import { WebSocketServer } from 'ws';
import logger from '../../helpers/logger.js';
import { MOST, allowed, groupOf, isRooms, turnAway } from './doors.js';
import { heardBytes, heardText, hungUp } from './hall.js';
import { clock } from './loop.js';
import { tellRoom } from './room.js';
import { BIN, LIMITS, ticks } from './shared/protocol.js';
import { refuse } from './wire.js';

// What one connection may send: so much more every second, and so much at once, for
// a line that stood still for a moment.
const INPUTS = [LIMITS.inputs, 2 * LIMITS.inputs], TEXTS = [LIMITS.controls, 2 * LIMITS.controls], PINGS = [2, 8];
const FLOOD = { frames: 400, bytes: 64 * 1024 };        // in one second: nobody of ours
const HELLO = ticks(5), READS_NOTHING = ticks(10);
const [ASK, GIVE_UP] = [10, 25];                        // seconds without a byte
const UNANSWERED = 15;                                  // pings
const [NOW_AND_THEN, MOVED, NOT_BEFORE] = [10, 30, ticks(10)];   // seconds between pings of who does not play; ms and time until others hear of a new delay
const WRONG = 5;                                        // messages in a minute

const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false, clientTracking: false, maxPayload: LIMITS.message, maxFragments: 16, maxBufferedChunks: 128 });
export const conns = new Set();
const near = new Map();           // address -> how many connections
let unknown = null;               // does the newest one come without an address?
export const addressesUnknown = () => unknown === true;

/** `req`: { method, url, headers }. `address`: the other end of the socket. */
export function accept(req, socket, head, address) {
  if (!isRooms(req.url)) return turnAway(socket, 404, 'Not Found');
  if (!allowed(req.headers)) return turnAway(socket, 403, 'Forbidden');
  if (conns.size >= MOST.all) return turnAway(socket, 503, 'Service Unavailable');
  const group = groupOf(address, req.headers), many = near.get(group) || 0;
  if (!group && unknown === null) logger.warn('[rooms] nginx does not say who comes (X-Real-IP): no limits for an address');
  unknown = !group;
  if (many >= 2 * MOST.ofAddress) return turnAway(socket, 429, 'Too Many Requests');
  return wss.handleUpgrade(req, socket, head, (ws) => connected(ws, socket, group, many));
}

function connected(ws, sock, address, many) {
  sock.setNoDelay(true);
  const conn = {
    ws, sock, address, key: null, name: '', look: {}, games: null, room: null, member: null, ask: null, listed: -Infinity,
    missed: 0, born: clock.tick, inputs: INPUTS[1], texts: TEXTS[1], pings: PINGS[1], frames: 0, bytes: 0, quiet: 0, wrong: 0,
    trip: 0, trips: [], unanswered: 0,        // ms there and back, as this side measured it
    ms: null, toldAt: 0, age: 0,              // what the others are told of it
  };
  conns.add(conn);
  if (address) near.set(address, many + 1);
  ws.on('error', () => {});
  ws.on('close', () => {
    conns.delete(conn);
    const left = near.get(address) - 1;
    if (left > 0) near.set(address, left); else near.delete(address);
    hungUp(conn);
  });
  if (many >= MOST.ofAddress) { refuse(conn, 'hello', 'MANY', 'The games are open in many tabs here already. Close one first.'); hangUp(conn, 1008); return; }
  const frame = () => { if (++conn.frames > FLOOD.frames) ws.terminate(); };
  ws.on('ping', frame);
  ws.on('pong', (data) => { frame(); answered(conn, data); });
  ws.on('message', (data, isBinary) => { frame(); if (ws.readyState === 1) heard(conn, data, isBinary); });
}

function heard(conn, data, isBinary) {
  let ours;
  try {
    if (!isBinary) {
      if (--conn.texts < 0) { if (conn.texts === -1) refuse(conn, '', 'RATE', 'Not so fast.'); return; }
      ours = heardText(conn, data.toString());
      if (conn.key && !conn.trips.length && !conn.unanswered) ping(conn);
    } else {
      if (data[0] === BIN.INPUT ? --conn.inputs < 0 : --conn.pings < 0) return;
      ours = heardBytes(conn, data);
    }
  } catch (err) { logger.error('[rooms] a message could not be handled', err?.stack || err); ours = false; }
  if (!ours && ++conn.wrong >= WRONG) hangUp(conn, 1008);
}

// How long the way to a player is decides how far back their hits may look, so it is
// measured with the protocol's own pings, which every browser answers by itself. The
// page has no say in it. Who holds an answer back seems further away, up to REWIND.
const clockNow = () => Math.round(performance.now()) >>> 0;
function ping(conn) {
  const now = Buffer.allocUnsafe(4);
  now.writeUInt32LE(clockNow());
  conn.unanswered += 1;
  conn.ws.ping(now);
}
function answered(conn, data) {
  if (!conn.unanswered || data.length !== 4) return;
  conn.unanswered = 0;
  conn.trips.push((clockNow() - data.readUInt32LE()) >>> 0);
  if (conn.trips.length > 8) conn.trips.shift();
  conn.trip = [...conn.trips].sort((a, b) => a - b)[conn.trips.length >> 1];
  const ms = Math.round(conn.trip / 10) * 10;
  if (conn.ms !== null && (Math.abs(ms - conn.ms) < MOVED || clock.tick - conn.toldAt < NOT_BEFORE)) return;
  conn.ms = ms;
  conn.toldAt = clock.tick;
  if (conn.member?.seat >= 0) tellRoom(conn.room);
}
const playsLive = ({ room, member }) => room?.info.kind === 'live' && member.seat >= 0;

/** Closes politely, and for certain a moment later. */
function hangUp({ ws }, code, why) {
  ws.close(code, why);
  setTimeout(() => ws.terminate(), 2000).unref();
}

let minute = 0;
export function checkConnections() {
  const forgive = ++minute % 60 === 0;
  for (const conn of conns) {
    const { ws, sock } = conn, read = sock.bytesRead;
    if (read - conn.bytes > FLOOD.bytes) { ws.terminate(); continue; }
    conn.quiet = read === conn.bytes ? conn.quiet + 1 : 0;
    conn.bytes = read;
    conn.frames = 0;
    conn.inputs = Math.min(Math.max(0, conn.inputs) + INPUTS[0], INPUTS[1]);
    conn.texts = Math.min(Math.max(0, conn.texts) + TEXTS[0], TEXTS[1]);
    conn.pings = Math.min(Math.max(0, conn.pings) + PINGS[0], PINGS[1]);
    if (forgive) conn.wrong = 0;
    if (ws.readyState === 1 && (playsLive(conn) || (conn.key && ++conn.age % NOW_AND_THEN === 0) || conn.quiet === ASK)) ping(conn);
    if (conn.quiet >= GIVE_UP || conn.unanswered > UNANSWERED || (conn.missed && clock.tick - conn.missed > READS_NOTHING)) ws.terminate();
    else if (!conn.key && clock.tick - conn.born > HELLO) hangUp(conn, 1008);
  }
}

export const closeConnections = () => { for (const { ws } of conns) ws.close(1012, 'service restart'); };
