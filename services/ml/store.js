// Everything that is written to the files of this section, in the right order (see schema.js), and what a
// visitor sees of a line. Nothing in here decides whether somebody may do something: limits.js, runs.js.

import crypto from 'crypto';
import logger from '../../helpers/logger.js';
import { FLOOR, diskLeft } from '../diskRoom.js';
import { emptyLog, overwriting } from '../overwriting.js';
import { DAY, LIMITS } from './config.js';
import { ENDS, MlError, notFound } from './errors.js';
import { wipe, write } from './large.js';
import { TABLES } from './private.js';
import { db, tables } from './schema.js';

const MINUTE = 60_000;
export const newId = () => crypto.randomBytes(16).toString('base64url');
export const kindOf = (owner) => (owner.startsWith('a:') ? 'account' : 'guest');
export const endsAt = (owner, now = Date.now()) => now + LIMITS.keepDays[kindOf(owner)] * DAY;
const DISK = /SQLITE_FULL|ENOSPC/;
const full = () => new MlError(507, 'DISK_FULL', 'The server has no room for anything new right now. Training in the browser works as always.');

/** One step in sid.db. What goes is overwritten there as well. */
export const inOne = (work) => {
  try { return overwriting(() => db.transaction(work).immediate()); } catch (err) { if (DISK.test(err.code)) throw full(); throw err; }
};

// ── Something new ───────────────────────────────────────────────

const never = (id) => { tables().q.addGone.run({ id, due: 0 }); clearSoon(); };
/**
 * Something new gets its id, and its large part is written first, since that takes a moment. Then everything else in one
 * go: then(id) asks again whether it may be there, and makes the line with one of the three below. Until there is a line
 * the id stands in ml_gone.
 */
export async function withLarge(kind, body, then) {
  const id = newId(), { q } = tables();
  q.addGone.run({ id, due: Date.now() + 10 * MINUTE });
  try {
    if (body?.length) await write(kind, id, body);
    const made = then(id);
    if (q.isGone.get({ id })) never(id);
    return made;
  } catch (err) { never(id); if (DISK.test(err.code)) throw full(); throw err; }
}
/** put(p): what private.db gets. line(q): the line that leads to it. */
function make(id, put, line) {
  const { q, p, own } = tables();
  own.transaction(() => put(p)).immediate();
  return inOne(() => { const made = line(q); if (made.changes) q.forgetGone.run({ id }); return made; });
}
export function addDataset(id, owner, { columns, recipe, ...data }, bytes) {
  const at = Date.now(), head = JSON.stringify(columns);
  make(id, (p) => p.addRows.run({ id, head, recipe }), (q) => q.addDataset.run({ id, owner, name: data.name, source: data.source, rows: data.n, columns: data.d, bytes: bytes + head.length + (recipe?.length ?? 0), at, endsAt: endsAt(owner, at) }));
  return tables().q.dataset.get({ id, owner });
}
/** input: { head, bytes } of own numbers or of a file, or null. */
export function addRun(id, run, input) {
  const at = Date.now(), line = { ...run, id, at, endsAt: endsAt(run.owner, at), bytes: input ? input.head.length + input.bytes : 0 };
  make(id, (p) => { if (input) p.addInput.run({ id, ...input }); }, (q) => q.addRun.run(line));
  return tables().q.run.get({ id, owner: run.owner });
}
/** The trained model of a run. Nothing happens when it has one already, or when the run is gone. */
export const addModel = (id, runId, bytes) => make(id, () => {}, (q) => q.addModel.run({ id, runId, bytes, at: Date.now() }));

// ── What is gone ────────────────────────────────────────────────

/** Takes everything out that belongs to ids whose lines are gone. The one place where that happens, besides the sweep. */
async function clearThese(ids) {
  const { q, p, own } = tables();
  await Promise.all(ids.map(async (id) => { const keep = p.keep.get({ id }); for (const [kind, name] of [['rows', id], ['inputs', id], ['states', id], ...(keep ? [['keeps', keep.file]] : [])]) await wipe(kind, name); }));
  for (const id of ids) await dropEvents(id);
  own.transaction(() => { for (const id of ids) for (const table of TABLES) p[`drop_${table}`].run({ id }); }).immediate();
  inOne(() => { for (const id of ids) q.forgetGone.run({ id }); });
}
/** Takes the events of a run out, a few at a time: the 4 MB of one that was watched would hold up everybody for 160 ms. upTo: only what was drawn up to this event. */
export async function dropEvents(id, upTo = null) {
  const { p, log } = tables(), ask = upTo === null ? p.dropSome : p.dropProgress;
  for (let many = 1, all = 0; ;) {
    const t = performance.now(), { changes } = ask.run({ id, many, ...(upTo !== null && { upTo }) }), took = performance.now() - t;
    all += changes;
    if (changes < many) { if (all) log.empty(); return; }
    many = took < 2 ? Math.min(64, many * 2) : took > 5 ? Math.max(1, many >> 1) : many;
    await new Promise(setImmediate);
  }
}
/** What a run was given and what its pause needs, when they have done their work. Should the server end before the files are gone, the sweep finds them. */
export function dropGiven(id) {
  const { p, log } = tables(), keep = p.keep.get({ id }), input = p.input.get({ id });
  if (p.drop_keeps.run({ id }).changes + p.drop_inputs.run({ id }).changes) log.empty();
  wipeSoon([keep && ['keeps', keep.file], input?.bytes && ['inputs', id]]);
}
/** Puts a run into the other line, and takes out what its pause kept: both or neither. line: what q.move wants. */
export function changeLine(id, line) {
  const { q, p, own, log } = tables(), keep = p.keep.get({ id });
  own.transaction(() => { p.drop_keeps.run({ id }); inOne(() => q.move.run({ id, ...line })); }).immediate();
  if (keep) { log.empty(); wipeSoon([['keeps', keep.file]]); }
}
export const wipeSoon = (list) => { Promise.all(list.filter(Boolean).map(([kind, name]) => wipe(kind, name))).catch((err) => logger.warn('Machine learning: a file could not be removed, the next sweep does it', err.code ?? err.message)); };
let clearing = null, again = false;
/** Clears until nothing is due. Others are answered in between. */
export function clear() {
  if (clearing) { again = true; return clearing; }
  clearing = (async () => {
    let n = 0;
    try {
      do {
        again = false;
        for (let list = tables().q.gone.all({ now: Date.now() }); list.length; list = tables().q.gone.all({ now: Date.now() })) {
          await clearThese(list.map((r) => r.id)); n += list.length;
        }
        if (n) { tables().log.empty(); emptyLog(); }  // what was deleted still stands in both logs; nobody waits for them
      } while (again);
    } catch (err) { logger.error('Machine learning: what was deleted could not be cleared, the next sweep does it', err.code ?? err.message); }
    return n;
  })().finally(() => { clearing = null; });                       // not inside: with nothing to clear that would come before `clearing` is set
  return clearing;
}
export const clearSoon = () => { setImmediate(() => clear()); };

// ── Events ──────────────────────────────────────────────────────

const PICTURES = ['frames', 'views', 'say', 'eq', 'put'];
export class Diary {
  constructor(id) { this.id = id; const { seq, bytes } = tables().p.eventsSize.get({ id }); Object.assign(this, { seq, bytes }); }
  /** Writes one event down. Gives the line, or null when it found no place. An event that is too large loses its pictures first. */
  add(type, fields) {
    const at = Date.now(), { p } = tables();
    let body = JSON.stringify(fields);
    if (type === 'run.progress' && (body.length > LIMITS.eventBytes || this.bytes + body.length > LIMITS.eventsBytes)) {
      body = JSON.stringify(Object.fromEntries(Object.entries(fields).filter(([key]) => !PICTURES.includes(key))));
      if (body.length > LIMITS.eventBytes || this.bytes > LIMITS.eventsBytes * 1.25) return null;
    }
    const line = { seq: this.seq + 1, at, type, body };
    try { p.addEvent.run({ id: this.id, ...line }); } catch (err) { logger.warn('Machine learning: an event could not be kept', err.code ?? err.message); return null; }
    this.seq += 1;
    this.bytes += body.length;
    tables().log.wrote(body.length);
    return line;
  }
}
export const eventsAfter = (id, after, limit = 200) => tables().p.events.all({ id, after, limit });
export const sizeOf = (id) => tables().p.size.get({ id }).bytes;

// ── What a visitor sees ─────────────────────────────────────────

const json = (text) => { try { return text ? JSON.parse(text) : null; } catch { return null; } };
export const dataOf = (r) => ({ kind: r.kind, id: r.kind === 'set' ? r.setId : r.datasetId ?? null, rows: r.rows, features: r.columns, classes: r.classes, from: r.fromRows ?? null, ...(r.kind === 'set' && r.options ? { options: json(r.options) } : {}) });
/** now: what only the line knows, see shownOf() in line.js. */
export const showRun = (r, now = {}) => ({
  id: r.id, name: r.name, model: r.model, way: r.way, params: json(r.params) ?? {}, seed: r.seed, where: r.lane, auto: !!r.auto, look: !!r.look, status: r.status,
  position: 0, inLine: 0, estimateMs: null, data: dataOf(r), phase: r.phase, step: r.step, of: r.steps, scores: json(r.scores),
  code: r.code, error: r.code ? ENDS[r.code] ?? ENDS.FAILED : null, modelId: now.modelId ?? null, createdAt: r.createdAt, startedAt: r.startedAt, finishedAt: r.finishedAt,
  ms: r.ms, memory: r.memory, temperature: r.temperature, feed: null, passes: r.kind === 'file' ? r.passes : null, pauses: r.pauses, why: r.why === 'stop' || r.finishedAt ? null : r.why, early: r.status === 'done' ? r.why : null, until: r.until, stopping: r.status === 'running' && r.why === 'stop', ...now,
});
export const showModel = (m) => ({ id: m.id, runId: m.runId, name: m.name, model: m.model, way: m.way, params: json(m.params) ?? {}, data: dataOf(m), scores: json(m.scores), bytes: m.bytes, createdAt: m.createdAt });
export const showDataset = (d) => {
  const { head } = tables().p.rows.get({ id: d.id }) ?? {};
  return { id: d.id, name: d.name, source: d.source, rows: d.rows, columns: json(head) ?? [], bytes: d.bytes, createdAt: d.createdAt, updatedAt: d.updatedAt };
};
export const modelIdOf = (r) => tables().q.modelOfRun.get({ id: r.id, owner: r.owner })?.id ?? null;

// ── The lines of a person, each found with its owner ────────────

const found = (row, what) => { if (!row) throw notFound(what); return row; };
export const runOf = (owner, id) => found(tables().q.run.get({ owner, id }), 'This run');
export const datasetOf = (owner, id) => found(tables().q.dataset.get({ owner, id }), 'This data set');
export const modelRowOf = (owner, id) => found(tables().q.model.get({ owner, id }), 'This model');
export const roomOf = (owner) => tables().q.room.get({ owner }) ?? { owner, bytes: 0, datasets: 0, runs: 0, models: 0 };
// Two rooms for everybody together, and each of them never takes more than a quarter of what is free on the disk above
// its floor: for what people keep, and for the numbers that came with an order and go when their run is over. So a long
// line doesn't take the room of those who want to save something, and what is saved doesn't shorten the line.
const more = () => LIMITS.ofFreeDisk * Math.max(0, diskLeft() - FLOOR);
export const waitingBytes = () => tables().q.waitingBytes.pluck().get();
export const waitingCap = () => Math.min(LIMITS.waitingBytes, waitingBytes() + more());
export const keptBytes = () => Math.max(0, roomOf('').bytes - waitingBytes());
export const totalCap = () => Math.min(LIMITS.totalBytes, keptBytes() + more());
