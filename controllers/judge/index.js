// HTTP side of running visitors' programs. The contract is services/judge/README.md. Nothing of a program, its inputs or
// its output is ever logged here: a log line has the code of a fault and nothing else.

import logger from '../../helpers/logger.js';
import { refuse } from '../../helpers/refuse.js';
import { LIMITS, MB } from '../../services/judge/config.js';
import { JudgeError, notFound, notReady } from '../../services/judge/errors.js';
import { countBytes, takeCall } from '../../services/judge/limits.js';
import * as line from '../../services/judge/line.js';
import { inTurn } from '../../services/judge/turns.js';
import { mustBe, whoOf } from '../../services/judge/who.js';
import { ipHash } from '../../services/swarm/workspace.js';

const ok = (res, data, status = 200) => res.status(status).json({ status: true, message: 'ok', data });

/** Stands behind the door in app.js, before the body is read and before anybody asks who it is: counts, and says no to too many. */
export function countCall(req, res, next) {
  const press = req.method === 'POST', bytes = Number(req.headers['content-length']) || (req.headers['transfer-encoding'] ? MB : 0);
  try { takeCall(ipHash(req), { press, bytes: press ? bytes : 0, told: /\/events\/?$/i.test(req.path) }); } catch (err) {
    if (!(err instanceof JudgeError)) return next(err);
    return refuse(res, err.status, err.code, err.message, err.more);
  }
  res.locals.judgeCounted = true;
  return next();
}

// The file can't be written for a moment: the disk is full, or somebody else holds it.
const OUT_OF_REACH = /^SQLITE_(BUSY|LOCKED|FULL|IOERR)/;
const safely = (what) => (req, res) => inTurn(() => {
  if (res.destroyed) return;                           // gone by now
  try {
    // Without the door and the counting in front (app.js) anybody could ask, and without end: then nothing works.
    if (!res.locals.playerDoor || !res.locals.judgeCounted) throw new Error('the door is missing');
    what(req, res);
  } catch (trouble) {
    if (res.headersSent) { res.destroy(); return; }
    const err = OUT_OF_REACH.test(trouble.code) ? notReady() : trouble;
    if (err !== trouble || !(err instanceof JudgeError)) logger.error(`judge: ${req.method} ${req.route?.path ?? ''}`, trouble.code ?? trouble.message);
    if (err instanceof JudgeError) { refuse(res, err.status, err.code, err.message, err.more); return; }
    refuse(res, 500, 'FAILED', 'That did not work. Try again in a minute.');
  }
}, { press: req.method === 'POST' });
const answer = (what) => safely((req, res) => what(req, res, mustBe(req, res)));
const ID = /^[A-Za-z0-9_-]{22}$/;
const idOf = (req) => { if (!ID.test(req.params.id)) throw notFound(); return req.params.id; };

export const getLanguages = safely((req, res) => ok(res, line.status(whoOf(req, res))));
export const postRun = answer((req, res, who) => ok(res, line.create(who, req.body), 202));
export const deleteRun = answer((req, res, who) => { line.stop(who, idOf(req)); ok(res, { stopped: true }); });

// ── Events ──────────────────────────────────────────────────────

const BEAT_MS = 15_000, BEHIND = 4 * 1024 * 1024;
const open = new Map(), streams = new Set();                           // address → how many, and what ends each
export function closeStreams() { for (const end of [...streams]) end(); }

export const getEvents = answer((req, res, who) => {
  const id = idOf(req), { ip } = who, now = open.get(ip) ?? 0;
  if (now >= LIMITS.streamsPerIp) throw new JudgeError(429, 'RATE_MINUTE', 'Too many open tabs are listening. Close one and try again.', { retryAfterMs: 5000 });
  let last = Math.max(0, parseInt(req.query.after ?? req.headers['last-event-id'], 10) || 0), deaf = null, timer = null, still = null, sent = 0;
  // The end, once. cut: the other side doesn't read, so what waits for it is thrown away.
  const over = (cut = false) => {
    if (!streams.delete(over)) return;
    deaf?.();
    clearInterval(timer);
    clearTimeout(still);
    if (sent) countBytes(ip, sent);
    if (cut) { res.destroy(); return; }
    res.end();
    const late = setTimeout(() => res.destroy(), LIMITS.stillMs);
    late.unref();
    res.once('close', () => clearTimeout(late));
  };
  const write = (text) => {
    if (!streams.has(over)) return;
    sent += text.length;
    if (!res.headersSent) res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    if (res.write(text) || still) return;
    if (res.writableLength > BEHIND) { over(true); return; }
    still = setTimeout(() => over(true), LIMITS.stillMs);
    res.once('drain', () => { clearTimeout(still); still = null; });
  };
  streams.add(over);
  try {
    deaf = line.follow(who, id, (event, end) => {
      if (!event) { over(); return; }                                  // it isn't theirs any more, or gone
      const { seq, bytes } = event;
      if (seq === null || seq > last) { last = seq ?? last; write(bytes); }
      if (end) over();
    });
  } catch (err) { streams.delete(over); throw err; }
  if (!streams.has(over)) { deaf(); return; }                          // it was over already
  open.set(ip, now + 1);
  res.once('close', () => { over(true); const rest = open.get(ip) - 1; if (rest > 0) open.set(ip, rest); else open.delete(ip); });
  res.on('error', () => over(true));                                   // without this a write that fails would end the whole server
  write(': hello\n\n');
  timer = setInterval(() => write(': hb\n\n'), BEAT_MS);
  timer.unref();
});
