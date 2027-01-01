// Settings, Care: what the server works on right now, and what a restart would do to it. Behind the vault.
//
//   GET /admin/care/work       -> { items: [Item], waiting: [{ queue, count }], requests: { open, slowest: [{ route, ms }] }, streams, ending }
//          Item     { id, kind, label, where, startedAt, progress, normal, force }: services/care/work/kinds.js.
//                   id stays the same after a restart. startedAt and progress can be null
//          waiting  only the lines with somebody in them
//          route    with the method before it and the places for IDs left open: 'POST /api/edit/process'
//          streams  how many pages listen for news
//          ending   null, or { since, until } while a restart in order is on its way
//   GET /admin/care/work/live  -> the same as text/event-stream. The first frame is { whole: true, ...all of the above }, then
//          only what changed, at most one a second: { items: [new or changed], gone: [ids], and those of the others that changed }.
//          A comment every 15 seconds. Read it with fetch: EventSource can't send the login

import { success } from '../../helpers/res_helper.js';
import { look, watch } from '../../services/care/work/view.js';

const BEAT_MS = 15_000, MOST_WAITING = 1024 * 1024;

export const getWork = async (_req, res) => { res.set('Cache-Control', 'no-store'); return success(res, await look()); };

export async function getWorkLive(_req, res) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  let stop = null, gone = false;
  const beat = setInterval(() => res.write(':\n\n'), BEAT_MS);
  res.once('close', () => { gone = true; clearInterval(beat); stop?.(); });
  // Whoever doesn't read for so long gets cut off, and the whole again when they come back.
  stop = await watch((news) => { if (res.writableLength > MOST_WAITING) res.destroy(); else if (!res.writableEnded) res.write(`data: ${JSON.stringify(news)}\n\n`); });
  if (gone) stop();
}
