// What a visitor can do with a run. Every function takes `who` (who.js) and finds the line with its owner, or says
// that there is none.

import crypto from 'crypto';
import { clearSoon, Diary, addRun, endsAt, inOne, modelRowOf, runOf, datasetOf, showModel, kindOf, withLarge } from './store.js';
import { allowance, assertMayRun, assertRoom, takeBytes, takePieceBytes, takeRun, takeTry, timeLeft } from './limits.js';
import { DAY, LIMITS } from './config.js';
import { MlError, invalid, notFound } from './errors.js';
import { card } from './card.js';
import { logLine } from './facts.js';
import { takePiece } from './feed.js';
import { idIn, nextOf, pageIn, slugIn } from './input.js';
import { close } from './job.js';
import { read, send } from './large.js';
import { jobOf, lanes, letGoOfDeleted, look, lookSoon, shownOf } from './line.js';
import { shown } from './live.js';
import { aimOf } from './shared/core/run.js';
import { modelOf } from './models.js';
import { pack } from './pack.js';
import { PLACES, asNew, closest, doneIn, moveTo, otherThan } from './place.js';
import { planFor, trainsAt } from './plan.js';
import { tables } from './schema.js';
import { isComing, note, touched } from './stream.js';

const WAITS = ['queued', 'feeding'], STATUSES = ['queued', 'feeding', 'running', 'paused', 'done', 'failed', 'stopped'];
const json = (text) => (text ? JSON.parse(text) : null);
const notNow = (message) => new MlError(409, 'NOT_NOW', message);
const nothing = Buffer.alloc(0);
const printOf = ({ size, modified, sum }) => crypto.createHash('sha256').update(`${size}:${modified}:${sum}`).digest('hex');

const again = (who, id) => shown(runOf(who.owner, id));
function full(run) {
  const { result, curves, note: why } = tables().p.result.get({ id: run.id }) ?? {}, out = shown(run);
  return { ...out, ...(why && { error: why }), result: json(result), curves: json(curves) };
}

// ── Starting ────────────────────────────────────────────────────

const WHERE = { server: 'on the server', gpu: 'on the graphics card' }, hours = (ms) => { const n = Math.max(1, Math.round(ms / 3_600_000)); return n === 1 ? 'an hour' : `${n} hours`; };
const door = (lane, { owner, ip }) => {
  const wait = lanes[lane].estimateFor(owner, ip), { doorMs } = lanes[lane].numbers;
  if (wait !== null && wait > doorMs) throw new MlError(503, 'QUEUE_FULL', `The line ${WHERE[lane]} is longer than ${hours(doorMs)} right now. Training in the browser works as always.`, { retryAfterMs: 300_000, data: { estimateMs: wait } });
};
/** The owner of the site can switch a place off. What stands in its line waits until it is on again. */
async function isOpen(lane, slug) {
  if (!lanes[lane].closed) return;
  const other = otherThan(lane), found = await modelOf(slug), takes = found && !lanes[other].closed && (other === 'server' || card().on) && trainsAt(found, other, card());
  throw new MlError(503, 'PLACE_OFF', `Nothing new trains ${WHERE[lane]} right now.${takes ? ` It can train ${WHERE[other]}.` : ''} Training in the browser works as always.`, { retryAfterMs: 600_000, data: { where: takes ? other : null } });
}
/** What is kept of an order besides its line: { head, body }, or null. */
function inputOf(data, recipe) {
  if (data.kind === 'own') return { head: '', body: pack({ n: data.rows, d: data.d, classes: data.classes, columns: data.columns, target: data.target }, data.X, data.y) };
  if (data.kind === 'file') return { head: JSON.stringify({ size: data.size, classes: data.classes, columns: data.columns, target: data.target, stats: data.stats }), body: nothing };
  return recipe ? { head: recipe, body: nothing } : null;
}
/** What came with an order says where a run of it could go: { server?: plan, gpu?: plan } for the places that take it, and what the others said goes into `refused`. */
async function plansFor(places, order, data, refused) {
  const plans = {};
  let known = null;                                                      // own numbers are looked at once, for both places
  for (const where of places) {
    if (refused[where]) continue;
    try { plans[where] = await planFor({ ...order, where }, known ?? data, card()); } catch (err) { if (!(err instanceof MlError) || places.length === 1) throw err; refused[where] = err; continue; }
    const { kind, rows, columns, classes, datasetId, fromRows } = plans[where];
    if (kind === 'own' || kind === 'dataset') known = { kind: 'known', what: { kind, rows, columns, classes, datasetId, fromRows } };
  }
  return plans;
}
export async function create(who, order) {
  const { q, p } = tables(), { owner, ip } = who, auto = order.where === 'auto', places = auto ? PLACES : [order.where];
  const same = () => order.request && q.sameRequest.get({ owner, request: order.request });
  const before = same();
  if (before) return shown(before);
  const refused = {}, may = (lane) => { assertMayRun(who, lane, lanes[lane].nextFreeMs()); door(lane, who); };
  /** Each place may say no. When all of them did, the visitor hears the one that says most. */
  const ask = async (lanesOf, what) => { for (const lane of lanesOf) if (!refused[lane]) try { await what(lane); } catch (err) { if (!(err instanceof MlError)) throw err; refused[lane] = err; } };
  const left = () => { if (places.every((lane) => refused[lane])) throw closest(refused); };
  await ask(places, async (lane) => { await isOpen(lane, order.model); may(lane); });
  left();
  takeTry(who);
  let { data } = order;
  if (data.kind === 'dataset') {
    const row = datasetOf(owner, data.dataset), rows = p.rows.get({ id: row.id }), body = async () => { const pack = await read('rows', row.id); if (!pack) throw notFound('This data set'); return pack; };
    if (!rows) throw notFound('This data set');
    data = { kind: 'dataset', row, read: body, columns: json(rows.head), recipe: data.recipe ?? rows.recipe, own: data.recipe };
  }
  const plans = await plansFor(places, order, data, refused);
  left();
  const input = inputOf(data, data.own), bytes = input ? input.head.length + input.body.length : 0;
  if (data.kind === 'file') {
    const wants = (data.bytes ?? data.rows * (data.d + 1) * 4) * Object.values(plans)[0].passes, { pieceBytesLeft } = allowance(who);
    if (wants > pieceBytesLeft) throw new MlError(429, 'PIECES_USED', `This would send ${gb(wants)} of pieces, and ${gb(pieceBytesLeft)} are left for today. A sample of the file trains here as well, and the whole file trains in the browser.`, { retryAfterMs: DAY - (Date.now() % DAY), data: { bytes: wants, left: pieceBytesLeft } });
  }
  /** The place where it would be done first, of those that still take it. Asked again when its numbers are written: others came in meanwhile. */
  const pick = () => {
    for (const lane of Object.keys(plans)) if (!refused[lane]) try { may(lane); } catch (err) { if (!(err instanceof MlError)) throw err; refused[lane] = err; }
    left();
    assertRoom(owner, 'runs', bytes);
    const when = Object.keys(plans).filter((lane) => !refused[lane]).map((lane) => ({ lane, ms: auto ? doneIn(lane, asNew(who, plans[lane])) : 0 }));
    return when.reduce((best, one) => (one.ms < best.ms ? one : best)).lane;
  };
  pick();
  if (bytes) takeBytes(who, bytes);
  return withLarge('inputs', input?.body, (id) => {
    // Others came in while that was worked out and written, maybe the same order a second time.
    const twin = same();
    if (twin) return shown(twin);
    const lane = pick();
    if (data.kind === 'dataset') { datasetOf(owner, data.row.id); q.useDataset.run({ id: data.row.id, owner, endsAt: endsAt(owner) }); }
    takeRun(who);
    const run = addRun(id, { ...plans[lane], auto: auto ? 1 : 0, owner, ipHash: ip, request: order.request, name: order.name, seed: order.seed, print: data.kind === 'file' ? printOf(data.print) : null }, input && { head: input.head, bytes: input.body.length });
    const diary = new Diary(run.id);
    note(diary, 'run.queued', { ...lanes[lane].placeOf(run.id), where: lane, why: 'new' });
    logLine(diary, 'ordered', { where: lane, auto });
    lookSoon();
    return shown(run);
  });
}
const gb = (n) => (n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(1)} GB` : `${Math.round(n / 1024 ** 2)} MB`);

// ── Looking ─────────────────────────────────────────────────────

export function list({ owner }, query) {
  const { q } = tables(), { limit, at, before } = pageIn(query), status = STATUSES.includes(query.status) ? query.status : null, model = slugIn(query.model);
  const page = { owner, status, model, at, before, limit: limit + 1 };
  const rows = query.dataset ? q.runsOfDataset.all({ ...page, dataset: datasetOf(owner, idIn(query.dataset, 'This data set')).id }) : model ? q.runsOfModel.all(page) : q.runs.all(page);
  return { items: rows.slice(0, limit).map(shown), next: nextOf(rows, limit) };
}
export function one({ owner }, id) {
  const run = runOf(owner, id);
  tables().q.useRun.run({ id, owner, endsAt: endsAt(owner) });
  return full(run);
}
export function compare({ owner }, ids) {
  const list = [...new Set(String(ids ?? '').split(',').filter(Boolean))];
  if (list.length < 2 || list.length > LIMITS.compare) throw invalid('ids', `2 to ${LIMITS.compare} runs can be compared.`);
  const runs = list.map((id) => full(runOf(owner, idIn(id, 'This run'))));
  const facts = runs.map((r) => ({ model: r.model, way: r.way, seed: r.seed, where: r.where, 'data.kind': r.data.kind, 'data.id': r.data.id, 'data.rows': r.data.rows, ...Object.fromEntries(Object.entries(r.data.options ?? {}).map(([k, v]) => [`data.options.${k}`, v])), ...Object.fromEntries(Object.entries(r.params).map(([k, v]) => [`params.${k}`, v])) }));
  const keys = [...new Set(facts.flatMap(Object.keys))];
  return { runs, differ: keys.filter((key) => facts.some((f) => JSON.stringify(f[key]) !== JSON.stringify(facts[0][key]))) };
}
export function name({ owner }, id, text) { runOf(owner, id); tables().q.nameRun.run({ id, owner, name: text }); touched({ id }); return shown(runOf(owner, id)); }

// ── Steering ────────────────────────────────────────────────────

export function stop(who, id) {
  const run = runOf(who.owner, id);
  if (run.status === 'running') {
    const job = jobOf(id);
    if (job) job.stop(); else close(run, { status: 'stopped' });
    lookSoon();                                                       // the next one in line hears that it is sooner
  } else if (!run.finishedAt) { lanes[run.lane].forget(id); close(runOf(who.owner, id), { status: 'stopped' }); lookSoon(); }
  return again(who, id);
}
const room = (owner) => { if (tables().q.countPaused.pluck().get({ owner }) >= LIMITS.paused[kindOf(owner)]) throw new MlError(429, 'TOO_MANY', 'More runs cannot be paused. Go on with one of them or stop it first.', { retryAfterMs: 30_000 }); };
export function pause(who, id) {
  const run = runOf(who.owner, id);
  if (run.kind !== 'file' || !(run.status === 'running' || WAITS.includes(run.status))) throw notNow('Only a run with a file that waits or trains can be paused.');
  room(who.owner);
  if (run.status === 'running') jobOf(id)?.leave('visitor');
  else { lanes[run.lane].forget(id); lanes[run.lane].pause(run, 'visitor'); lookSoon(); }
  return again(who, id);
}
export async function resume(who, id, { print }) {
  const run = runOf(who.owner, id);
  if (run.status !== 'paused') throw notNow('This run is not paused.');
  const sum = print?.sum ?? print?.check;
  if (typeof print?.size !== 'number' || typeof sum !== 'string' || printOf({ size: print.size, modified: print.modified, sum }) !== run.print) throw new MlError(409, 'OTHER_FILE', 'This is another file than at the start, or it was changed since. The run can only go on with the same one.');
  await isOpen(run.lane, run.model);
  if (runOf(who.owner, id).status !== 'paused') throw notNow('This run is not paused.');
  line(who, run, run.lane);
  isComing(id);
  // Who kept their turn stands where they were (pause() in line.js), anybody else behind all.
  tables().q.again.run({ id, at: Math.min(Date.now(), run.queuedAt), late: 0, attempt: 0, pauses: 0 });
  note(new Diary(id), 'run.queued', { ...lanes[run.lane].placeOf(id), where: run.lane, why: 'resumed' });
  look();
  return again(who, id);
}
/** May it stand in that line? It is no new run, so only what counts for a line is asked. */
function line({ owner, ip }, run, lane) {
  assertOpen(lane);
  const { q } = tables(), kind = kindOf(owner);
  if (run.status === 'paused' && q.countActive.pluck().get({ owner }) >= LIMITS.atOnce[kind]) throw new MlError(429, 'TOO_MANY', 'Other runs of yours are waiting or training. Wait until one is done, or stop it.', { retryAfterMs: 30_000 });
  // Whoever paused was in this line already. It may not say "full" to somebody who comes back.
  if (!(run.status === 'paused' && run.lane === lane) && q.countWaiting.pluck().get({ lane }) >= lanes[lane].numbers.queue) throw new MlError(503, 'QUEUE_FULL', 'The line is full right now. Try again in a moment.', { retryAfterMs: lanes[lane].nextFreeMs() });
  if (timeLeft(owner, lane, ip) <= 0) throw new MlError(429, 'TIME_USED', 'The training time for today is used up. It starts again at midnight UTC.', { retryAfterMs: 3_600_000 });
}
/** The same order in the other line (place.js). */
export async function move(who, id, where) {
  const { owner } = who, run = runOf(owner, id);
  if (where !== 'server' && where !== 'gpu') throw invalid('where', 'Where should it be trained: on the server or on the graphics card?');
  if (where === run.lane) throw notNow('It is in that line already.');
  const waits = () => { const now = runOf(owner, id); if (!(WAITS.includes(now.status) || now.status === 'paused') || now.lane !== run.lane) throw notNow('Only a run that waits or is paused can change its place.'); return now; };
  waits();
  await isOpen(where, run.model);
  // The visitor has chosen: from now on it stays where it is.
  await moveTo(run, where, { still: () => { waits(); line(who, run, where); }, turn: Date.now(), auto: 0 });
  look();
  return again(who, id);
}

export function remove({ owner }, id) {
  runOf(owner, id);
  inOne(() => tables().q.dropRun.run({ id, owner }));
  letGoOfDeleted();
  touched({ owner, gone: [id] });
  clearSoon();
}

// ── Pieces ──────────────────────────────────────────────────────

const answers = new Map();                                              // what a model needs of y, for the pieces
export async function piece(req, who, id, pass, part) {
  const run = runOf(who.owner, id);
  if (run.kind !== 'file') throw notNow('This run has its data already.');
  if (run.finishedAt) throw new MlError(410, 'OVER', 'This run has ended.');
  if (!answers.has(run.model)) { const model = await modelOf(run.model); answers.set(run.model, (classes) => aimOf(model, { classes })); }
  const window = lanes[run.lane].windowOf(id);
  try {
    return await takePiece(req, { window, run, pass, part, answer: answers.get(run.model)(run.classes), counted: (bytes) => takePieceBytes(who.owner, who.ip, bytes) });
  } catch (err) {
    // What is true now, not what was when the piece set out.
    if (err.code === 'NOT_WANTED') {
      const { feed = null, estimateMs = null } = shownOf(runOf(who.owner, id));
      err.more = { data: { feed }, ...(!feed?.want.length && estimateMs !== null && { retryAfterMs: Math.min(60_000, Math.max(5000, estimateMs)) }) };
    }
    throw err;
  }
}

// ── Models ──────────────────────────────────────────────────────

/** Answers with a model. Its 8 MB go from their file into their place in the JSON, without becoming an object. */
async function sendModel(res, row) {
  const front = JSON.stringify({ status: true, message: 'ok', data: { ...showModel(row), state: 0 } });      // ends with 0}}
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (!await send(res, 'states', row.id, { parts: () => [front.slice(0, -3), '}}'] })) throw notFound('This model');
}
export function modelOfRun({ owner }, id, res) {
  runOf(owner, id);
  const row = tables().q.modelOfRun.get({ id, owner });
  if (!row) throw new MlError(409, 'NO_RESULT', 'There is no trained model of this run.');
  return sendModel(res, row);
}
export const model = ({ owner }, id, res) => sendModel(res, modelRowOf(owner, id));
export function models({ owner }, query) {
  const { q } = tables(), { limit, at, before } = pageIn(query), slug = slugIn(query.model), page = { owner, at, before, limit: limit + 1, model: slug };
  const rows = slug ? q.modelsOfModel.all(page) : q.models.all(page);
  return { items: rows.slice(0, limit).map(showModel), next: nextOf(rows, limit) };
}
export function nameModel({ owner }, id, text) { modelRowOf(owner, id); tables().q.nameModel.run({ id, owner, name: text }); return showModel(modelRowOf(owner, id)); }
export function removeModel({ owner }, id) { modelRowOf(owner, id); inOne(() => tables().q.dropModel.run({ id, owner })); touched({ owner }); clearSoon(); }
