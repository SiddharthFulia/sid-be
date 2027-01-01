// Settings: the PC with the graphics card. Behind the vault; pressing something needs the second key too.
//
//   GET  /admin/care/pc -> { on, seenAt, watcher, startsWithWindows, card: { temperature, memoryUsed, memoryTotal, load }|null,
//                            programs: [{ name, label, state, since, restarts, memory, work: [{ kind, progress }], waitsFor, job }], log: [{ at, name, step, say }] }
//   POST /admin/care/pc { do: 'start'|'stop'|'restart', program: name|'all', mode: 'normal'|'force' } -> 202 { job }
//        409 PC_OFF, SWITCHED_OFF, BUSY { job } · 429 TOO_MANY { retryAfterMs } · 400 VALIDATION
//
// on: the PC was heard of in the last 45 seconds. watcher: a window with the programs is open there; if not, the small
// starter listens, and only a start can do something. card in °C, bytes and percent. The log of a job is the one of all
// jobs: GET /admin/care/jobs/:id/events.

import logger from '../../helpers/logger.js';
import { refuse } from '../../helpers/refuse.js';
import { PcError } from '../../services/pc/jobs.js';
import { pc } from '../../services/pc/index.js';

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
