// Settings: the PC with the graphics card. Behind the vault; pressing something needs the second key too.
//
//   GET  /admin/care/pc -> { on, seenAt, watcher, startsWithWindows, logs: true, script: { state, since, starter, job }, card: { temperature, memoryUsed, memoryTotal, load }|null,
//                            programs: [{ name, label, state, since, restarts, memory, work: [{ kind, progress }], waitsFor, job }], log: [{ at, name, step, say }] }
//   POST /admin/care/pc { do: 'start'|'stop'|'restart', program: name|'all'|'script', mode: 'normal'|'force' } -> 202 { job }
//        409 PC_OFF, SWITCHED_OFF, SILENT, OLD_SCRIPT, BUSY { job } · 429 TOO_MANY { retryAfterMs } · 400 VALIDATION
//   GET  /admin/pc/logs?program=all|script|name&after=<n>     server-sent events: state, lines, gone
//        429 TOO_MANY_OPEN { retryAfterMs } · 400 VALIDATION
//
// on: the PC was heard of in the last 45 seconds. watcher: the script (the window with the programs) speaks itself.
// script: the window as a whole, or null when the one on the PC is from before this. state: running, stopping, stopped, silent (it is there, but hangs), or null when nobody
// knows. starter: the small one listens that can open a window again. card in °C, bytes and percent. The log of a job is the one of all
// jobs: GET /admin/care/jobs/:id/events.

import logger from '../../helpers/logger.js';
import { refuse } from '../../helpers/refuse.js';
import { PcError } from '../../services/pc/jobs.js';
import { pc } from '../../services/pc/index.js';
import { ALL, NAMES } from '../../services/pc/words.js';

const answer = (status, what) => (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    return res.status(status).json({ status: true, message: 'ok', data: what(req) });
  } catch (err) {
    if (err instanceof PcError) return refuse(res, err.status, err.code, err.message, err.more);
    logger.error('the PC with the graphics card', err.code ?? err.name);
    return refuse(res, 500, 'FAILED', 'That did not work. Try again in a minute.');
  }
};

export const getPc = answer(200, () => pc.view());
export const postPc = answer(202, (req) => ({ job: pc.press(req.body) }));

/** The second key is asked for when a stream opens. An open one goes on. */
export function getPcLogs(req, res) {
  const { program = ALL, after = '0' } = req.query;
  res.setHeader('Cache-Control', 'no-store');
  if (typeof program !== 'string' || ![ALL, ...NAMES].includes(program)) return refuse(res, 400, 'VALIDATION', 'There is no such program on the PC.');
  if (typeof after !== 'string' || !/^\d{1,15}$/.test(after)) return refuse(res, 400, 'VALIDATION', 'after is a number.');
  let head = () => {
    head = () => {};
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-store, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 2000\n\n');
  };
  const write = (text) => { head(); if (!res.writableEnded && !res.destroyed) res.write(text); };
  const leave = pc.look({ program, after: Number(after) }, {
    write: (event, data) => write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
    beat: () => write(': still here\n\n'),
    size: () => res.writableLength,
    end: () => { if (!res.writableEnded) res.end(); },
  });
  if (!leave) return refuse(res, 429, 'TOO_MANY_OPEN', 'Too many open tabs are looking. Close one and try again.', { retryAfterMs: 5000 });
  res.on('error', leave);
  res.once('close', leave);
  if (res.destroyed) leave();
  return undefined;
}
