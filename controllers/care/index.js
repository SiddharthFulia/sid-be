// Settings, Storage and Server: looking after the server. Behind the vault; what changes something, and
// the names in the home folder, need the second key too (header X-Care-Key, services/care/key.js).
//
//   GET  /admin/care                       what runs, what can be cleaned, what is at work
//     hidden: { folders: [{ path, sizeBytes }], held: [{ program, sizeBytes }] | null, docker: { sizeBytes, unusedBytes } | null },
//     or null: without administrator rights, or not looked at yet
//     rights: 'all' | 'own'; each item has `advice`, and the whole answer too: what nobody uses (services/care/advice.js)
//   POST /admin/care/open  { password }    the second key, good for 15 minutes
//   GET  /admin/care/home                  the things in the home folder, with `advice`, and in its trash. lookedAt: as of when
//   GET  /admin/care/judge                 the room for programs of visitors: { supported, why, root, state, tools, disk, busy }
//     state: what scripts/judge-setup.sh state says, or null. tools: [{ id, label, sets, bytes, loadBytes }].
//     Its orders are jobs: { kind: 'judge', ids: [order, …] }, order: plan, install, check, look, renew, switch-on,
//     switch-off, undo. Behind plan and install a set (small, all) or ids of tools; with nothing behind them it is the small one.
//     A failed one has code WALL, MISSING, NO_ROOM, NOT_READY, TOO_LONG or NOT_DONE, and its last words say why
//   GET  /admin/care/jobs                  the last 50 jobs
//   POST /admin/care/jobs  { kind, ids, again, mode, lookedAt, shown }    starts one: 202 { job }, or 409 BUSY { job }
//     lookedAt, shown: for clean, trash and empty-trash, what the owner had on show when they pressed. lookedAt is that of the
//     `advice` (or `at` before the first look), for what lies in the home folder that of /home. shown is, for each id,
//     { verdict, lastUsedAt }, null when it had none. If one of them was used since, or the advice is stricter now, nothing
//     goes, and its line says so with `used`. 400 OLD_LOOK: the order says nothing of what was shown
//   POST /admin/care/jobs/:id/force        a restart that waits for what is at work waits no longer
//   GET  /admin/care/jobs/:id/events?after=        its lines as they come, then its end

import { jsonBody } from '../../helpers/jsonBody.js';
import logger from '../../helpers/logger.js';
import { patientAnswer } from '../../helpers/patientAnswer.js';
import { refuse } from '../../helpers/refuse.js';
import { success } from '../../helpers/res_helper.js';
import { force, home, judge, start, view } from '../../services/care/index.js';
import { orderIn } from '../../services/care/input.js';
import { ID, follow, listJobs } from '../../services/care/jobs.js';
import { until } from '../../services/care/key.js';
import { WHY_NOT, supported } from '../../services/care/script.js';
import { fewBrackets } from '../../services/limits/bodies.js';

export const readBody = jsonBody('16kb', 'That is too much for one request. 16 KB is the most.', undefined, fewBrackets);
export const fresh = (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); };

const FAILED = 'The server could not be asked just now. Try again in a minute.';
/** The script may take its time with whatever goes out as JSON. The stream of a job has signs of life of its own. */
const answer = (what, { stream = false } = {}) => async (req, res) => {
  const begun = stream ? () => false : patientAnswer(res);
  try { return await what(req, res); } catch (err) {
    if (res.headersSent && !begun()) { res.destroy(); return undefined; }
    if (err.status) return refuse(res, err.status, err.code, err.message);
    logger.error('[care]', err.message);
    return refuse(res, 500, 'FAILED', FAILED);
  }
};

export const getCare = answer(async (req, res) => success(res, await view(until(req))));
export const getJudge = answer(async (_req, res) => success(res, await judge()));
export const getHome = answer(async (_req, res) => (supported() ? success(res, await home()) : refuse(res, 400, 'NOT_SUPPORTED', WHY_NOT)));
export const getJobs = answer(async (_req, res) => success(res, { jobs: await listJobs() }));
export const postJob = answer(async (req, res) => {
  const order = orderIn(req.body);
  if (!supported()) return refuse(res, 400, 'NOT_SUPPORTED', WHY_NOT);
  const { job, busy, refused } = await start(order);
  if (refused) return refuse(res, 400, 'REFUSED', refused);
  if (busy) return res.status(409).json({ status: false, message: 'Something else is at work on the server. Wait until it is done.', code: 'BUSY', data: { job: busy } });
  return success(res, { job }, 'OK', 202);
});
export const postForce = answer(async (req, res) => {
  const { job, late } = await force(req.params.id);
  if (!job) return refuse(res, 404, 'NO_JOB', 'This job is not there any more.');
  if (late) return refuse(res, 409, 'TOO_LATE', 'This one does not wait any more, so there is nothing to force.');
  return success(res, { job }, 'OK', 202);
});
export const getEvents = answer(async (req, res) => {
  const { id } = req.params, { after } = req.query;
  const how = ID.test(id) ? await follow(id, typeof after === 'string' && /^\d{1,6}$/.test(after) ? Number(after) : 0, res) : 'none';
  if (how === 'none') return refuse(res, 404, 'NO_JOB', 'This job is not there any more.');
  if (how === 'many') return refuse(res, 429, 'TOO_MANY_OPEN', 'Too many open tabs are listening. Close one and try again.', { retryAfterMs: 5000 });
  return undefined;
}, { stream: true });
