// The two lines, one for the server and one for the graphics card, each with one slot.
//
// Who is next: first one run of everybody, then the second one of everybody, and so on. Whoever had the slot
// just now stands behind those who wait since before that. After ten minutes nobody is overtaken any more. A run
// with a file is only given the slot when its next piece is here; until then somebody behind it may go first.
//
// What is true stands in the database (queued, feeding, running, paused). In here is only what is lost without harm
// when the server restarts: the pieces, who was served last, and how fast this computer is.

import logger from '../../helpers/logger.js';
import { onWork } from './account.js';
import { AGED_MS, PIECES } from './config.js';
import { Job, close } from './job.js';
import { available, tables } from './schema.js';
import { Diary } from './store.js';
import { hangUp, note, quietFor, say } from './stream.js';
import { Window } from './window.js';

const START_MS = 400;                                   // between two runs
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
const PER_OP = { server: 3e-6, gpu: 2e-7 };             // ms for one step of arithmetic, until the first runs say better

export class Lane {
  /** numbers: SERVER or CARD. work: { free(): null or why nobody can start, start(lane, run, window), called?(): a run that waits to be fetched } */
  constructor(name, numbers) { Object.assign(this, { name, numbers, work: null, working: null, ahead: null, served: new Map(), perOp: PER_OP[name], places: new Map(), blockedSince: null, called: null, resends: false }); }

  rows() { return tables().q.waiting.all({ lane: this.name }); }
  /** The fair order of those who wait. */
  order(rows = this.rows(), now = Date.now()) {
    const many = new Map(this.working ? [[this.working.run.owner, 1]] : []);
    const marked = rows.map((run) => {
      const round = many.get(run.owner) ?? 0;
      many.set(run.owner, round + 1);
      if (now - run.queuedAt > AGED_MS) return { run, round: 0, at: run.queuedAt };
      return { run, round, at: round ? run.queuedAt : Math.max(run.queuedAt, this.served.get(run.owner) ?? 0) };
    });
    return marked.sort((a, b) => a.round - b.round || a.at - b.at || a.run.queuedAt - b.run.queuedAt || (a.run.id < b.run.id ? -1 : 1)).map((m) => m.run);
  }
  ready(run) { return run.kind !== 'file' || (this.ahead?.id === run.id && this.ahead.window.ready()); }
  /** Could somebody else begin right now? Only then does anybody have to give the slot back. */
  othersReady() { return this.rows().some((run) => this.ready(run)); }

  // ── How long it takes ──

  rest(run) {
    const job = this.working?.run.id === run.id ? this.working : null, ms = job ? job.ms() : run.ms, most = (run.kind === 'file' ? this.numbers.streamMs : this.numbers.runMs) - ms;
    const guess = run.ops > 0 ? run.ops * this.perOp : 5000;
    let left = guess - ms;
    if (run.kind === 'file') {
      const all = run.passes * run.parts, done = job?.window ? job.window.next : run.pass * run.parts + run.part;
      if (done / all > 0.02 && ms > 1000) left = (ms * (all - done)) / done;
    }
    return clamp(left, 300, Math.max(300, most));
  }
  turn(run) { return run.kind === 'file' ? Math.min(this.rest(run), this.numbers.sliceMs) : this.rest(run); }
  /** id → ms until it begins. null for all when nobody can say: the card is off or does something else. */
  waits(list = this.order()) {
    if (this.work?.free()) return null;
    const out = new Map();
    let at = this.working ? Math.min(this.rest(this.working.run), this.working.file ? Math.max(0, this.numbers.sliceMs - (Date.now() - this.working.since)) : Infinity) + START_MS : 0;
    for (const run of list) { out.set(run.id, Math.round(at)); at += this.turn(run) + START_MS; }
    return out;
  }
  /** How long somebody would wait who came now. */
  estimateFor(owner) {
    const now = { id: '', owner, queuedAt: Date.now(), kind: 'set', ops: 0, ms: 0 };
    return this.waits(this.order([...this.rows(), now]))?.get('') ?? null;
  }
  /** In how many ms a place in a full line gets free, about. */
  nextFreeMs() { const first = this.waits()?.values().next().value; return first === undefined ? 120_000 : clamp(first, 5000, 600_000); }
  placeOf(id, list = this.order(), waits = this.waits(list)) {
    const at = list.findIndex((run) => run.id === id);
    return at < 0 ? { position: 0, inLine: list.length, estimateMs: null } : { position: at + 1, inLine: list.length, estimateMs: waits?.get(id) ?? null };
  }
  shown(run) {
    if (run.status === 'running' && this.working?.run.id === run.id) return { ms: Math.round(this.working.ms()), step: this.working.step, feed: this.working.shownFeed() };
    if (run.status !== 'queued' && run.status !== 'feeding') return {};
    return { ...this.placeOf(run.id), feed: this.ahead?.id === run.id ? { ...this.ahead.window.shown(), until: null } : null };
  }

  // ── One look at everything ──

  tick() {
    if (!this.work || this.inTick) return;
    this.inTick = true;
    try {
      this.working?.beat();
      const blocked = this.work.free(), now = Date.now();
      this.blockedSince = blocked && blocked !== 'warm' ? this.blockedSince ?? now : null;
      let list = this.order();
      if (this.tooLong(list, now)) list = this.order();
      this.lookAhead(list, now);
      if (!this.working && !blocked) this.fill(list);
      this.tellPlaces();
    } catch (err) { logger.error(`Machine learning: the line of the ${this.name}`, err.code ?? err.message); } finally { this.inTick = false; }
  }
  /** Whoever waited too long for a first start, or for a card that is busy with something else. */
  tooLong(list, now) {
    let ended = 0;
    for (const run of list) {
      const begun = run.startedAt !== null, blocked = this.blockedSince !== null && now - Math.max(this.blockedSince, run.queuedAt) > (this.numbers.busyMs ?? Infinity);
      if (!blocked && (begun || now - run.createdAt < this.numbers.waitMs)) continue;
      if (blocked && run.kind === 'file' && run.pass + run.part > 0) this.pause(run, 'card'); else close(run, { status: 'failed', code: 'WAITED' });
      this.forget(run.id);
      ended += 1;
    }
    return ended;
  }
  /** The first run with a file in the line gets a small window, so that its pieces are here when its turn comes. */
  lookAhead(list, now) {
    const { q } = tables();
    if (this.ahead && !list.some((run) => run.id === this.ahead.id)) this.forget(this.ahead.id);
    const first = list.find((run) => run.kind === 'file');
    if (!first) return;
    if (this.ahead && this.ahead.id !== first.id) this.forget(this.ahead.id);
    if (!this.ahead) this.open(first, new Window({ parts: first.parts, passes: first.passes, d: first.columns, max: PIECES.aheadBytes, at: [first.pass, first.part] }));
    const { window } = this.ahead;
    q.setStatus.run({ id: first.id, from: 'queued', status: 'feeding' });
    if (!window.want().length) return;
    if (now - this.ahead.toldAt > PIECES.feedMs) this.tellFeed();
    if (window.ready()) return;
    if (quietFor(first.id, this.ahead.at) > PIECES.awayMs) { this.forget(first.id); this.pause(first, 'away'); return; }
    // An empty slot waits for the first byte for 5 seconds, and for a slow piece only when nobody stands behind it.
    const empty = !this.working && !this.work.free(), waits = now - Math.max(window.since, this.ahead.at);
    if (waits < (empty && !window.begun ? PIECES.firstMs : PIECES.lateMs)) return;
    if (window.arriving() && !(empty && list.some((run) => run.kind === 'file' && run.id !== first.id))) return;
    // It goes to the end of the line, and the third time it pauses. Whoever never sent anything pauses at once.
    const late = window.begun ? first.late + 1 : PIECES.lates;
    this.forget(first.id);
    if (late >= PIECES.lates) { this.pause(first, 'late'); return; }
    q.again.run({ id: first.id, at: now, late, attempt: first.attempt, pauses: 0 });
    note(new Diary(first.id), 'run.queued', { ...this.placeOf(first.id), where: this.name, why: 'late' });
  }
  open(run, window) {
    this.ahead = { id: run.id, window, at: Date.now(), toldAt: 0 };
    window.changed = () => { clearImmediate(this.soon); this.soon = setImmediate(() => { this.tellFeed(); if (!this.working) this.tick(); }); };
    this.tellFeed();
  }
  /** A run that gave the slot back keeps what was sent ahead, when it is the next one with a file again. */
  hand(id, window) {
    const first = this.order().find((run) => run.kind === 'file');
    if (this.ahead || first?.id !== id) { window.close(); return; }
    this.open(first, window);
  }
  tellFeed() {
    if (!this.ahead) return;
    const shown = this.ahead.window.shown(), wish = JSON.stringify(shown.want);
    if (wish === this.ahead.wish && Date.now() - this.ahead.toldAt < PIECES.feedMs) return;
    Object.assign(this.ahead, { wish, toldAt: Date.now() });
    say(this.ahead.id, 'run.feed', { ...shown, until: null });
  }
  forget(id) { if (this.ahead?.id === id) { this.ahead.window.close(); this.ahead = null; tables().q.setStatus.run({ id, from: 'feeding', status: 'queued' }); } if (this.called?.id === id) this.called = null; }

  fill(list) {
    const next = list.find((run) => this.ready(run));
    if (next) this.work.start(next);
  }
  /** The slot is his. Gives the Job, for the one who does the work. */
  begin(run, { workerId = null } = {}) {
    const { q } = tables();
    q.start.run({ id: run.id, at: Date.now(), workerId });
    const window = this.ahead?.id === run.id ? this.ahead.window : run.kind === 'file' ? new Window({ parts: run.parts, passes: run.passes, d: run.columns, max: PIECES.windowBytes, at: [run.pass, run.part] }) : null;
    if (this.ahead?.id === run.id) this.ahead = null;
    this.called = null;
    this.places.delete(run.id);
    this.working = new Job(this, q.runById.get({ id: run.id }), this.numbers, window);
    return this.working;
  }
  /** From Job: the slot is free. */
  free(job, status = null) {
    if (this.working === job) this.working = null;
    this.served.delete(job.run.owner);
    this.served.set(job.run.owner, Date.now());
    if (this.served.size > 200) this.served.delete(this.served.keys().next().value);
    if (status === 'done' && job.run.ops > 0 && job.before > 200) this.perOp = clamp(0.7 * this.perOp + 0.3 * (job.before / job.run.ops), PER_OP[this.name] / 100, PER_OP[this.name] * 100);
    setImmediate(() => this.tick());
  }
  pause(run, why, diary = new Diary(run.id)) {
    const until = Date.now() + PIECES.pausedMs;
    tables().q.pause.run({ id: run.id, why, until });
    note(diary, 'run.paused', { why, until });
  }
  /** Everybody who listens hears when their place changes. */
  tellPlaces() {
    const list = this.order(), waits = this.waits(list), seen = new Map();
    list.forEach((run, i) => {
      const place = { position: i + 1, inLine: list.length, estimateMs: waits?.get(run.id) ?? null }, short = `${i + 1}/${list.length}/${place.estimateMs === null ? '' : Math.round(place.estimateMs / 5000)}`;
      seen.set(run.id, short);
      if (this.places.get(run.id) !== short) say(run.id, 'run.place', place);
    });
    this.places = seen;
  }
  /** The window in which a piece of this run may have a place, or null. */
  windowOf(id) { return this.working?.run.id === id ? this.working.window : this.ahead?.id === id ? this.ahead.window : null; }
}

export const lanes = {};
let timer = null;
/** `every`: ms between two looks. Nothing of this runs while nobody waits or trains. */
export function addLane(lane) { lanes[lane.name] = lane; }
const busy = () => Object.values(lanes).some((lane) => lane.working || lane.rows().length);
const EVERY = Math.min(1000, PIECES.lateMs / 10, PIECES.awayMs / 5);
export function look() {
  if (!available()) return;
  for (const lane of Object.values(lanes)) lane.tick();
  if (timer || !busy()) return;
  timer = setInterval(() => { for (const lane of Object.values(lanes)) lane.tick(); if (!busy()) { clearInterval(timer); timer = null; } }, EVERY);
  timer.unref();
}
export const lookSoon = () => { setImmediate(look); };
export const jobOf = (id) => Object.values(lanes).map((l) => l.working).find((job) => job?.run.id === id) ?? null;
export const shownOf = (run) => lanes[run.lane]?.shown(run) ?? {};
export function closeLanes() { clearInterval(timer); timer = null; }

// The work of a browser went to an account: its runs go on, and whoever listens asks again with the login.
onWork('moved', (from, to) => {
  for (const lane of Object.values(lanes)) {
    if (lane.working?.run.owner === from) { lane.working.run.owner = to; hangUp(lane.working.run.id); }
    if (lane.served.has(from)) { lane.served.set(to, Math.max(lane.served.get(from), lane.served.get(to) ?? 0)); lane.served.delete(from); }
    for (const run of lane.rows()) if (run.owner === to) hangUp(run.id);
  }
});
/** Lines are gone from the tables: whatever was at work on them ends, and nothing of it is written down. */
export function letGoOfDeleted() {
  if (!available()) return;
  const { q } = tables();
  for (const lane of Object.values(lanes)) {
    const { working } = lane;
    if (working && !q.runById.get({ id: working.run.id })) { hangUp(working.run.id); working.gone(); }
    for (const one of [lane.ahead, lane.called]) if (one && !q.runById.get({ id: one.id })) { hangUp(one.id); lane.forget(one.id); }
  }
  lookSoon();
}
onWork('gone', letGoOfDeleted);
