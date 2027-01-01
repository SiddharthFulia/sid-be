// The log of an order, for the page that waits for it. Only for the one who ordered, by the same key as the order, and for
// the owner. Whoever may not read it hears the same as for an order that never was.
//
//   GET /orders/:queue/:job/log?since=   -> { state, lines: [{ n, at, step, say, before?, part? }], end }, from line `since` on
//   with Accept: text/event-stream       -> the same as it happens: first everything from there, then only new or changed
//                                           lines. It closes after { end: true }. A comment every 15 seconds

import { refuse } from '../../helpers/refuse.js';
import { success } from '../../helpers/res_helper.js';
import { mayRead } from '../../services/queues/mine.js';
import { follow, story } from '../../services/queues/story.js';
import { ipHash } from '../../services/swarm/workspace.js';

const BEAT_MS = 15_000, MOST = { visitor: 12, all: 300 }, MOST_WAITING = 256 * 1024;
const open = new Map();
let count = 0;

export function getLog(req, res) {
  const { queue, job } = req.params, since = Math.max(0, Math.min(1e9, Math.floor(Number(req.query.since)) || 0));
  res.set('Cache-Control', 'no-store');
  const now = job.length <= 100 && mayRead(req, queue, job) ? story(queue, job, since) : null;
  if (!now) return refuse(res, 404, 'NO_ORDER', 'There is no log for that order here.');
  if (!String(req.get('accept') ?? '').includes('text/event-stream')) return success(res, now);

  const who = ipHash(req), mine = open.get(who) ?? 0;
  if (count >= MOST.all || (!req.vault && mine >= MOST.visitor)) return refuse(res, 429, 'TOO_MANY', 'Too many pages are following their orders right now. This one looks again by itself.', { retryAfterMs: 15_000 });
  open.set(who, mine + 1); count += 1;
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  let stop = null, over = false;
  const beat = setInterval(() => res.write(':\n\n'), BEAT_MS);
  res.once('close', () => {
    over = true; clearInterval(beat); stop?.(); count -= 1;
    if (open.get(who) > 1) open.set(who, open.get(who) - 1); else open.delete(who);
  });
  stop = follow(queue, job, since, (news) => {
    if (res.writableEnded) return;
    if (res.writableLength > MOST_WAITING) { res.destroy(); return; }
    res.write(`data: ${JSON.stringify(news)}\n\n`);
    if (news.end) { stop?.(); res.end(); }
  });
  if (over || res.writableEnded) stop();
  return undefined;
}
