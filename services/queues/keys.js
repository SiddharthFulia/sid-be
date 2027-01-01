// A visitor's order with a key: the page makes one for each press and sends it again with each repeat (Idempotency-Key),
// so an order that is sent twice is one order. README.md has the rules.
//
//   orderKey      a step of the route, before its limit, so that a repeat does not count against it
//   sameOrder     the second half. Where the body is read later, largeBody() in services/limits/bodies.js calls it
//   place()       makes the job and writes down for which key, in one step
//
// What is kept: a hash of the person and the key, a hash of what was ordered, and the answer. One process answers the
// visitors, so what is being taken in right now stands in its memory. Should there be two for a moment, the table decides.

import { createHash, webcrypto } from 'node:crypto';
import logger from '../../helpers/logger.js';
import { drain, refuse } from '../../helpers/refuse.js';
import { db } from '../aiVideo/db.js';
import { noteMaker } from '../auth/madeBy.js';
import { SentFile } from '../limits/readLarge.js';
import { visitorRule } from '../limits/perVisitor.js';
import { take } from '../swarm/rateLimit.js';
import { ipHash } from '../swarm/workspace.js';
import { filmId } from '../ffmpeg/filmId.js';
import { ask, table } from './table.js';

const KEEP_MS = 24 * 3_600_000, WAIT_MS = Number(process.env.ORDER_WAIT_MS ?? 20_000), HELD_MS = 20 * 60_000, MOST_CHARS = 64 * 1024, LONG = 50_000;
const KEY = /^[A-Za-z0-9_-]{16,64}$/, REPEATS = 120;
const hash = (text) => createHash('sha256').update(text).digest('hex');

/** Are keys kept right now? For /api/health, the pages repeat nothing without it. */
export const keepsKeys = () => table() !== null;

// ── Who, and what ───────────────────────────────────────────────

function personOf(req) {
  for (const name of ['x-client-key', 'x-workspace-key', 'x-toolbox-key']) { const sent = req.get(name); if (sent) return `${name}:${sent}`; }
  return `address:${ipHash(req)}`;
}

/** What was ordered, whatever the order of its fields. Long texts and files are hashed by a thread. */
async function contentOf(req) {
  const isJson = req.is('json'), long = [];
  const apart = (bytes) => `${long.push(webcrypto.subtle.digest('SHA-256', bytes))}. file`;
  const sorted = (v) => {
    if (v instanceof SentFile) return [v.header, v.chars, v.wrong, v.bytes && apart(v.bytes)];
    if (typeof v === 'string' && v.length > LONG) return [v.length, apart(Buffer.from(v))];
    if (Array.isArray(v)) return v.map(sorted);
    return v && typeof v === 'object' ? Object.keys(v).sort().map((k) => [k, sorted(v[k])]) : v;
  };
  const text = JSON.stringify([req.method, req.baseUrl + req.path, sorted(req.query ?? {}), isJson ? sorted(req.body ?? {}) : req.get('content-type')?.split(';')[0]]);
  const files = (await Promise.all(long)).map((d) => Buffer.from(d).toString('hex'));
  // Of a form only its size counts: it goes straight to the disk. The line between its parts is made anew by the browser each time.
  return { content: hash([text, ...files].join('\n')), size: isJson ? null : Number(req.get('content-length') ?? 0), border: isJson ? null : (/boundary="?([^";]+)/i.exec(req.get('content-type') ?? '')?.[1].length ?? 0) };
}
/** The line between the parts stands once before each part and once at the end, two to forty times. */
function isSame(a, b) {
  if (a.content !== b.content) return false;
  const more = a.size - b.size, longer = a.border - b.border, times = more / longer;
  return longer === 0 ? more === 0 : Number.isInteger(times) && times >= 2 && times <= 40;
}

// ── The table ───────────────────────────────────────────────────

const rowOf = (id) => ask('SELECT * FROM order_keys WHERE id = ? AND at > ?').get(id, Date.now() - KEEP_MS);
/** `answer` is empty until it has gone out, and NULL once its job was deleted (table.js). */
function write({ id, entry }, more) {
  entry.written = true;
  ask('DELETE FROM order_keys WHERE id = ? AND at <= ?').run(id, Date.now() - KEEP_MS);
  ask('INSERT INTO order_keys (id, content, size, border, kind, ref, status, answer, at) VALUES (@id, @content, @size, @border, @kind, @ref, @status, @answer, @at)')
    .run({ id, kind: null, ref: null, status: null, answer: '', ...entry.what, ...more, at: Date.now() });
}
/** Those of yesterday, a few at a time. */
export const clearKeys = () => ask('DELETE FROM order_keys WHERE id IN (SELECT id FROM order_keys WHERE at <= ? LIMIT 500)')?.run(Date.now() - KEEP_MS).changes ?? 0;
/** What it made is gone, where no table says so: films that are only files. */
export const forgetOrder = (kind, ref) => { ask('UPDATE order_keys SET answer = NULL WHERE kind = ? AND ref = ?')?.run(kind, String(ref)); };

/** The server ended between the order and its answer: the same order all the same. */
function answerAgain(res, { kind, ref, status, answer }) {
  if (answer) return res.status(status).type('json').send(answer);
  if (kind === 'agents') { const run = db.prepare('SELECT runId, chatId, status FROM swarm_runs WHERE runId = ?').get(ref); return res.status(202).json({ status: true, message: 'OK', data: { run, chat: { chatId: run?.chatId } } }); }
  const named = { [IDS[kind]?.[1] ?? 'jobId']: kind === 'combine' ? filmId(Number(ref)) : ref };
  return res.json({ status: true, message: 'OK', ...(kind === 'live' && named), data: { ...named, status: 'queued' } });
}

/** What a job is called in its row, and in the answer. Otherwise jobId. */
const IDS = { video: ['videoId', 'videoId'], image: ['imageId', 'imageId'], cinema: ['projectId', 'projectId'], film: ['renderId', 'renderId'], live: ['id', 'sessionId'], download: ['id', 'jobId'], combine: ['id', 'jobId'], export: ['id', 'id'], clip: ['id', 'id'], edit: ['id', 'id'], kept: ['id', 'id'] };

// ── The steps of a route ────────────────────────────────────────

const busy = new Map();             // id → what is being taken in right now: { what, over }
const within = (promise, ms) => { let t; return Promise.race([promise.then(() => true), new Promise((r) => { t = setTimeout(r, Math.max(ms, 0), false); })]).finally(() => clearTimeout(t)); };

/** The first with this key. Its answer is kept if it was accepted, otherwise the key is free again. */
function begin(req, res, order) {
  let free; const entry = { what: null, over: new Promise((r) => { free = r; }) }, mine = () => busy.get(order.id) === entry;
  const end = () => { clearTimeout(net); if (mine()) busy.delete(order.id); free(); };
  const net = setTimeout(end, HELD_MS); net.unref();
  Object.assign(order, { entry, repeat: false });
  busy.set(order.id, entry);
  const json = res.json.bind(res);
  res.json = (body) => {
    try {
      if (!mine()) { /* it took too long, somebody else has the key */ } else if (res.statusCode >= 200 && res.statusCode < 300) {
        const text = JSON.stringify(body), kept = { status: res.statusCode, answer: text.length > MOST_CHARS ? null : text };
        if (!ask('UPDATE order_keys SET status = @status, answer = @answer WHERE id = @id AND answer IS NOT NULL').run({ id: order.id, ...kept }).changes && !rowOf(order.id)) write(order, kept);
      } else if (entry.written) ask('DELETE FROM order_keys WHERE id = ?').run(order.id);
    } catch (err) { logger.warn(`The answer to an order was not kept: ${err.message}`); }
    end();
    return json(body);
  };
  res.once('finish', end);
  req.once('close', () => { if (!req.complete) end(); });      // an upload that broke off
}

const badKey = (res) => refuse(res, 400, 'ORDER_KEY', 'That is no key for an order: one of 16 to 64 letters, digits, - or _, and a body that says how long it is.');
const isBusy = (res, retryAfterMs) => refuse(res, 409, 'ORDER_BUSY', 'This order is still being taken in. Ask again in a moment.', { retryAfterMs });

export async function orderKey(req, res, next) {
  const sent = req.headersDistinct['idempotency-key'];
  if (!sent || !table()) return next();
  if (sent.length !== 1 || !KEY.test(sent[0]) || req.headers['transfer-encoding']) { await drain(req); return badKey(res); }
  const order = { id: hash(`${personOf(req)}\n${sent[0]}`), repeat: true, late: req.is('json') && req.body === undefined };      // late: the route reads its body itself
  req.order = order;
  if (!busy.has(order.id) && !rowOf(order.id)) begin(req, res, order);
  else {
    const { ok, retryAfterMs } = take([visitorRule('order-again', ipHash(req), REPEATS, 600_000)]);
    if (!ok) { await drain(req); return refuse(res, 429, 'RATE_LIMIT', 'That order was sent again too often. Wait a little.', { retryAfterMs }); }
  }
  return order.late ? next() : sameOrder(req, res, next);
}

export async function sameOrder(req, res, next) {
  const { order } = req;
  if (!order) return next();
  const what = await contentOf(req), came = req.readableEnded, until = Date.now() + WAIT_MS;
  if (!order.repeat) { order.entry.what = what; return next(); }
  await drain(req);
  for (;;) {
    const entry = busy.get(order.id), row = !entry && rowOf(order.id);
    if (entry && !(await within(entry.over, until - Date.now()))) return isBusy(res, 2000);
    if (row || entry?.what) {
      if (!isSame(row || entry.what, what)) return refuse(res, 409, 'ORDER_OTHER', 'This key was used for another order. Make a new one.');
      if (row) return row.answer === null ? refuse(res, 410, 'ORDER_GONE', 'This was ordered, and what it made has been deleted since.') : answerAgain(res, row);
    }
    if (entry) continue;
    // The first was refused, so this one is the first now. If it came by the limit as a repeat, or its file is gone, it has to come again.
    if (!came || order.late) return isBusy(res, 1000);
    begin(req, res, order);
    order.entry.what = what;
    return next();
  }
}

// ── In the controllers ──────────────────────────────────────────

const NOTED = new Set(['video', 'image', 'lipsync', 'audio', 'mesh', 'room', 'cinema']);
/**
 * Makes what was ordered: its row, whose it is (services/auth/madeBy.js), and the order that made it, in one step.
 * `kind` is a name that table.js knows, so that the answer goes when the job goes. `make` must not wait for anything.
 */
export function place(req, kind, make, number = (job) => job[IDS[kind]?.[0] ?? 'jobId']) {
  const all = db.transaction(() => {
    const job = make(), ref = String(number(job));
    if (NOTED.has(kind)) noteMaker(req, kind, ref);
    if (req.order?.entry) write(req.order, { kind, ref });
    return job;
  });
  return db.inTransaction ? all() : all.immediate();
}
