// The two lines, one for the server and one for the graphics card. Each place has a slot or two, for as many runs at the
// same time (slots.js, and for the card what the PC says). There is one line for all slots of a place.
//
// Who is next: first one run of everybody, then the second one of everybody, and so on. Whoever had the slot
// just now stands behind those who wait since before that. After ten minutes nobody is overtaken any more. A run
// with a file is only given the slot when its next piece is here; until then somebody behind it may go first.
// A new key costs nothing, so the 21st run from one address counts as a second one, whoever it belongs to: a school
// with a hundred people keeps its own order, and somebody from elsewhere doesn't stand behind all of them.
//
// What is true stands in the database (queued, feeding, running, paused). In here is only what is lost without harm
// when the server restarts: the pieces, who was served last, and how fast this computer is.
//
// A line can have 150 people in it, and all of them want to know where they stand. So the order and the waits are worked
// out once for everybody (look()), and again only when something was written or a moment has passed.

import logger from '../../helpers/logger.js';
import { onWork } from './account.js';
import { AGED_MS, LIMITS, PIECES } from './config.js';
import { logLine } from './facts.js';
import { Job, close } from './job.js';
import { Arrivals, paces } from './pace.js';
import { available, db, tables } from './schema.js';
import { Diary } from './store.js';
import { hangUp, note, quietFor, say } from './stream.js';
import { Window } from './window.js';

const GAP_MS = 50;                                      // between two runs
const LOG = { ms: 20_000, atOnce: 25 };                 // so often a place in the line stands in the log of a run, and for so many runs in one step
const FRESH_MS = 250;                                   // so long a look at the line is good when nothing was written
const written = db.prepare('SELECT total_changes()').pluck();
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
const arrivals = new Arrivals();                        // the same lines lead to both lanes
/** The numbers in one piece, about. */
const inPiece = (run) => (run.rows * (run.columns + 1)) / run.parts;
/** Who goes first: an earlier round, then who came first. */
const before = (a, b) => a.round - b.round || a.at - b.at || a.run.queuedAt - b.run.queuedAt || (a.run.id < b.run.id ? -1 : 1);
/** A wait as it is told: nobody reads a second more or less of an hour. */
const roughly = (ms) => { if (ms === null) return ''; const unit = Math.max(5000, 2 ** Math.floor(Math.log2(Math.max(1, ms / 20)))); return Math.round(ms / unit) * unit; };
/** A run with a file that has no window wants nothing, and says with which piece it goes on. */
const wantsNothing = ({ pass, passes, part, parts }) => ({ want: [], pass, passes, part, parts, window: { bytes: 0, max: 0 }, until: null });

export class Lane {
  /**
   * numbers: SERVER or CARD. work: { free(): null or why nobody can start, slots(): how many may be at work right now, start(run) }.
   * jobs: who is at work. closed: { why, at } when the owner of the site switched the place off: nobody new begins, and nobody is ended for it.
   */
  constructor(name, numbers) { Object.assign(this, { name, numbers, work: null, jobs: [], ahead: null, served: new Map(), pace: paces[name], places: new Map(), logged: new Map(), blockedSince: null, called: null, resends: false, closed: null, seen: null }); }

  slots() { return this.work?.slots?.() ?? 1; }
  hasSlot() { return this.jobs.length < this.slots(); }
  jobOf(id) { return this.jobs.find((job) => job.run.id === id) ?? null; }
  /** null, or why nobody can begin: 'closed', 'off', 'busy', 'warm'. */
  blocked() { return this.closed ? 'closed' : this.work?.free() ?? null; }

  // ── Who stands there ──

  /** Where a run stands when its owner has `many` of them before it and its address `near`: after ten minutes before everybody who came later. */
  mark(run, many, near, now) {
    const share = Math.floor(near / LIMITS.ip.inFront), round = Math.max(many, share);
    if (now - run.queuedAt > AGED_MS * (share ? 6 : 1)) return { run, round: 0, at: run.queuedAt };
    return { run, round, at: round ? run.queuedAt : Math.max(run.queuedAt, this.served.get(run.owner) ?? 0) };
  }
  marked(rows, now) {
    const many = new Map(), up = (name) => { const n = many.get(name) ?? 0; many.set(name, n + 1); return n; }, both = ({ owner, ipHash }) => [up(owner), ipHash ? up(`ip:${ipHash}`) : 0];
    for (const { run } of this.jobs) both(run);
    const marks = rows.map((run) => this.mark(run, ...both(run), now));
    return { marks: marks.sort(before), many };
  }
  /** The fair order of those who wait. */
  order(rows = this.rows(), now = Date.now()) { return this.marked(rows, now).marks.map((m) => m.run); }
  /**
   * The line of this moment: { rows, list: in the fair order, marks, many: how many everybody has, and every address, at: id → its place, from 0,
   * waits: [ms] or null, last: how long somebody waits who stands behind all }. Every write to the database makes it old.
   */
  look() {
    const mark = written.get(), now = Date.now();
    if (this.seen?.mark === mark && now >= this.seen.now && now - this.seen.now < FRESH_MS) return this.seen;
    const rows = tables().q.waiting.all({ lane: this.name }), { marks, many } = this.marked(rows, now), list = marks.map((m) => m.run);
    return (this.seen = { mark, now, rows, marks, many, list, at: new Map(list.map((run, i) => [run.id, i])), ...this.waits(list) });
  }
  rows() { return this.look().rows; }
  ready(run) { return run.kind !== 'file' || (this.ahead?.id === run.id && this.ahead.window.ready()); }
  /** Could somebody else begin if a slot were given back? Only then does anybody have to. */
  othersReady() { return !this.hasSlot() && this.rows().some((run) => this.ready(run)); }

  // ── How long it takes ──

  /** How long a run still has to work, in ms. */
  rest(run) {
    const job = this.jobOf(run.id);
    if (job?.stopping) return Math.max(0, job.stopBy - Date.now());
    const ms = job ? job.ms() : run.ms, most = (run.kind === 'file' ? this.numbers.streamMs : this.numbers.runMs) - ms;
    const guess = run.ops > 0 ? this.pace.guess(run.model, run.ops) : 5000;
    let left = guess - ms;
    if (run.kind === 'file') {
      const all = run.passes * run.parts, done = job?.window ? job.window.next : run.pass * run.parts + run.part;
      if (done / all > 0.02 && ms > 1000) left = (ms * (all - done)) / done;
      else left = Math.max(left, arrivals.guess(inPiece(run) * (all - done)));
    }
    return clamp(left, 300, Math.max(300, most));
  }
  /** Has a run with a file to give its slot back after `since` ms? Not when it would be done within another turn: then whoever waits has it sooner too, and nobody comes back for a rest. */
  sliceIsOver(run, since) { const { sliceMs } = this.numbers; return since > sliceMs && (since > 3 * sliceMs || this.rest(run) > sliceMs); }
  /** How long it keeps the slot from now on. */
  turn(run, since = 0) { const rest = this.rest(run), slice = Math.max(0, this.numbers.sliceMs - since); return run.kind !== 'file' || rest <= slice + this.numbers.sliceMs ? rest : slice; }
  /** { waits: how long each of the list waits, in ms, last: and somebody behind all of them }. Both null when nobody can say. */
  waits(list) {
    if (this.blocked()) return { waits: null, last: null };
    const now = Date.now(), slots = Math.max(1, this.slots()), ends = this.jobs.map((job) => this.turn(job.run, now - job.since) + GAP_MS).sort((a, b) => a - b);
    // More at work than there may be right now: the first of them to end leave their slots to nobody.
    const free = ends.length > slots ? ends.slice(ends.length - slots) : [...Array(slots - ends.length).fill(0), ...ends], next = () => free.indexOf(Math.min(...free));
    const waits = list.map((run) => { const one = next(), at = free[one]; free[one] = at + this.turn(run) + GAP_MS; return Math.round(at); });
    return { waits, last: Math.round(free[next()]) };
  }
  /** How long a run would wait that stood here with this turn. It is in no line, or in the other one. */
  waitAs(run) {
    const { marks, many, waits, last } = this.look();
    if (!waits) return null;
    const mine = this.mark(run, many.get(run.owner) ?? 0, many.get(`ip:${run.ipHash}`) ?? 0, Date.now()), at = marks.findIndex((m) => before(mine, m) < 0);
    return at < 0 ? last : waits[at];
  }
  /** How long somebody would wait who came now. */
  estimateFor(owner, ipHash = null) { return this.waitAs({ id: '~', owner, ipHash, queuedAt: Date.now() }); }
  /** In how many ms a place in a full line gets free, about. */
  nextFreeMs() { const first = this.look().waits?.[0] ?? null; return first === null ? 120_000 : clamp(first, 5000, 600_000); }
  placeOf(id) {
    const { at, list, waits } = this.look(), i = at.get(id);
    return i === undefined ? { position: 0, inLine: list.length, estimateMs: null } : { position: i + 1, inLine: list.length, estimateMs: waits?.[i] ?? null };
  }
  shown(run) {
    const job = this.jobOf(run.id);
    if (run.status === 'running' && job) return { ms: Math.round(job.ms()), step: job.step, feed: job.shownFeed() };
    const feed = run.kind !== 'file' ? null : this.ahead?.id === run.id ? { ...this.ahead.window.shown(), until: null } : wantsNothing(run);
    if (run.status === 'queued' || run.status === 'feeding') return { ...this.placeOf(run.id), feed };
    return run.finishedAt ? {} : { feed };
  }

  // ── One look at everything ──

  tick() {
    if (!this.work || this.inTick) return;
    this.inTick = true;
    try {
      for (const job of [...this.jobs]) job.beat();
      const blocked = this.blocked(), now = Date.now();
      this.blockedSince = blocked === 'off' || blocked === 'busy' ? this.blockedSince ?? now : null;
      if (this.closed) { if (this.ahead) this.forget(this.ahead.id); this.called = null; } else { this.tooLong(this.look().list, now); this.lookAhead(this.look().list, now); }
      if (!blocked) this.fill();
      this.tellPlaces();
    } catch (err) { logger.error(`Machine learning: the line of the ${this.name}`, err.code ?? err.message); } finally { this.inTick = false; }
  }
  /** Whoever waited too long for a first start, or for a card that is busy with something else. */
  tooLong(list, now) {
    for (const run of list) {
      const begun = run.startedAt !== null, blocked = this.blockedSince !== null && now - Math.max(this.blockedSince, run.queuedAt) > (this.numbers.busyMs ?? Infinity);
      if (!blocked && (begun || now - run.createdAt < this.numbers.waitMs)) continue;
      if (blocked && run.kind === 'file' && run.pass + run.part > 0) this.pause(run, 'card'); else close(run, { status: 'failed', code: 'WAITED' });
      this.forget(run.id);
    }
  }
  /** The first run with a file in the line gets a small window, so that its pieces are here when its turn comes. */
  lookAhead(list, now) {
    const { q } = tables();
    if (this.ahead && !list.some((run) => run.id === this.ahead.id)) this.forget(this.ahead.id);
    const files = list.filter((run) => run.kind === 'file');
    // Whoever hasn't been there for a minute isn't asked for pieces first: the next one begins without waiting for that.
    while (files.length && this.ahead?.id !== files[0].id && quietFor(files[0].id, files[0].queuedAt) > 6 * PIECES.awayMs) this.pause(files.shift(), 'away');
    const [first] = files;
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
    const empty = this.hasSlot() && !this.work.free(), waits = now - Math.max(window.since, this.ahead.at);
    if (waits < (empty && !window.begun ? PIECES.firstMs : PIECES.lateMs)) return;
    if (window.arriving() && !(empty && files.length > 1)) return;
    // It goes to the end of the line, and the third time it pauses. Whoever never sent anything pauses at once.
    const late = window.begun ? first.late + 1 : PIECES.lates;
    this.forget(first.id);
    if (late >= PIECES.lates) { this.pause(first, 'late'); return; }
    q.again.run({ id: first.id, at: now, late, attempt: first.attempt, pauses: 0 });
    note(new Diary(first.id), 'run.queued', { ...this.placeOf(first.id), where: this.name, why: 'late' });
  }
  open(run, window) {
    this.ahead = { id: run.id, window, at: Date.now(), toldAt: 0 };
    window.changed = () => { clearImmediate(this.soon); this.soon = setImmediate(() => { this.tellFeed(); if (this.hasSlot()) this.tick(); }); };
    this.tellFeed();
  }
  /** Its window is gone: whoever sends stops at once, and hears when something is wanted again. */
  close(id, window) { window.close(); const run = tables().q.runById.get({ id }); if (run && !run.finishedAt) say(id, 'run.feed', wantsNothing(run)); }
  /** A run that gave the slot back keeps what was sent ahead, when it is the next one with a file again. */
  hand(id, window) {
    const first = this.look().list.find((run) => run.kind === 'file');
    if (this.ahead || this.closed || first?.id !== id) { this.close(id, window); return; }
    this.open(first, window);
  }
  tellFeed() {
    if (!this.ahead) return;
    const shown = this.ahead.window.shown(), wish = JSON.stringify(shown.want);
    if (wish === this.ahead.wish && Date.now() - this.ahead.toldAt < PIECES.feedMs) return;
    Object.assign(this.ahead, { wish, toldAt: Date.now() });
    say(this.ahead.id, 'run.feed', { ...shown, until: null });
  }
  forget(id) { if (this.ahead?.id === id) { const { window } = this.ahead; this.ahead = null; tables().q.setStatus.run({ id, from: 'feeding', status: 'queued' }); this.close(id, window); } if (this.called?.id === id) this.called = null; }

  /** Whoever's turn it is begins, as long as there is a slot. The PC fetches its run later: then one is called at a time. */
  fill() {
    while (this.hasSlot()) {
      const next = this.look().list.find((run) => this.ready(run)), many = this.jobs.length;
      if (next) this.work.start(next);
      if (this.jobs.length === many) return;
    }
  }
  /** The slot is his. Gives the Job, for the one who does the work. */
  begin(run, { workerId = null } = {}) {
    const { q } = tables();
    q.start.run({ id: run.id, at: Date.now(), workerId });
    const window = this.ahead?.id === run.id ? this.ahead.window : run.kind === 'file' ? new Window({ parts: run.parts, passes: run.passes, d: run.columns, max: PIECES.windowBytes, at: [run.pass, run.part] }) : null;
    if (this.ahead?.id === run.id) this.ahead = null;
    this.called = null;
    this.places.delete(run.id);
    const job = new Job(this, q.runById.get({ id: run.id }), this.numbers, window), { pauses, attempt } = job.run;
    job.log.add('slot', { attempt: run.startedAt === null ? 1 : Math.max(2, pauses + attempt) });
    this.jobs.push(job);
    this.seen = null;
    return job;
  }
  /** From Job: the slot is free. */
  free(job, status = null) {
    this.jobs = this.jobs.filter((one) => one !== job);
    this.seen = null;
    this.served.delete(job.run.owner);
    this.served.set(job.run.owner, Date.now());
    if (this.served.size > 1000) this.served.delete(this.served.keys().next().value);
    if (status === 'done' && !job.file) this.pace.learn(job.run.model, job.run.ops, job.before);
    // Not from one whose visitor was away or too late: that says nothing about the next one.
    if (job.file && (status === 'done' || job.leaving === 'slice')) arrivals.learn(job.took * inPiece(job.run), Date.now() - job.since);
    setImmediate(() => this.tick());
  }
  pause(run, why, diary = new Diary(run.id)) {
    // Nobody loses a wait of hours because their computer fell asleep or the card was off: back in the line they stand where they were.
    const until = Date.now() + PIECES.pausedMs, keeps = (why === 'away' || why === 'card') && !this.jobOf(run.id);
    tables().q.pause.run({ id: run.id, why, until, at: keeps ? run.queuedAt : until });
    note(diary, 'run.paused', { why, until });
  }
  /** Everybody who listens hears when their place changes. */
  tellPlaces() {
    const { list, waits } = this.look(), seen = new Map();
    list.forEach((run, i) => {
      const place = { position: i + 1, inLine: list.length, estimateMs: waits?.[i] ?? null }, short = `${i + 1}/${list.length}/${roughly(place.estimateMs)}`;
      seen.set(run.id, short);
      if (this.places.get(run.id) !== short) say(run.id, 'run.place', place);
    });
    this.places = seen;
    this.logPlaces(list, Date.now());
  }
  /** And it goes into the log of each run, now and then: a hundred people who all move up by one are a few hundred words. */
  logPlaces(list, now) {
    const due = [];
    for (let i = 0; i < list.length && due.length < LOG.atOnce; i++) { const was = this.logged.get(list[i].id); if (!was || (was.position !== i + 1 && now - was.at >= LOG.ms)) due.push([list[i].id, i + 1]); }
    if (this.logged.size > list.length) { const { at } = this.look(); for (const id of this.logged.keys()) if (!at.has(id)) this.logged.delete(id); }
    if (due.length) tables().own.transaction(() => { for (const [id, position] of due) { this.logged.set(id, { position, at: now }); logLine(new Diary(id), 'line', { position, inLine: list.length }); } })();
  }
  /** The window in which a piece of this run may have a place, or null. */
  windowOf(id) { return this.jobOf(id)?.window ?? (this.ahead?.id === id ? this.ahead.window : null); }
}

export const lanes = {};
let timer = null;
/** `every`: ms between two looks. Nothing of this runs while nobody waits or trains. */
export function addLane(lane) { lanes[lane.name] = lane; }
const busy = () => Object.values(lanes).some((lane) => lane.jobs.length || lane.rows().length);
const EVERY = Math.min(1000, PIECES.lateMs / 10, PIECES.awayMs / 5);
export function look() {
  if (!available()) return;
  for (const lane of Object.values(lanes)) lane.tick();
  if (timer || !busy()) return;
  timer = setInterval(() => { for (const lane of Object.values(lanes)) lane.tick(); if (!busy()) { clearInterval(timer); timer = null; } }, EVERY);
  timer.unref();
}
export const lookSoon = () => { setImmediate(look); };
export const jobOf = (id) => { for (const lane of Object.values(lanes)) { const job = lane.jobOf(id); if (job) return job; } return null; };
export const shownOf = (run) => lanes[run.lane]?.shown(run) ?? {};
export function closeLanes() { clearInterval(timer); timer = null; }

// The work of a browser went to an account: its runs go on, and whoever listens asks again with the login.
onWork('moved', (from, to) => {
  for (const lane of Object.values(lanes)) {
    for (const { run } of lane.jobs) if (run.owner === from) run.owner = to;
    if (lane.served.has(from)) { lane.served.set(to, Math.max(lane.served.get(from), lane.served.get(to) ?? 0)); lane.served.delete(from); }
  }
  hangUp((id) => tables().q.runById.get({ id })?.owner === to);          // the old events of a finished one too
});
/** Lines are gone from the tables: whatever was at work on them ends, and nothing of it is written down. */
export function letGoOfDeleted() {
  if (!available()) return;
  const { q } = tables();
  hangUp((id) => !q.runById.get({ id }));
  for (const lane of Object.values(lanes)) {
    for (const job of [...lane.jobs]) if (!q.runById.get({ id: job.run.id })) job.gone();
    for (const one of [lane.ahead, lane.called]) if (one && !q.runById.get({ id: one.id })) lane.forget(one.id);
  }
  lookSoon();
}
onWork('gone', letGoOfDeleted);
