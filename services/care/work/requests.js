// The requests that are open right now: how many, which take longest, and which of them are work that a
// restart has to wait for. Always the pattern of an address (/api/swarm/runs/:runId), never the address
// itself, which may hold an ID.

import { refuse } from '../../../helpers/refuse.js';
import { endpointOf } from '../../apiCatalog/names.js';
import { closing, ending, idOf } from './atwork.js';

// What takes long, by its address. later: while the server is about to restart, a new one is asked to come back in
// a minute. The others are short enough, or are only taken into a line, and go on until the last moment.
const later = true, same = (kind, more, ...routes) => routes.map((route) => [route, { kind, ...more }]);
const LONG = new Map([
  ...same('cut', { later }, 'POST /api/edit/process'),
  ...same('keep', { later }, 'POST /api/edit/upload', 'POST /api/realism/save-from-url'),
  ...same('upload', { later }, 'POST /api/combine/upload', 'POST /api/room/analyze', 'POST /api/toolbox/jobs'),
  ...same('piece', {}, 'PUT /api/editor/media/:id/chunks/:index', 'PUT /api/ml/runs/:id/pieces/:pass/:part', 'POST /api/sentinel/sessions/:id/upload-chunk'),
  ...same('answer', { later }, 'POST /api/generate-image', 'POST /api/image-edit', 'POST /api/music/generate', 'POST /api/stt', 'POST /api/tattoo/analyze', 'POST /api/vision/deep-analyze', 'POST /api/vision/extract-subject',
    'POST /api/ai/scene', 'POST /api/cinema', 'POST /api/cinema/:projectId/shots/:shotIndex/review', 'POST /api/cinema/:projectId/shots/:shotIndex/fix-action'),
  // For the PC it is an order like any other. The other way waits for the finished video.
  ['POST /api/ai-video/generate', { kind: 'answer', later: (req) => !['worker', 'local', 'optimized'].includes(String(req.body?.provider ?? '').toLowerCase()) }],
]);
const SHOWN_MS = 1000, LATE_MS = 3000;
const SORRY = 'The server is about to restart. Please try again in a minute.';

const open = new Set();
let count = 0;
const nameOf = (one) => {
  if (one.name) return one.name;
  const name = endpointOf(one.req);
  if (one.req.route) one.name = name;            // before that, a part of the way may still be missing
  return name;
};
const own = (one) => nameOf(one).startsWith('/api/admin/care/work');
const isStream = ({ res }) => res.headersSent && String(res.getHeader('Content-Type') ?? '').startsWith('text/event-stream');

/** Directly before the routes. */
export function countOpen(req, res, next) {
  const one = { req, res, ref: `request-${process.pid}-${count += 1}`, at: Date.now(), name: null };
  open.add(one);
  res.once('close', () => open.delete(one));
  if (closing()) res.setHeader('Connection', 'close');
  if (ending() && req.method !== 'GET') {
    const long = LONG.get(`${req.method} ${endpointOf(req)}`);
    if (typeof long?.later === 'function' ? long.later(req) : long?.later) return refuse(res, 503, 'RESTARTING', SORRY, { retryAfterMs: 60_000 });
  }
  return next();
}

// Reading a file or listening for news holds nobody's work: GET is never work here.
const kindOf = (one) => {
  if (one.req.method === 'GET' || one.req.method === 'HEAD') return null;
  const name = nameOf(one), long = LONG.get(`${one.req.method} ${name}`);
  if (long) return long.kind;
  return name.startsWith('/api/gpu-worker/') ? 'result' : 'answer';
};
/** The requests that are work, as items: those of LONG after a second, others when they take longer than usual. */
export function longRequests() {
  const now = Date.now(), items = [];
  for (const one of open) {
    const kind = now - one.at >= SHOWN_MS ? kindOf(one) : null;
    if (!kind || own(one) || now - one.at < (LONG.has(`${one.req.method} ${nameOf(one)}`) ? SHOWN_MS : LATE_MS)) continue;
    items.push({ id: idOf(kind, one.ref), kind, ref: one.ref, at: one.at, progress: null });
  }
  return items;
}
export function requests() {
  const now = Date.now(), list = [];
  let streams = 0;
  for (const one of open) {
    if (own(one)) continue;
    if (isStream(one)) streams += 1; else list.push(one);
  }
  list.sort((a, b) => a.at - b.at);
  return { requests: { open: list.length, slowest: list.slice(0, 5).map((one) => ({ route: `${one.req.method} ${nameOf(one)}`, ms: now - one.at })) }, streams };
}

// ── The last moment ─────────────────────────────────────────────

const CUT = 'The server had to restart before this was finished. Please send it once more.';
/** For whoever sent something that takes long, when it can not become anything any more. */
export const cutOff = (res) => refuse(res, 503, 'RESTARTED', CUT, { retryAfterMs: 15_000 });
/** Streams end first. A browser connects again by itself, after so many ms. */
export function endStreams() { for (const one of open) if (isStream(one) && !one.res.writableEnded) one.res.end('retry: 2000\n\n'); }
/**
 * Nothing stays open any longer. Who waits for an answer gets one that says so, files that are on their way out break
 * off, and a player asks for the rest.
 */
export function endAll() {
  for (const one of open) {
    const { req, res } = one;
    if (res.writableEnded) continue;
    if (!res.headersSent) {
      cutOff(res);
      // Whoever was still working on it may come with an answer now. It has one.
      res.status = () => res; res.json = () => res; res.send = () => res; res.end = () => res; res.write = () => true; res.setHeader = () => res; res.set = () => res; res.writeHead = () => res;
      req.unpipe?.(); req.resume?.();
    }
  }
  endStreams();
}
/** How many still wait for an answer. */
export const openWork = () => [...open].filter((one) => !isStream(one)).length;
