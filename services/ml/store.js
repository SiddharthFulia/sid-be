// Everything that is written to both files of this section, in the right order (see schema.js), and what a
// visitor sees of a line. Nothing in here decides whether somebody may do something: limits.js, runs.js.

import crypto from 'crypto';
import logger from '../../helpers/logger.js';
import { FLOOR, diskLeft } from '../diskRoom.js';
import { overwriting } from '../overwriting.js';
import { DAY, LIMITS } from './config.js';
import { ENDS, MlError, notFound } from './errors.js';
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

// ── Something new, in both files ────────────────────────────────

/** put(p): the numbers. line(q): the line that leads to them. Between the two the id stands in ml_gone. */
function make(id, put, line) {
  const { q, p, own } = tables();
  q.addGone.run({ id, due: Date.now() + 10 * MINUTE });
  try {
    own.transaction(() => put(p)).immediate();
    return inOne(() => { const made = line(q); q.forgetGone.run({ id }); return made; });
  } catch (err) {
    q.addGone.run({ id, due: 0 });
    clearSoon();
    if (DISK.test(err.code)) throw full();
    throw err;
  }
}
export function addDataset(owner, { columns, recipe, ...data }, body) {
  const id = newId(), at = Date.now(), head = JSON.stringify(columns);
  make(id, (p) => p.addRows.run({ id, head, recipe, body }), (q) => q.addDataset.run({ id, owner, name: data.name, source: data.source, rows: data.n, columns: data.d, bytes: body.length + head.length + (recipe?.length ?? 0), at, endsAt: endsAt(owner, at) }));
  return tables().q.dataset.get({ id, owner });
}
/** input: { head, body } of own numbers or of a file, or null. */
export function addRun(run, input) {
  const id = newId(), at = Date.now(), line = { ...run, id, at, endsAt: endsAt(run.owner, at), bytes: input ? input.head.length + input.body.length : 0 };
  make(id, (p) => { if (input) p.addInput.run({ id, ...input }); }, (q) => q.addRun.run(line));
  return tables().q.run.get({ id, owner: run.owner });
}
/** The trained model of a run, packed. null when it has one already. */
export function addModel(runId, body) {
  const { q } = tables(), id = newId();
  const { changes } = make(id, (p) => p.addState.run({ id, body }), (sql) => sql.addModel.run({ id, runId, bytes: body.length, at: Date.now() }));
  if (!changes) { q.addGone.run({ id, due: 0 }); clearSoon(); return null; }
  return id;
}

// ── What is gone ────────────────────────────────────────────────

/** Takes the numbers of everything out whose line is gone. The one place where they are deleted. */
function clearOne(id) {
  const { q, p, own } = tables();
  own.transaction(() => { for (const table of TABLES) p[`drop_${table}`].run({ id }); }).immediate();
  q.forgetGone.run({ id });
}
const STEP = 2048;                                              // pages of 8 KB given back to the disk in one go
/** The log of the file still holds what was deleted until it is written into the file and cut off. Then the empty pages go back to the disk, a few at a time. */
async function emptyFile() {
  const { own } = tables();
  own.pragma('wal_checkpoint(TRUNCATE)');
  for (let left = own.pragma('freelist_count', { simple: true }), n = 0; left > 0 && n < 64; n++) {
    own.pragma(`incremental_vacuum(${STEP})`);
    await new Promise(setImmediate);
    const now = own.pragma('freelist_count', { simple: true });
    if (now >= left) break;
    left = now;
  }
  own.pragma('wal_checkpoint(TRUNCATE)');
}
let clearing = null, again = false;
/** Clears until nothing is due. Others are answered in between, since one trained model alone can have 8 MB. */
export function clear() {
  if (clearing) { again = true; return clearing; }
  clearing = (async () => {
    let n = 0;
    try {
      do {
        again = false;
        for (let list = tables().q.gone.all({ now: Date.now() }); list.length; list = tables().q.gone.all({ now: Date.now() })) {
          for (const { id } of list) { clearOne(id); n += 1; await new Promise(setImmediate); }
        }
        if (n) await emptyFile();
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
  id: r.id, name: r.name, model: r.model, way: r.way, params: json(r.params) ?? {}, seed: r.seed, where: r.lane, look: !!r.look, status: r.status,
  position: 0, inLine: 0, estimateMs: null, data: dataOf(r), phase: r.phase, step: r.step, of: r.steps, scores: json(r.scores),
  code: r.code, error: r.code ? ENDS[r.code] ?? ENDS.FAILED : null, modelId: now.modelId ?? null, createdAt: r.createdAt, startedAt: r.startedAt, finishedAt: r.finishedAt,
  ms: r.ms, memory: r.memory, temperature: r.temperature, feed: null, passes: r.kind === 'file' ? r.passes : null, pauses: r.pauses, why: r.why, until: r.until, ...now,
});
export const showModel = (m) => ({ id: m.id, runId: m.runId, name: m.name, model: m.model, way: m.way, params: json(m.params) ?? {}, data: dataOf(m), scores: json(m.scores), bytes: m.bytes, createdAt: m.createdAt });
export const showDataset = (d) => {
  const { head } = tables().p.rowsHead.get({ id: d.id }) ?? {};
  return { id: d.id, name: d.name, source: d.source, rows: d.rows, columns: json(head) ?? [], bytes: d.bytes, createdAt: d.createdAt, updatedAt: d.updatedAt };
};
export const modelIdOf = (r) => tables().q.modelOfRun.get({ id: r.id, owner: r.owner })?.id ?? null;

// ── The lines of a person, each found with its owner ────────────

const found = (row, what) => { if (!row) throw notFound(what); return row; };
export const runOf = (owner, id) => found(tables().q.run.get({ owner, id }), 'This run');
export const datasetOf = (owner, id) => found(tables().q.dataset.get({ owner, id }), 'This data set');
export const modelRowOf = (owner, id) => found(tables().q.model.get({ owner, id }), 'This model');
export const roomOf = (owner) => tables().q.room.get({ owner }) ?? { owner, bytes: 0, datasets: 0, runs: 0, models: 0 };
/** What everybody together may have: 768 MB, and never more than a quarter of what is free on the disk above its floor. */
export const totalCap = () => Math.min(LIMITS.totalBytes, roomOf('').bytes + LIMITS.ofFreeDisk * Math.max(0, diskLeft() - FLOOR));
