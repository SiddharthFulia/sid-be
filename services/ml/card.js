// The slots of the graphics card: the PC says how many runs it can take at the same time. It asks for work, nobody here can reach it: the run whose turn it is gets a
// message in ml_queue (or is told when the PC asks over HTTP), the PC fetches it, and from then on everything it
// says has the run's number and its own. A PC that is silent for 45 seconds has lost its runs.
//
// The endpoints are in README.md under "The worker of the graphics card".

import logger from '../../helpers/logger.js';
import { publishMlJob } from '../aiVideo/messageQueue.js';
import { CARD, LIMITS, PIECES } from './config.js';
import { MlError } from './errors.js';
import { drawn, framesIn } from './frames.js';
import { helper } from './helper.js';
import { ID } from './input.js';
import { Job, close } from './job.js';
import { read, send } from './large.js';
import { Lane, addLane, lookSoon } from './line.js';
import { modelOf, setOf } from './models.js';
import { gzip, pack, startOf, unpackedSize } from './pack.js';
import { tables } from './schema.js';
import { plain, thin } from './thin.js';
import { Window } from './window.js';

const CALL_MS = 60_000;
const WAITS = new Set(['queued', 'feeding']);
const PLACE = '<what was kept>';                          // where it goes into a head, see jobPack
const gpu = new Lane('gpu', CARD);
gpu.resends = true;
const begun = Date.now();
const pc = { at: 0, known: false, workerId: null, temperature: null, memoryFree: null, memoryTotal: null, busy: null, waits: null, warm: false, models: null, sets: [], running: [], slots: 1 };
/** Runs that were lost to us while the PC goes on with them, and that it doesn't know of yet: they still take one of the places it speaks of. told: those it has heard of. */
let apart = 0; const told = new Set();
const rooms = new Map();                                  // run with a file → how often in a row it was given back without having learned anything that was kept
const isOn = () => pc.at > 0 && Date.now() - pc.at < CARD.onMs;
/** What a visitor and the owner see of the PC. */
export const card = () => (isOn() ? { on: true, busy: gpu.jobs.length ? 'ml' : pc.busy, waits: pc.waits, temperature: pc.temperature, warm: pc.warm, memoryFree: pc.memoryFree, memoryTotal: pc.memoryTotal, models: pc.models, seenAt: pc.at }
  : { on: false, busy: null, waits: null, temperature: null, warm: false, memoryFree: null, memoryTotal: null, models: pc.models, seenAt: pc.at || null });

gpu.work = {
  free: () => (!isOn() ? 'off' : pc.busy === 'other' ? 'busy' : pc.waits ? 'memory' : pc.warm ? 'warm' : null),
  slots: () => Math.max(0, pc.slots - apart),
  /** It was lost to us, but the PC says that it still works on it: then nobody else gets it, and the next one goes first. */
  holds: (run) => run.workerId !== null && run.workerId === pc.workerId && pc.running.includes(run.id),
  /** It has said nothing since this server began: is it off, or does its next word come in a moment? */
  isUnknown: () => !pc.known && Date.now() - begun < CARD.knownMs,
  /** Called once, and again after a minute if nobody came. One at a time: the next one when the PC has fetched it. */
  start(run) {
    // What the PC fetches can be 40 MB, and stays in memory until it has it: never more than two at the same time.
    if (gpu.jobs.filter((job) => job.fetches).length >= 2) return;
    if (gpu.called && Date.now() - gpu.called.at < CALL_MS && (gpu.called.id === run.id || gpu.rows().some((r) => r.id === gpu.called.id && gpu.could(r)))) return;
    gpu.called = { id: run.id, at: Date.now() };
    publishMlJob({ runId: run.id }).catch((err) => logger.warn('Machine learning: no message to the PC, it asks by itself', err.message));
  },
};
addLane(gpu);

const over = () => new MlError(410, 'OVER', 'This run is over, or not for you.');
const text = (v, most) => (typeof v === 'string' ? v.slice(0, most) : null);
const number = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const names = (v) => (Array.isArray(v) ? v.filter((s) => typeof s === 'string').slice(0, 500).map((s) => s.slice(0, 60)) : null);
const who = (v) => { const id = text(v, 80); if (!id) throw new MlError(400, 'VALIDATION', 'workerId is missing'); return id; };

export function beat(body) {
  const workerId = who(body.workerId), before = gpu.work.free(), { slots } = pc, now = Date.now();
  pc.known = true;
  if (body.off === true) { if (pc.workerId === workerId) pc.at = 0; lookSoon(); return { ok: true }; }
  Object.assign(pc, { at: Date.now(), workerId, temperature: number(body.temperature), memoryFree: number(body.memoryFree), memoryTotal: number(body.memoryTotal), busy: ['ml', 'other'].includes(body.busy) ? body.busy : null, waits: body.waits === 'memory' ? 'memory' : null, warm: body.warm === true, models: names(body.models), sets: names(body.sets) ?? [], running: names(body.running) ?? [],
    slots: body.slots === undefined || body.slots === null ? 1 : Math.min(CARD.slots, Math.max(0, Math.floor(number(body.slots) ?? 1))) });
  // A worker that was started anew knows nothing of the runs of before. One it names is alive, however long its step takes.
  const running = names(body.running);
  if (running) for (const job of [...gpu.jobs]) if (job.workerId === workerId) { if (running.includes(job.run.id)) job.heard = Math.max(job.heard, now); else if (now - job.heard > CARD.lostMs) lost(job); }
  const was = apart; countApart();
  if (before !== gpu.work.free() || slots !== pc.slots || was !== apart) lookSoon();
  return { ok: true, knows: ['ROOM'] };
}
/** The PC names a run that isn't at work here any more, and hasn't heard of it. */
function countApart() {
  for (const id of told) if (!pc.running.includes(id)) told.delete(id);
  apart = pc.running.filter((runId) => !told.has(runId) && !gpu.jobOf(runId) && tables().q.runById.get({ id: runId })?.workerId === pc.workerId).length;
}
/** The one whose turn it is, for a PC without the broker. */
export function nextRun() {
  if (!gpu.hasSlot() || gpu.blocked()) return { runId: null };
  gpu.tick();
  return { runId: gpu.called?.id ?? null };
}

// ── The PC takes a run ──────────────────────────────────────────

/**
 * The number of a start, which the PC gets with the run and sends back as `attempt` with each word. No two starts of a run have the same one:
 * the column `attempt` begins anew with every turn. 0: it was begun by a server that didn't count them yet.
 */
const startOfRun = (run) => run.starts || run.attempt;
/** One of the runs this PC works on, or "over". Every word about it is a sign of life. attempt: which start of the run it means, when it says so. */
function mine(id, workerId, attempt = null) {
  const job = gpu.jobOf(id), me = who(workerId);
  if (job?.workerId !== me || (attempt !== null && attempt !== startOfRun(job.run))) throw over();
  job.heard = Date.now();
  job.fetches = false;
  return job;
}
function adopt(job, workerId) {
  Object.assign(job, { workerId, heard: Date.now() });
  const most = 3 * job.left() + 90_000, until = Date.now() + most;
  job.hand = {
    stop() { setTimeout(() => job.stopped(), CARD.stopMs).unref(); },                   // the PC hears it with its next word, which is at most a second away
    pause() { job.backUntil = Date.now() + PIECES.lateMs; },
    beat(now) {
      if (now - job.heard > CARD.silentMs) lost(job);
      else if (job.backUntil && now > job.backUntil) job.letGo();                         // it doesn't give back what it has: then from what was kept last
      else if (now > until) job.failed('TIMEOUT');
    },
  };
  return job;
}
function lost(job) {
  logger.warn('Machine learning: the PC went away in the middle of a run');
  again(job);
  // Perhaps only its network is away. In the table, so that it holds over a restart of this server too.
  tables().q.awaits.run({ id: job.run.id, workerId: job.workerId });
}
/** The PC was closed or went away, and nothing was wrong with this run: it begins again at its old turn. With a file it goes on from what was kept. */
function again(job) {
  if (job.stopping) { job.stopped(); return; }
  // How often it was given back for want of room doesn't count: nothing was wrong then either.
  if (job.run.attempt - (job.file ? rooms.get(job.run.id)?.many ?? 0 : job.run.pauses) < (job.file ? PIECES.attempts : CARD.attempts)) job.letGo('restart'); else job.failed('GPU_LOST');
}

/**
 * The PC needs the memory of the card for something else, and this run has to wait until there is room again: it keeps its turn, and no
 * start is counted. Until the next beat nobody else is sent there. A run that had to go again and again ends, and one with a file rests.
 */
function room(job) {
  if (job.stopping) { job.stopped(); return; }
  Object.assign(pc, { waits: 'memory' });
  const { id, pass, part } = job.run, at = pass * job.run.parts + part;
  if (!job.file) { if (job.run.pauses >= CARD.rooms) job.failed('BUSY'); else job.letGo('room'); return; }
  const before = rooms.get(id), many = before?.at === at ? before.many + 1 : 1;
  rooms.delete(id);
  if (many > CARD.rooms) { job.letGo('card'); return; }
  rooms.set(id, { at, many });
  if (rooms.size > 1000) rooms.delete(rooms.keys().next().value);
  job.letGo('room');
}

export async function takeJob(id, workerId) {
  const me = who(workerId), run = ID.test(id) ? tables().q.runById.get({ id }) : null, before = gpu.jobOf(id);
  if (!run || run.lane !== 'gpu') throw over();
  // The answer to the first time was lost on its way.
  if (before?.workerId === me && !before.stopping) return jobPack(mine(id, me));
  if (before || !gpu.hasSlot() || gpu.closed || !['queued', 'feeding'].includes(run.status) || !gpu.could(run)) { if (gpu.called?.id === id) gpu.called = null; lookSoon(); throw over(); }
  const job = adopt(gpu.begin(run, { workerId: me }), me);
  // Its numbers are made or read now, by a helper that may have to wait. Until they are here the PC has nothing to say.
  Object.assign(job, { heard: Infinity, fetches: true });
  lookSoon();                                                            // perhaps there is a slot for one more
  try { const body = await jobPack(job); if (job.ended) throw over(); job.heard = Date.now(); job.started(); return body; } catch (err) { job.failed(err.code === 'UNFIT' ? 'UNFIT' : err.code === 'TOO_BIG' ? 'MEMORY' : 'FAILED', err.message); throw over(); }
}
/** The order for the PC: a pack, or a function that sends it. */
async function jobPack(job) {
  const { run } = job, { p } = tables(), input = p.input.get({ id: run.id }), model = await modelOf(run.model);
  const head = {
    runId: run.id, attempt: startOfRun(run), model: run.model, way: run.way, params: JSON.parse(run.params), seed: run.seed, look: !!run.look, task: model?.task ?? null,
    n: run.rows, d: run.columns, classes: run.classes || null, columns: null, target: null, budget: { ms: job.left(), memory: CARD.memoryBytes, temperature: CARD.temperature },
  };
  const none = new Float32Array(0), bare = (data, more = {}) => pack({ ...head, ...more, data }, none);
  const make = async (data, shown = { kind: data.kind }) => (await helper({ type: 'make', head: { ...head, data: shown }, data })).body;
  if (run.kind === 'none') return bare({ kind: 'none' });
  if (run.kind === 'file') {
    const { stats, ...rest } = JSON.parse(input.head), keep = p.keep.get({ id: run.id });
    const data = { kind: 'file', rows: run.rows, parts: run.parts, passes: run.passes, stats, resume: null };
    if (!keep) return bare(data, rest);
    // What it has learned can be 24 MB, so it goes straight from its file into its place in the head.
    const [front, back] = JSON.stringify({ ...head, ...rest, type: 'f32', y: false, data: { ...data, resume: { at: [keep.pass, keep.part], keep: PLACE } } }).split(JSON.stringify(PLACE)).map((t) => Buffer.from(t));
    return (res) => send(res, 'keeps', keep.file, { parts: (size) => { const length = front.length + size + back.length; return [startOf(front, { length }), Buffer.concat([back, Buffer.alloc(-length & 7)])]; } });
  }
  if (run.kind === 'set') {
    const set = { id: run.setId, ...JSON.parse(run.options) }, known = await setOf(run.setId);
    if (known?.only === 'gpu' || run.rows * (run.columns + 1) * 4 > CARD.packBytes) return bare({ kind: 'set', set: { ...set, noise: set.noise ?? 0 }, make: true });
    return make({ kind: 'set', set }, { kind: 'set', set });
  }
  if (run.kind === 'own') return make({ kind: 'own', pack: await read('inputs', run.id) });
  const rows = p.rows.get({ id: run.datasetId });
  return make({ kind: 'dataset', pack: await read('rows', run.datasetId), columns: JSON.parse(rows.head), recipe: JSON.parse((input?.head || rows.recipe) ?? 'null') });
}

// ── While it works ──────────────────────────────────────────────

/** The same, and what the PC wrote into the log of this run. */
const heardFrom = (body) => { const job = mine(body.runId, body.workerId, number(body.attempt)); job.log.hear(body.log, body.now); return job; };
/** A piece of a file: { pack }, or { wait: true } when none came in time. */
export async function pieceFor(id, pass, part, workerId) {
  const job = mine(id, workerId);
  if (!job.window || !(pass >= 0 && pass < job.run.passes && part >= 0 && part < job.run.parts)) throw over();
  const body = job.stopping ? null : await job.next(pass, part, CARD.pollMs);
  job.heard = Date.now();
  // No 410 for one that was told to stop: that would mean nobody wants its scores. It hears of the stop with its next /ml-progress.
  if (!body && job.stopping && !job.ended) { await new Promise((r) => { setTimeout(r, 200); }); return { wait: true }; }
  if (body === undefined) return { wait: true };
  if (body) return { pack: body };
  throw job.ended ? over() : new MlError(409, 'GIVE_BACK', 'Somebody else waits. Send what was learned.');
}
/**
 * A run over a table this PC was at work on when it went away for too long. It goes on without us, and its result counts as long as
 * the run is where it was left then: nobody has begun it again, moved, stopped or deleted it. One with a file goes on from what was kept.
 */
function awaited({ runId, workerId, attempt }) {
  const run = !gpu.jobOf(runId) && ID.test(runId) ? tables().q.runById.get({ id: runId }) : null;
  return run?.lane === 'gpu' && run.kind !== 'file' && run.workerId === workerId && startOfRun(run) === attempt && (run.finishedAt ? ['GPU_LOST', 'WAITED'].includes(run.code) : WAITS.has(run.status)) ? run : null;
}
const words = (v) => (typeof v === 'string' ? v.slice(0, 2000) : v && typeof v === 'object' ? plain(v) : undefined);
const object = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
export function progress(body) {
  if (awaited(body)) { told.add(body.runId); countApart(); throw new MlError(410, 'LOST', 'You were away for too long. Train on, its result still counts.'); }
  const job = heardFrom(body), step = number(body.step) ?? 0, of = number(body.of) ?? 0, memory = number(body.memory) ?? 0, temperature = number(body.temperature);
  const { parts, left } = framesIn(job.run.look ? body.frames : null, LIMITS.eventBytes / 2, job.framesLeft);
  job.framesLeft = left;
  const points = Array.isArray(body.points) ? body.points.slice(0, 1000).filter(object).map(plain) : [];
  if (!parts.length) parts.push({ phase: body.phase, step, of, say: body.say, eq: body.eq, put: body.put, ...(job.run.look && object(body.views) && { views: drawn(body.views) }) });
  for (const part of parts) job.progress({ points, ...part, phase: text(part.phase, 40), step: number(part.step) ?? 0, of: number(part.of) ?? 0, memory, temperature, say: words(part.say), eq: words(part.eq), put: words(part.put) });
  return { ok: true, stop: job.stopping || job.ended, giveBack: !!job.leaving };
}
/** What the PC sends as an object becomes packed JSON. Large ones come like that already, so nobody has to read them here (controllers/gpuWorker/ml.js). */
async function packedOf(what, options) {
  if (Buffer.isBuffer(what)) { const size = unpackedSize(what); if (!size) throw new MlError(400, 'VALIDATION', 'The large part has to be one gzip'); return { packed: what, size }; }
  const json = Buffer.from(JSON.stringify(what));
  return { packed: await gzip(json, options), size: json.length };
}
export async function keep(body) {
  const job = heardFrom(body), { at } = body, k = Array.isArray(at) ? job.window?.number(at[0], at[1]) : NaN;
  if (!Number.isInteger(k) || k < 0 || k > job.run.parts * job.run.passes || at[1] >= job.run.parts || !object(body.keep)) throw new MlError(400, 'VALIDATION', 'at and keep are needed');
  const { packed, size } = await packedOf(body.keep, { level: 1 });
  if (size > LIMITS.keepBytes) {
    if (body.release) job.failed('MEMORY');
    return { ok: !body.release, stop: job.stopping || job.ended };
  }
  await job.kept(at, packed);
  // The server may have asked for it in the same moment, for a reason of its own: then that one counts.
  if (body.release && body.why === 'ROOM' && !job.leaving) room(job); else if (body.release) job.letGo();
  return { ok: true, stop: job.stopping || job.ended };
}

// ── How it ends ─────────────────────────────────────────────────

const ended = (body) => { const run = ID.test(body.runId) && tables().q.runById.get({ id: body.runId }); return !!run?.finishedAt; };
/** What came twice is as good as what came once. */
const endOf = (act) => async (body) => { who(body.workerId); if (!gpu.jobOf(body.runId) && ended(body)) return { ok: true }; await act(heardFrom(body), body); return { ok: true }; };
async function finish(job, body, more) {
  if (!object(body.result)) throw new MlError(400, 'VALIDATION', 'result is missing');
  const { packed, size } = object(body.state) ? await packedOf(body.state) : { packed: null, size: 0 }, tooLarge = size > LIMITS.stateBytes;
  if (number(body.memory)) job.memory = Math.max(job.memory ?? 0, body.memory);
  if (number(body.temperature)) job.temperature = Math.max(job.temperature ?? -99, body.temperature);
  await job.done({ result: thin(body.result), state: tooLarge ? null : packed, tooLarge, ...more });
}
const inTime = endOf(finish);
async function late(run, body) {
  const job = new Job(gpu, run, CARD, null, { adopted: true }), ms = Math.min(CARD.runMs, Math.max(0, number(body.ms) ?? run.ms));
  // Its time counts for its owner once: not again when it was counted at the loss.
  if (run.finishedAt) job.before = ms; else Object.assign(job, { before: 0, since: Date.now() - ms });
  await finish(job, body, { isStill: () => { if (!awaited(body)) return false; gpu.forget(run.id); return true; } });
  if (!ended(body)) throw over();
  pc.running = pc.running.filter((id) => id !== run.id); countApart(); lookSoon();
  return { ok: true };
}
export const complete = async (body) => { who(body.workerId); const run = awaited(body); return run ? late(run, body) : inTime(body); };
export const failed = endOf((job, body) => (body.code === 'CLOSED' ? again(job) : body.code === 'ROOM' ? room(job) : job.failed(text(body.code, 20) ?? 'FAILED', text(body.message, 300))));
export const stopped = endOf((job) => job.stopped());

/** After a restart of this server: the PC didn't notice and goes on with its runs. */
export function adoptRunning() {
  for (const run of tables().q.working.all({ lane: 'gpu' })) {
    if (run.why === 'stop') { close(run, { status: 'stopped' }); continue; }
    const window = run.kind === 'file' ? new Window({ parts: run.parts, passes: run.passes, d: run.columns, max: PIECES.windowBytes, at: [run.pass, run.part] }) : null;
    gpu.jobs.push(adopt(new Job(gpu, run, CARD, window, { adopted: true }), run.workerId));
  }
}
export { gpu };
