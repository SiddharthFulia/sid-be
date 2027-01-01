// Settings, Machine learning: what goes on, whose it is, and what the owner can do about it. Behind the vault. Names,
// sizes, models, times and states, and whose something is. Never rows, names of columns, recipes, settings or results:
// there is no route for them, and tests/ml/owner.test.mjs holds that.
//
//   GET    /admin/ml?days=          counts of the last days and the room, nothing of anybody
//   GET    /admin/ml/live           the events live.now (each second), live.line and live.failed (when they change)
//   GET    /admin/ml/runs           ?status=&where=&model=&person=&order=new|old|big|long&after=&limit=  -> { items, next, total }
//   GET    /admin/ml/datasets       ?person=&order=new|old|big…    GET /admin/ml/models  ?model=&person=&order=new|old|big…
//   GET    /admin/ml/people         ?who=account|guest&order=big|many…
//   POST   /admin/ml/search         { kind, q, and the same filters }: the beginning of a name. In the body, because the web server writes every address into its log
//                                   { kind, ids }: how these stand now, for a page that has them on show
//   POST   /admin/ml/runs/:id/stop
//   DELETE /admin/ml/runs|datasets|models/:id, /admin/ml/people/:no     -> { deleted: { runs, datasets, models, bytes } }
//   POST   /admin/ml/delete         { kind, ids }, up to 200
//   POST   /admin/ml/places/:where  { on, why }
//   GET    /admin/ml/log            what was pressed here

import logger from '../../helpers/logger.js';
import { refuse } from '../../helpers/refuse.js';
import { LIMITS } from '../../services/ml/config.js';
import { MlError } from '../../services/ml/errors.js';
import { overview } from '../../services/ml/owner.js';
import { remove, removeMany, removePerson, setPlace, stop } from '../../services/ml/ownerActs.js';
import { KINDS, list } from '../../services/ml/ownerLists.js';
import { watch } from '../../services/ml/ownerLive.js';
import { lastPressed } from '../../services/ml/ownerTables.js';

export const getMl = async (req, res) => {
  const days = Math.min(90, Math.max(1, parseInt(req.query.days, 10) || 30));
  return res.json({ status: true, message: 'ok', data: await overview(days) });
};

function fault(err, req, res) {
  if (res.headersSent) { res.destroy(); return undefined; }
  if (err instanceof MlError) return refuse(res, err.status, err.code, err.message, err.more);
  logger.error(`machine learning, owner: ${req.method} ${req.route?.path ?? ''}`, err.code ?? err.message);
  return refuse(res, 500, 'FAILED', 'That did not work. Try again in a minute.');
}
const answer = (what) => async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try { return res.json({ status: true, message: 'ok', data: await what(req) }); } catch (err) { return fault(err, req, res); }
};
const body = (req) => (req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {});
/** What is searched for only counts in a body. */
const listed = (kind) => answer(({ query: { q: _q, ids: _ids, ...query } }) => list(kind, query));

export const getMlRuns = listed('runs');
export const getMlDatasets = listed('datasets');
export const getMlModels = listed('models');
export const getMlPeople = listed('people');
export const searchMl = answer((req) => {
  const { kind, ...query } = body(req);
  if (!KINDS.includes(kind)) throw new MlError(400, 'VALIDATION', 'Look for what: runs, data sets, models or people?', { field: 'kind' });
  return list(kind, query);
});
export const postMlStop = answer((req) => stop(req.params.id));
export const deleteMlRun = answer((req) => remove('runs', req.params.id));
export const deleteMlDataset = answer((req) => remove('datasets', req.params.id));
export const deleteMlModel = answer((req) => remove('models', req.params.id));
export const deleteMlPerson = answer((req) => removePerson(req.params.no));
export const postMlDelete = answer((req) => removeMany(body(req)));
export const postMlPlace = answer((req) => setPlace(req.params.where, body(req)));
export const getMlLog = answer(() => ({ items: lastPressed() }));

// ── Live ────────────────────────────────────────────────────────

const MOST = 20, HOUR = 3_600_000;
const open = new Set();
/** Before the server ends. */
export function closeLive() { for (const end of [...open]) end(); }

export const getMlLive = (req, res) => {
  if (open.size >= MOST) { refuse(res, 429, 'TOO_MANY', 'Too many pages are watching already. Close one of them.', { retryAfterMs: 10_000 }); return; }
  let blind = null, late = null, hour = null;
  const over = (cut = false) => {
    if (!open.delete(over)) return;
    blind?.();
    clearTimeout(late); clearTimeout(hour);
    if (cut) res.destroy(); else res.end();
  };
  const begin = () => {
    if (res.headersSent) return;
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write(': hello\n\n');
  };
  // Every picture is whole. Whoever reads slowly misses some, and gets everything of the newest when there is room again.
  let behind = false;
  const hear = (frames, whole) => {
    begin();
    if (res.writableNeedDrain) { behind = true; late ??= setTimeout(() => over(true), LIMITS.stillMs); return; }
    clearTimeout(late); late = null;
    res.write((behind ? whole() : frames).join(''));
    behind = false;
  };
  open.add(over);
  res.once('close', () => over(true));
  res.on('error', () => over(true));                                   // without this a write that fails would end the whole server
  // The login was looked at once, at the beginning. So nobody listens on for more than an hour: the page asks again by itself.
  hour = setTimeout(() => over(), HOUR);
  hour.unref();
  try { blind = watch(hear); if (!open.has(over)) blind(); } catch (err) { open.delete(over); clearTimeout(hour); fault(err, req, res); }
};
