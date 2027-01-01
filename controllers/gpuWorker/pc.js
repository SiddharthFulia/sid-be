// /gpu-worker/orders and /gpu-worker/state: the line between the settings and the owner's PC.
// The PC asks, this server answers; nothing of ours ever reaches it by itself. services/pc.
//
//   GET  /gpu-worker/orders?after=<n>   a long request of 25 seconds
//     -> { ask, now, orders: [{ n, do: 'start'|'stop'|'restart', program, mode: 'normal'|'force', until }] }
//        program: one of the six, 'all' of them, or 'script' for the window they run in.
//   POST /gpu-worker/state
//     { watcher, startsWithWindows, now, programs: [{ name, state, since, restarts, memory, work: [{ kind, progress }], waitsFor }],
//       card: { temperature, memoryUsed, memoryTotal, load }|null, log: [{ i, n, program, step, at }], began, bye? } -> { now }
//       The starter says window: 'none'|'open'|'hangs' instead of the programs.
//
// Headers of both: Authorization: Bearer <GPU_WORKER_TOKEN>, X-Watcher: <16 to 64 hex digits, new for every start>,
// X-Role: starter for the small one that only waits. X-Can: what it knows besides the three verbs (script). X-Ask: any number, comes back as `ask`, so that an answer out of
// some store on the way is never taken for a new one.
// 409 OTHER_WATCHER: another window on the PC listens already.

import { refuse } from '../../helpers/refuse.js';
import { isWorker } from '../../services/auth/workerKey.js';
import { pc } from '../../services/pc/index.js';

const ID = /^[0-9a-f]{16,64}$/, CAN = ['script'], ASK = /^\d{1,12}$/, AFTER = /^\d{1,16}$/;
const ok = (res, data) => res.json({ status: true, message: 'ok', data });
const other = (res) => refuse(res, 409, 'OTHER_WATCHER', 'Another window on this PC listens already.');

/** Also on a computer for development never without a token: this is a way into the PC. */
const known = (what) => async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-transform');
  if (!isWorker(req)) return refuse(res, 401, 'UNAUTHORIZED', 'Invalid worker token');
  const id = req.get('x-watcher') ?? '';
  if (!ID.test(id)) return refuse(res, 400, 'VALIDATION', 'X-Watcher is missing.');
  const said = (req.get('x-can') ?? '').split(' ');
  return what(req, res, { id, role: req.get('x-role') === 'starter' ? 'starter' : 'script', can: CAN.filter((one) => said.includes(one)) });
};

export const getOrders = known(async (req, res, who) => {
  const { after = '0' } = req.query, ask = req.get('x-ask') ?? '0';
  if (typeof after !== 'string' || !AFTER.test(after) || !ASK.test(ask)) return refuse(res, 400, 'VALIDATION', 'after is a number.');
  const gone = new AbortController();
  res.once('close', () => gone.abort());
  const answer = await pc.orders({ ...who, after: Number(after) }, gone.signal);
  if (!answer) return other(res);
  if (res.destroyed) return undefined;
  return ok(res, { ask: Number(ask), now: Date.now(), ...answer });
});

export const postState = known((req, res, who) => (pc.said(who, req.body) ? ok(res, { now: Date.now() }) : other(res)));
