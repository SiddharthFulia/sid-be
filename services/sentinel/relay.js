// Sentinel WebSocket relay (contract §1–§3). Pure pipe — the BE never
// decodes frames; binary messages are only peeked (4-byte big-endian
// header length + JSON header) to read/inject the routing sid.
//
//   /ws/live-worker?token=<SENTINEL_WS_TOKEN>  — single GPU worker,
//       outbound-only connection, new socket replaces the old one.
//   /ws/live-client/:sessionId                 — browser viewers (Set per sid);
//       with ?k=<key of the browser that made it> or ?vault=<jwt> also commands
//   /ws/live-camera/:sessionId?vault=<jwt>     — browser camera upstream,
//       vault JWT verified at upgrade time, one per session.
//
// Relay rules:
//   camera binary  → worker, sid injected into the header (re-framed)
//   worker binary  → every client on header.sid
//   worker text    → every client on msg.sid
//   client text    → worker, sid forced, if it may give commands (whoever has
//                    the id may watch); "start" passes vault gating first
// Backpressure: any destination with bufferedAmount > 4MB drops the frame
// (never queue unbounded). 30s ping heartbeat terminates dead sockets.

import { WebSocketServer, WebSocket } from 'ws';
import { SENTINEL_WS_TOKEN } from '../../helpers/constants.js';
import { verifyVaultToken } from '../auth/vault.js';
import { browserOf } from '../auth/madeBy.js';
import { getSession, madeSession, updateSession } from './store.js';
import { isRooms } from '../rooms/doors.js';
import { signs } from '../pc/signs.js';
import logger from '../../helpers/logger.js';

const wss = new WebSocketServer({ noServer: true });

let workerSocket = null;
const clientsBySid = new Map();
const cameraBySid = new Map();

// Above this the destination's TCP pipe is already ~1s behind at typical
// annotated-frame sizes — dropping beats queueing unbounded.
const MAX_BUFFERED = 4_000_000;
const MAX_HEADER_LEN = 65536;
const SID_RX = /^[a-zA-Z0-9-]{1,64}$/;

const CLIENT_PATH_RX = /^\/ws\/live-client\/([a-zA-Z0-9-]{1,64})$/;
const CAMERA_PATH_RX = /^\/ws\/live-camera\/([a-zA-Z0-9-]{1,64})$/;

export function isWorkerOnline() {
  return !!workerSocket && workerSocket.readyState === WebSocket.OPEN;
}

export function sendToWorker(obj) {
  if (!isWorkerOnline()) return false;
  try {
    workerSocket.send(JSON.stringify(obj));
    return true;
  } catch {
    return false;
  }
}

function parseHeader(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 4) return null;
  const headerLen = buf.readUInt32BE(0);
  if (headerLen <= 0 || headerLen > MAX_HEADER_LEN || buf.length < 4 + headerLen) return null;
  try {
    return { header: JSON.parse(buf.toString('utf8', 4, 4 + headerLen)), headerLen };
  } catch {
    return null;
  }
}

// Camera frames arrive without a sid (implied by the URL); the worker
// socket multiplexes all sessions so every header needs one. Re-frame:
// new header buffer + the untouched payload bytes, one allocation.
function injectSid(buf, sid) {
  const parsed = parseHeader(buf);
  if (!parsed) return null;
  if (parsed.header.sid === sid) return buf;
  parsed.header.sid = sid;
  const headerBuf = Buffer.from(JSON.stringify(parsed.header), 'utf8');
  const payloadStart = 4 + parsed.headerLen;
  const out = Buffer.allocUnsafe(4 + headerBuf.length + (buf.length - payloadStart));
  out.writeUInt32BE(headerBuf.length, 0);
  headerBuf.copy(out, 4);
  buf.copy(out, 4 + headerBuf.length, payloadStart);
  return out;
}

function sendJson(ws, obj) {
  if (ws.readyState !== WebSocket.OPEN) return;
  try { ws.send(JSON.stringify(obj)); } catch {}
}

function broadcastWorkerStatus(online) {
  for (const set of clientsBySid.values()) {
    for (const ws of set) sendJson(ws, { t: 'worker_status', online });
  }
}

// Contract §3: the BE forwards "start" but ENFORCES access rules — a
// non-vault session never gets face recognition no matter what the
// client asked for. Session row is the authority (vault was proven at
// REST session-create time), not the message.
function gateStart(msg, sid) {
  msg.sid = sid;
  const session = getSession(sid);
  const vaulted = !!(session && session.vault);
  msg.vault = vaulted;
  if (!vaulted) {
    msg.detect = { ...(msg.detect || {}), faces: false };
    msg.faces = [];
  }
  const mode = session?.mode || msg.mode;
  try {
    updateSession(sid, {
      status: mode === 'live' ? 'live' : 'processing',
      started_at: new Date().toISOString(),
    });
  } catch (err) {
    logger.warn(`[sentinel] start status update failed sid=${sid}: ${err.message}`);
  }
  return msg;
}

function forwardTextToWorker(ws, data, sid) {
  let msg;
  try { msg = JSON.parse(data.toString('utf8')); } catch { return; }
  if (!msg || typeof msg !== 'object') return;
  msg.sid = sid;
  if (msg.t === 'start') gateStart(msg, sid);
  if (!sendToWorker(msg)) {
    sendJson(ws, { t: 'error', sid, message: 'GPU worker offline' });
  }
}

/** Watching needs only the id. Starting and stopping is for the owner and for the browser that made it. */
function mayCommand(req, url, sid) {
  if (verifyVaultToken(url.searchParams.get('vault') || '')) return true;
  const session = getSession(sid);
  const asked = { headers: req.headers, query: { k: url.searchParams.get('k') } };   // a browser can't send a header here
  return !!session && !session.vault && session.mode === 'upload' && madeSession(sid, browserOf(asked, 'sentinel', { link: true }));
}

function attachClient(ws, sid, commands) {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });

  let set = clientsBySid.get(sid);
  if (!set) { set = new Set(); clientsBySid.set(sid, set); }
  set.add(ws);
  logger.info(`[sentinel] client connected sid=${sid} (${set.size} on sid)`);

  sendJson(ws, { t: 'worker_status', online: isWorkerOnline() });

  ws.on('message', (data, isBinary) => {
    if (isBinary) return;              // viewers send text control only
    if (!commands) return sendJson(ws, { t: 'error', sid, message: 'Only the browser that made this session can control it.' });
    forwardTextToWorker(ws, data, sid);
  });

  ws.on('close', () => {
    set.delete(ws);
    if (set.size === 0) clientsBySid.delete(sid);
    logger.info(`[sentinel] client disconnected sid=${sid}`);
  });
  ws.on('error', () => {});
}

function attachCamera(ws, sid) {
  const prev = cameraBySid.get(sid);
  if (prev) {
    // A page refresh reconnects before the old TCP half times out.
    try { prev.terminate(); } catch {}
  }
  cameraBySid.set(sid, ws);
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  logger.info(`[sentinel] camera connected sid=${sid}`);

  ws.on('message', (data, isBinary) => {
    if (isBinary) {
      if (!isWorkerOnline()) return;
      if (workerSocket.bufferedAmount > MAX_BUFFERED) return;
      const framed = injectSid(data, sid);
      if (!framed) return;
      try { workerSocket.send(framed, { binary: true }); } catch {}
      return;
    }
    forwardTextToWorker(ws, data, sid);
  });

  ws.on('close', () => {
    if (cameraBySid.get(sid) === ws) cameraBySid.delete(sid);
    logger.info(`[sentinel] camera disconnected sid=${sid}`);
  });
  ws.on('error', () => {});
}

function attachWorker(ws) {
  if (workerSocket) {
    // A reconnecting worker replaces the stale socket (after a network
    // blip the old TCP half may not have timed out yet).
    try { workerSocket.terminate(); } catch {}
  }
  workerSocket = ws;
  ws.isAlive = true;
  signs.heard('sentinel');
  ws.on('pong', () => { ws.isAlive = true; if (workerSocket === ws) signs.heard('sentinel'); });
  logger.info('[sentinel] GPU worker connected');
  broadcastWorkerStatus(true);

  ws.on('message', (data, isBinary) => {
    if (isBinary) {
      const parsed = parseHeader(data);
      const sid = typeof parsed?.header?.sid === 'string' ? parsed.header.sid : null;
      if (!sid) return;
      const set = clientsBySid.get(sid);
      if (!set) return;
      for (const client of set) {
        if (client.readyState !== WebSocket.OPEN) continue;
        if (client.bufferedAmount > MAX_BUFFERED) continue;
        try { client.send(data, { binary: true }); } catch {}
      }
      return;
    }
    let msg;
    try { msg = JSON.parse(data.toString('utf8')); } catch { return; }
    const set = clientsBySid.get(msg?.sid);
    if (!set) return;
    for (const client of set) sendJson(client, msg);
  });

  ws.on('close', () => {
    if (workerSocket === ws) {
      workerSocket = null;
      signs.over('sentinel');
      logger.info('[sentinel] GPU worker disconnected');
      broadcastWorkerStatus(false);
    }
  });
  ws.on('error', () => {});
}

function rejectUpgrade(socket, status, text) {
  try {
    socket.write(`HTTP/1.1 ${status} ${text}\r\nConnection: close\r\n\r\n`);
  } catch {}
  socket.destroy();
}

/** Tells every open socket that the server restarts. An open one keeps server.close() waiting. */
export function closeRelay() {
  for (const ws of wss.clients) ws.close(1012, 'service restart');
}

export function initSentinelRelay(server) {
  server.on('upgrade', (req, socket, head) => {
    // A line may break at any moment. Without this the whole API would end with it.
    socket.on('error', () => {});
    // services/rooms/handover.js answers these, by the same test. Everything else gets its answer here.
    if (isRooms(req.url)) return;
    let url;
    try { url = new URL(req.url, 'http://localhost'); } catch {
      return rejectUpgrade(socket, 400, 'Bad Request');
    }

    if (url.pathname === '/ws/live-worker') {
      const token = url.searchParams.get('token') || '';
      if (!SENTINEL_WS_TOKEN || token !== SENTINEL_WS_TOKEN) {
        return rejectUpgrade(socket, 401, 'Unauthorized');
      }
      wss.handleUpgrade(req, socket, head, attachWorker);
      return;
    }

    const clientMatch = CLIENT_PATH_RX.exec(url.pathname);
    if (clientMatch) {
      const sid = clientMatch[1];
      if (!SID_RX.test(sid)) return rejectUpgrade(socket, 400, 'Bad Request');
      const commands = mayCommand(req, url, sid);
      wss.handleUpgrade(req, socket, head, (ws) => attachClient(ws, sid, commands));
      return;
    }

    const cameraMatch = CAMERA_PATH_RX.exec(url.pathname);
    if (cameraMatch) {
      const sid = cameraMatch[1];
      if (!SID_RX.test(sid)) return rejectUpgrade(socket, 400, 'Bad Request');
      const jwt = url.searchParams.get('vault') || '';
      if (!verifyVaultToken(jwt)) return rejectUpgrade(socket, 401, 'Unauthorized');
      wss.handleUpgrade(req, socket, head, (ws) => attachCamera(ws, sid));
      return;
    }

    rejectUpgrade(socket, 404, 'Not Found');
  });

  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.isAlive === false) { ws.terminate(); continue; }
      ws.isAlive = false;
      try { ws.ping(); } catch {}
    }
  }, 30_000);
  heartbeat.unref();

  logger.info('[sentinel] WS relay ready — /ws/live-worker + /ws/live-client/:sid + /ws/live-camera/:sid');
}
