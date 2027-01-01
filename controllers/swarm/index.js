// HTTP side of the agent chat. The contract is services/swarm/README.md.

import logger from '../../helpers/logger.js';
import { SentFile } from '../../services/limits/readLarge.js';
import { LIMITS } from '../../services/swarm/config.js';
import { SwarmError, invalid } from '../../services/swarm/errors.js';
import { takeMessage, takeApiCall, takeWrite, messageAllowance } from '../../services/swarm/rateLimit.js';
import { capacity } from '../../services/swarm/llm.js';
import { roster } from '../../services/swarm/specialists.js';
import * as runs from '../../services/swarm/runs.js';
import * as memory from '../../services/swarm/memory.js';
import * as documents from '../../services/swarm/documents.js';
import { publishRun, listen, textSoFar, dispatch } from '../../services/swarm/queue.js';
import { place } from '../../services/queues/keys.js';
import { uploadChatAttachment } from '../../services/aiVideo/cloudinaryStore.js';

const ok = (res, data, status = 200) => res.status(status).json({ status: true, message: 'ok', data });
const who = (req) => ({ workspaceId: req.workspaceId, ipHash: req.ipHash, vault: !!req.vault });

export function countApiCall(req, _res, next) { takeApiCall(req.ipHash); next(); }

// ── Status ─────────────────────────────────────────────────────

export function getStatus(req, res) {
  ok(res, {
    limits: { perMinute: LIMITS.perMinute, perDay: LIMITS.perDay, maxQueued: LIMITS.maxQueued, ...messageAllowance(who(req)) },
    queue: runs.queueCounts(), capacity: capacity(), specialists: roster(),
  });
}

// ── Messages ───────────────────────────────────────────────────

// Trust the bytes, not the label: the data URL must really be one of these.
const IMAGE_SIGNATURES = [
  (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP',
  (b) => /^GIF8[79]a/.test(b.subarray(0, 6).toString('latin1')),
];

function readImage(dataUrl) {
  if (dataUrl === undefined || dataUrl === null || dataUrl === '') return null;
  const sent = dataUrl instanceof SentFile;
  const match = sent ? /^image\/(?:png|jpe?g|webp|gif);base64$/.exec(dataUrl.header) : typeof dataUrl === 'string' && /^data:image\/(?:png|jpe?g|webp|gif);base64,/.exec(dataUrl);
  if (!match) throw invalid('Images must be PNG, JPEG, WebP or GIF.');
  if ((sent ? dataUrl.chars : dataUrl.length) * 0.75 > LIMITS.imageBytes) throw new SwarmError(413, 'TOO_LARGE', 'That image is too large. The limit is 8 MB.');
  const head = sent ? dataUrl.bytes?.subarray(0, 48) ?? Buffer.alloc(0) : Buffer.from(dataUrl.slice(match[0].length, match[0].length + 64), 'base64');
  if (!IMAGE_SIGNATURES.some((is) => is(head))) throw invalid('That file is not a readable image.');
  return dataUrl;
}

function readDocs(docs) {
  if (docs === undefined || docs === null) return [];
  if (!Array.isArray(docs)) throw invalid('Attachments must be a list.');
  if (docs.length > LIMITS.attachments) throw invalid(`Attach up to ${LIMITS.attachments} documents at a time.`);
  return docs.map((d) => {
    const text = typeof d?.text === 'string' ? d.text.replace(/\0/g, '') : '';
    if (!text.trim()) throw invalid('One of the attached documents is empty.');
    if (text.length > LIMITS.docChars) throw new SwarmError(413, 'TOO_LARGE', `Attached documents can hold ${LIMITS.docChars.toLocaleString('en-US')} characters each.`);
    return { title: String(d.name || 'Attachment').slice(0, LIMITS.docTitleChars), text };
  });
}

export async function postMessage(req, res) {
  const body = req.body || {};
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  const image = readImage(body.imageDataUrl);
  const attachments = readDocs(body.docs);
  if (!text && !image && !attachments.length) throw invalid('Write a message first.');
  if (text.length > LIMITS.messageChars) throw new SwarmError(413, 'TOO_LARGE', `Messages can hold ${LIMITS.messageChars.toLocaleString('en-US')} characters. Attach longer text as a document.`);

  // Cheap refusals first, so nothing is counted or uploaded for a message that can't be taken.
  const person = who(req);
  if (body.chatId) runs.chatFor(person, String(body.chatId));
  runs.assertQueueRoom(person);
  takeWrite(person.ipHash, attachments.reduce((n, d) => n + d.text.length, 0));
  takeMessage(person);

  let imageUrl = null;
  if (image) {
    try { ({ url: imageUrl } = await uploadChatAttachment(image)); } catch (err) {
      logger.warn(`[swarm] image upload: ${err.message}`);
      throw new SwarmError(502, 'UPLOAD_FAILED', 'The image could not be uploaded. Try again, or send the message without it.');
    }
  }
  const { publish, ...created } = place(req, 'agents', () => {
    const docs = attachments.map((d) => documents.createDocument({ workspaceId: person.workspaceId, title: d.title, content: d.text, by: 'person' }));
    return runs.createRun({ who: person, chatId: body.chatId ? String(body.chatId) : null, text, imageUrl, docs });
  }, ({ run }) => run.runId);
  // The row is saved, so a publish problem is not the sender's problem: the sweeper retries it.
  if (publish) publishRun(created.run.runId).catch((err) => logger.error(`[swarm] publish: ${err.message}`));
  ok(res, created, 202);
}

// ── Chats ──────────────────────────────────────────────────────

export const getChats   = (req, res) => ok(res, { items: runs.listChats(who(req)) });
export const getChat    = (req, res) => ok(res, runs.chatDetail(who(req), req.params.chatId));
export const patchChat  = (req, res) => ok(res, runs.patchChat(who(req), req.params.chatId, req.body || {}));
export const deleteChat = (req, res) => { runs.removeChat(who(req), req.params.chatId); ok(res, { deleted: true }); };

// ── Runs ───────────────────────────────────────────────────────

export function getTrace(req, res) {
  const run = runs.runFor(req.workspaceId, req.params.runId);
  ok(res, { run: runs.runShape(run), events: runs.eventsAfter(run.runId) });
}

export function postStop(req, res) {
  const { runId } = req.params;
  const { closed } = runs.stopRun(req.workspaceId, runId);
  if (closed) {
    dispatch({ runId, ...closed.event });
    if (closed.next) publishRun(closed.next).catch(() => {});
  }
  ok(res, { run: runs.runShape(runs.getRunRow(runId)) });
}

const streams = new Set();
const perAddress = new Map();

/** Ends every open stream so the HTTP server can close. Browsers reconnect by themselves. */
export function closeStreams() { for (const end of [...streams]) end(); }

export function getEvents(req, res) {
  const { runId } = req.params;
  runs.runFor(req.workspaceId, runId);
  const open = perAddress.get(req.ipHash) || 0;
  if (open >= LIMITS.streamsPerIp) throw new SwarmError(429, 'RATE_MINUTE', 'Too many open tabs are listening. Close one and try again.', { retryAfterMs: 5_000 });
  perAddress.set(req.ipHash, open + 1);

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no',
  });
  let last = Math.max(0, parseInt(req.query.after, 10) || 0);
  let shown = '';
  let liveAt = 0;
  let ended = false;
  let unlisten = () => {};
  let timer = null;

  const end = () => {
    if (ended) return;
    ended = true;
    clearInterval(timer);
    unlisten();
    streams.delete(end);
    const left = (perAddress.get(req.ipHash) || 1) - 1;
    if (left > 0) perAddress.set(req.ipHash, left); else perAddress.delete(req.ipHash);
    res.end();
  };
  const write = (event) => {
    if (ended) return;
    res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
    if (runs.TERMINAL.has(event.type)) end();
  };
  const catchUp = () => {
    for (const event of runs.eventsAfter(runId, last)) {
      last = event.seq;
      if (event.type === 'run.started') shown = '';
      write(event);
      if (ended) return;
    }
  };
  const onEvent = (event) => {
    if (event.seq) {
      if (event.seq > last) catchUp();       // reads from SQLite, so a lost reply leaves no gap
      return;
    }
    if (event.type === 'delta' && event.offset <= shown.length) {
      shown = shown.slice(0, event.offset) + event.text;
      liveAt = Date.now();
      write(event);
    }
  };

  streams.add(end);
  res.on('close', end);
  res.on('error', end);
  unlisten = listen(runId, onEvent);
  const over = !['queued', 'running'].includes(runs.getRunRow(runId)?.status);
  catchUp();
  if (ended) return;
  if (over) return end();                    // everything was already seen, or the trace has expired
  shown = textSoFar(runId);
  if (shown) write({ type: 'snapshot', text: shown });

  let ticks = 0;
  timer = setInterval(() => {
    try {
      const row = runs.getRunRow(runId);
      catchUp();
      if (ended) return;
      if (!row || !['queued', 'running'].includes(row.status)) return end();     // deleted, or nothing left to say
      // No live deltas (say, the API restarted mid-answer): follow the saved text instead.
      if (row.status === 'running' && Date.now() - liveAt > 4_000 && row.partial && row.partial !== shown && row.partial.length > shown.length) {
        shown = row.partial;
        write({ type: 'snapshot', text: shown });
      }
      if (++ticks % 10 === 0) res.write(': hb\n\n');
    } catch (err) { logger.warn(`[swarm] stream: ${err.message}`); }
  }, 1_500);
}

// ── Memory ─────────────────────────────────────────────────────

const pick = (body, keys) => Object.fromEntries(keys.filter((k) => body?.[k] !== undefined).map((k) => [k, body[k]]));

export const getMemory    = (req, res) => ok(res, { items: memory.listMemories(req.workspaceId) });
export const postMemory   = (req, res) => ok(res, memory.addMemory({ workspaceId: req.workspaceId, text: req.body?.text, pinned: !!req.body?.pinned, source: 'person' }), 201);
export const patchMemory  = (req, res) => ok(res, memory.updateMemory(req.workspaceId, req.params.memoryId, pick(req.body, ['text', 'pinned'])));
export const deleteMemory = (req, res) => { memory.deleteMemory(req.workspaceId, req.params.memoryId); ok(res, { deleted: true }); };

// ── Documents ──────────────────────────────────────────────────

export function getDocuments(req, res) {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  ok(res, { items: q ? documents.searchDocuments(req.workspaceId, q, 30) : documents.listDocuments(req.workspaceId) });
}
const textSize = (body) => (typeof body?.content === 'string' ? body.content.length : 0);
export const postDocument   = (req, res) => { takeWrite(req.ipHash, textSize(req.body)); ok(res, documents.createDocument({ workspaceId: req.workspaceId, title: req.body?.title, content: req.body?.content ?? '', by: 'person' }), 201); };
export const getDocument    = (req, res) => ok(res, documents.getDocument(req.workspaceId, req.params.docId));
export const putDocument    = (req, res) => { takeWrite(req.ipHash, textSize(req.body)); ok(res, documents.saveDocument({ workspaceId: req.workspaceId, docId: req.params.docId, by: 'person', ...pick(req.body, ['title', 'content', 'baseVersion']) })); };
export const deleteDocument = (req, res) => { documents.deleteDocument(req.workspaceId, req.params.docId); ok(res, { deleted: true }); };
export const getVersions    = (req, res) => ok(res, { items: documents.listVersions(req.workspaceId, req.params.docId) });
export function postRestore(req, res) {
  const { docId } = req.params;
  documents.getDocument(req.workspaceId, docId);
  takeWrite(req.ipHash, documents.versionChars(docId, req.body?.version));
  ok(res, documents.restoreDocument(req.workspaceId, docId, req.body?.version));
}

// ── Errors ─────────────────────────────────────────────────────

export function swarmErrors(err, _req, res, next) {
  if (res.headersSent || !(err instanceof SwarmError)) return next(err);
  if (err.retryAfterMs) res.set('Retry-After', String(Math.ceil(err.retryAfterMs / 1000)));
  res.status(err.status).json({
    status: false, message: err.message, code: err.code,
    ...(err.retryAfterMs ? { retryAfterMs: Math.round(err.retryAfterMs) } : {}), ...(err.data ? { data: err.data } : {}),
  });
}
