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
// when the server restarts: the pieces. Who was served last and how fast it goes here are found in the tables again
// (takeUp in index.js), so that everybody stands where they stood and hears the same wait.
//
// A line can have 150 people in it, and all of them want to know where they stand. So the order and the waits are worked
// out once for everybody (look()), and again only when something was written or a moment has passed.

import logger from '../../helpers/logger.js';
import { onWork } from './account.js';
import { AGED_MS, LIMITS, PIECES } from './config.js';
import { logLine } from './facts.js';
import { Job, close } from './job.js';
import { Arrivals, Firsts, paces } from './pace.js';
import { available, runsChanged, tables } from './schema.js';
import { Diary } from './store.js';
import { hangUp, isFromBefore, isSentAway, note, quietFor, say } from './stream.js';
import { Window } from './window.js';

const GAP_MS = 50;                                      // between two runs
const LOG = { ms: 20_000, atOnce: 25 };                 // so often a place in the line stands in the log of a run, and for so many runs in one step
const FRESH_MS = 250;                                   // so long a look at the line is good when no run was changed: the waits get shorter by themselves
const ROWS_MS = 2000;                                   // and so long who stands in it. Nothing but this section writes there (queries.js)
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
const arrivals = new Arrivals(), firsts = new Firsts(); // the same lines lead to both lanes
/** How long the first piece of this run will need. Until somebody sent one since the start, the files of before say it. null: there were none. */
const firstMs = (run) => firsts.guess(inPiece(run)) ?? (arrivals.known ? arrivals.guess(inPiece(run)) : null);
let learning = false;                                   // see setLearning()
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
   * jobs: who is at work. ahead: [{ id, window, … }] who sends pieces while they wait. slow: run → since when it makes room for others while its pieces come.
   * closed: { why, at } when the owner of the site switched the place off: nobody new begins, and nobody is ended for it.
   */
  constructor(name, numbers) { Object.assign(this, { name, numbers, work: null, jobs: [], ahead: [], slow: new Map(), served: new Map(), aside: new Map(), pace: paces[name], places: new Map(), logged: new Map(), blockedSince: null, shutSince: null, called: null, resends: false, closed: null, seen: null }); }

  slots() { return this.work?.slots?.() ?? 1; }
  hasSlot() { return this.jobs.length < this.slots(); }
  /** Of each run with a file at work. With more than two places they share what two would have: that is all in the memory of this server. */
  windowBytes() { return Math.floor(PIECES.windowBytes * Math.min(1, 2 / Math.max(1, this.slots()))); }
  jobOf(id) { return this.jobs.find((job) => job.run.id === id) ?? null; }
  aheadOf(id) { return this.ahead.find((one) => one.id === id) ?? null; }
  /** null, or why nobody can begin: 'closed', 'off', 'busy', 'memory', 'warm'. */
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
   * waits: [ms] or null, free, opens and last: see waits(), also while nobody can begin }. Every change of a run makes it old.
   */
  look() {
    const mark = runsChanged(), now = Date.now(), before = this.seen?.mark === mark && now >= this.seen.now ? this.seen : null;
    if (before && now - before.now < FRESH_MS) return before;
    const kept = before && now - before.readAt < ROWS_MS, rows = kept ? before.rows : tables().q.waiting.all({ lane: this.name }), { marks, many } = this.marked(rows, now), list = marks.map((m) => m.run);
    return (this.seen = { mark, now, readAt: kept ? before.readAt : now, rows, marks, many, list, at: new Map(list.map((run, i) => [run.id, i])), ...this.waits(list) });
  }
  rows() { return this.look().rows; }
  /** Could it begin? With a file its next piece is here, and for one with a slow line all that has room: or it would only sit in the slot again. */
  ready(run) { if (this.work?.holds?.(run)) return false; const window = run.kind === 'file' && this.aheadOf(run.id)?.window; return window === false || (!!window && window.ready() && (!this.slow.has(run.id) || window.full())); }
  /** When nobody is ready, the slot is better used by one with a slow line than by nobody. */
  could(run) { return this.ready(run) || (this.slow.has(run.id) && !!this.aheadOf(run.id)?.window.ready()); }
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
      const { all, done } = this.learnedOf(run);
      if (this.showsPace(run)) left = (ms * (all - done)) / done;
      else left = Math.max(left, arrivals.guess(inPiece(run) * (all - done)));
    }
    return clamp(left, 300, Math.max(300, most));
  }
  /** The pieces of a file: all of them, and those it has learned. */
  learnedOf(run) { const window = this.jobOf(run.id)?.window; return { all: run.passes * run.parts, done: window ? window.next : run.pass * run.parts + run.part }; }
  /** Has this file learned enough to say how long the rest takes? */
  showsPace(run) { const { all, done } = this.learnedOf(run); return done / all > 0.02 && (this.jobOf(run.id)?.ms() ?? run.ms) > 1000; }
  /** Or can it be told from the files of before? If not, nobody behind it can be told a wait. */
  isSure(run) { return run.kind !== 'file' || arrivals.known || this.showsPace(run); }
  /** Has a run with a file to give its slot back after `since` ms? Not when it would be done within another turn: then whoever waits has it sooner too, and nobody comes back for a rest. */
  sliceIsOver(run, since) { const { sliceMs } = this.numbers; return since > sliceMs && (since > 3 * sliceMs || this.rest(run) > sliceMs); }
  /** How long it keeps the slot from now on. */
  turn(run, since = 0) { const rest = this.rest(run), slice = Math.max(0, this.numbers.sliceMs - since); return run.kind !== 'file' || rest <= slice + this.numbers.sliceMs ? rest : slice; }
  /** In how many ms a run with a file has its next piece here, when it is asked for it now or was already. null: nobody can say. */
  readyIn(run, now) {
    const ahead = this.aheadOf(run.id), comes = ahead?.window.lacks() ?? null, guess = firstMs(run), since = ahead ? now - ahead.at : 0;
    return comes ?? (guess !== null && guess > since ? guess - since : null);
  }
  /**
   * As if everything went on from now: { free: how long each of the list waits, in ms, opens: how long somebody would who stood there and could
   * begin at once, last: and behind all of them }. A file begins when its next piece is here, and until then whoever is ready goes first (fill()).
   * waits, wait: the same as it is told. null when nobody can begin, for those behind a file of which nobody can say how long it takes, and for
   * one of which nobody knows yet how fast its pieces come, unless it waits so long for the slot that the first one is here by then.
   */
  waits(list) {
    const now = Date.now(), slots = Math.max(1, this.slots()), ends = this.jobs.map((job) => this.turn(job.run, now - job.since) + GAP_MS).sort((a, b) => a - b);
    // More at work than there may be right now: the first of them to end leave their slots to nobody.
    const at = ends.length > slots ? ends.slice(ends.length - slots) : [...Array(slots - ends.length).fill(0), ...ends], next = () => at.indexOf(Math.min(...at));
    const rest = list.map((run, i) => ({ run, i, ready: run.kind === 'file' ? Infinity : 0, known: true })), files = rest.filter((one) => one.ready), free = [], opens = [], known = [];
    // Only the first few are asked for their pieces, and the next one when one of those has begun.
    const ask = (from) => { const one = files.shift(); if (!one) return; const ms = this.readyIn(one.run, now); one.ready = from + (ms ?? 1); one.known = ms !== null; };
    for (let k = 0; k < PIECES.aheads; k++) ask(0);
    let last = null;
    while (rest.length) {
      const slot = next(), from = at[slot]; let k = rest.findIndex((one) => one.ready <= from);
      if (k < 0) { last ??= from; k = rest.reduce((best, one, j) => (one.ready < rest[best].ready ? j : best), 0); }
      const [one] = rest.splice(k, 1), begins = Math.max(from, one.ready);
      free[one.i] = Math.round(begins); opens[one.i] = Math.round(from); known[one.i] = one.known || from >= PIECES.lateMs;
      at[slot] = begins + this.turn(one.run) + GAP_MS;
      if (one.run.kind === 'file') ask(begins);
    }
    last = Math.round(last ?? at[next()]);
    // Whoever stands there and is ready goes before all behind it, also before those who begin sooner now because this one isn't.
    for (let i = list.length - 1, least = last; i >= 0; i--) { least = Math.min(least, opens[i]); opens[i] = least; }
    const can = !this.blocked() && !learning;
    // So many of them can be told theirs: behind a file of which nobody knows how long it takes, nobody knows the wait. A slot that is free is free.
    const sure = this.jobs.some((job) => !this.isSure(job.run)) ? 0 : list.findIndex((run) => !this.isSure(run)) + 1 || Infinity;
    return { free, opens, last, waits: can ? free.map((ms, i) => (known[i] && (i < sure || !ms) ? ms : null)) : null, wait: can && (sure === Infinity || !last) ? last : null, sure };
  }
  /** How long a run would wait that stood here with this turn, once somebody can begin. It is in no line, or in the other one. */
  waitAs(run) { const { opens, last } = this.look(), at = this.standsAt(run); return Math.max(at < 0 ? last : opens[at], run.kind === 'file' ? firstMs(run) ?? 0 : 0); }
  /** Before whom of the list it would stand, or -1 behind all. */
  standsAt(run) {
    const { marks, many } = this.look(), mine = this.mark(run, many.get(run.owner) ?? 0, many.get(`ip:${run.ipHash}`) ?? 0, Date.now());
    return marks.findIndex((m) => before(mine, m) < 0);
  }
  /** How long somebody would wait who came now, or null when nobody can say. */
  estimateFor(owner, ipHash = null) {
    if (this.blocked()) return null;
    const { waits, wait, opens, sure } = this.look(), at = this.standsAt({ id: '~', owner, ipHash, queuedAt: Date.now() });
    return at < 0 ? wait : waits && (at < sure || !opens[at]) ? opens[at] : null;
  }
  /** In how many ms a place in a full line gets free, about. */
  nextFreeMs() { const first = this.look().waits?.[0] ?? null; return first === null ? 120_000 : clamp(first, 5000, 600_000); }
  placeOf(id) {
    const { at, list, waits } = this.look(), i = at.get(id);
    return i === undefined ? { position: 0, inLine: list.length, estimateMs: null } : { position: i + 1, inLine: list.length, estimateMs: waits?.[i] ?? null };
  }
  shown(run) {
    const job = this.jobOf(run.id), ahead = this.aheadOf(run.id);
    if (run.status === 'running' && job) return { ms: Math.round(job.ms()), step: job.step, feed: job.shownFeed() };
    const feed = run.kind !== 'file' ? null : ahead ? { ...ahead.window.shown(), until: null } : wantsNothing(run);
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
      this.shutSince = blocked === 'memory' || this.blockedSince !== null ? this.shutSince ?? now : null;
      if (this.closed) { for (const { id } of [...this.ahead]) this.forget(id); this.called = null; } else { this.tooLong(this.look().list, now); this.lookAhead(this.look().list, now); }
      if (!blocked) this.fill();
      this.tellPlaces();
    } catch (err) { logger.error(`Machine learning: the line of the ${this.name}`, err.code ?? err.message); } finally { this.inTick = false; }
  }
  /** Whoever waited too long for a first start, or for a card that is off or busy with something else. When only its memory is missing it is there and comes back, so that may last far longer. */
  tooLong(list, now) {
    const { busyMs = Infinity, roomMs = Infinity } = this.numbers, longer = (since, most, run) => since !== null && now - Math.max(since, run.queuedAt) > most;
    for (const run of list) {
      const begun = run.startedAt !== null, blocked = longer(this.blockedSince, busyMs, run) || longer(this.shutSince, roomMs, run);
      if (!blocked && (begun || now - run.createdAt < this.numbers.waitMs)) continue;
      if (blocked && run.kind === 'file' && run.pass + run.part > 0) this.pause(run, 'card'); else { close(run, { status: 'failed', code: 'WAITED' }); if (run.workerId) tables().q.awaits.run({ id: run.id, workerId: run.workerId }); }
      this.forget(run.id);
    }
  }
  /** The first few runs with a file in the line get a small window, so that their pieces are here when their turn comes. A line to somebody's home is slower than any training, so several of them send at the same time. */
  lookAhead(list, now) {
    for (const [id, until] of this.aside) if (until <= now) this.aside.delete(id);
    const first = [], files = list.filter((run) => run.kind === 'file' && !isSentAway(run.id, run.createdAt) && !this.aside.has(run.id));
    // Whoever hasn't been there for a minute isn't asked for pieces first: the next one begins without waiting for that.
    while (files.length && first.length < PIECES.aheads) { const run = files.shift(); if (!this.aheadOf(run.id) && quietFor(run.id, run.queuedAt) > 6 * PIECES.awayMs) this.pause(run, 'away'); else first.push(run); }
    for (const { id } of [...this.ahead]) if (!first.some((run) => run.id === id)) this.forget(id);
    first.forEach((run, i) => this.lookAt(run, now, { next: i === 0, others: first.length + files.length > 1 }));
  }
  /** next: it is the first one. others: somebody stands behind it, or before. */
  lookAt(run, now, { next, others }) {
    const { q } = tables(), one = this.aheadOf(run.id) ?? this.open(run, new Window({ parts: run.parts, passes: run.passes, d: run.columns, max: PIECES.aheadBytes, at: [run.pass, run.part] })), { window } = one;
    q.setStatus.run({ id: run.id, from: 'queued', status: 'feeding' });
    if (!window.want().length) return;
    if (now - one.toldAt > PIECES.feedMs) this.tellFeed(one);
    // A slow line may fill its window in peace, but not for ever, and nobody waits for a visitor who is gone.
    if (window.ready()) { if (this.slow.has(run.id) && (quietFor(run.id, one.at) > PIECES.awayMs || now - Math.max(window.since, one.at) > PIECES.endMs)) this.slow.delete(run.id); return; }
    if (quietFor(run.id, one.at) > PIECES.awayMs && !window.arriving()) { this.forget(run.id); this.pause(run, 'away'); return; }
    // An empty slot waits for the first byte of the next one for 5 seconds. Somebody slow is not late: whoever is ready sooner begins sooner. But nobody needs longer for a piece than one may take.
    const waits = now - Math.max(window.since, one.at) - window.ours();
    // After a restart its page is there again, but may have been told to wait before it sends. Then the next one is asked, and this one again in a moment.
    if (!window.begun && !window.arriving() && isFromBefore(run.createdAt)) { if (others && waits >= PIECES.firstMs) { this.forget(run.id); this.aside.set(run.id, now + PIECES.firstMs); } return; }
    if (waits < (window.arriving() ? PIECES.endMs : next && !window.begun && this.hasSlot() && !this.work.free() ? PIECES.firstMs : PIECES.lateMs)) return;
    if (window.arriving() && !others) return;
    // It goes to the end of the line, and the third time it pauses. Whoever never sent anything pauses at once.
    const late = window.begun ? run.late + 1 : PIECES.lates;
    this.forget(run.id);
    if (late >= PIECES.lates) { this.pause(run, 'late'); return; }
    q.again.run({ id: run.id, at: now, late, attempt: run.attempt, pauses: 0 });
    note(new Diary(run.id), 'run.queued', { ...this.placeOf(run.id), where: this.name, why: 'late' });
  }
  open(run, window) {
    const one = { id: run.id, window, at: Date.now(), toldAt: 0, wish: null, soon: null, first: !window.begun && !isFromBefore(run.createdAt) };
    this.ahead.push(one);
    window.changed = () => { if (one.first && window.ready()) { one.first = false; firsts.learn(inPiece(run), Date.now() - one.at); } clearImmediate(one.soon); one.soon = setImmediate(() => { if (!this.ahead.includes(one)) return; this.tellFeed(one); if (this.hasSlot()) this.tick(); }); };
    this.tellFeed(one);
    return one;
  }
  /** Its window is gone: whoever sends stops at once, and hears when something is wanted again. */
  close(id, window) { this.slow.delete(id); window.close(); const run = tables().q.runById.get({ id }); if (run && !run.finishedAt) say(id, 'run.feed', wantsNothing(run)); }
  /** A run that gave the slot back keeps what was sent ahead, when it is one of the next ones with a file again. */
  hand(id, window) {
    const first = this.look().list.filter((run) => run.kind === 'file').slice(0, PIECES.aheads), run = first.find((one) => one.id === id);
    if (this.closed || !run) { this.close(id, window); return; }
    for (const one of [...this.ahead]) if (!first.some((r) => r.id === one.id)) this.forget(one.id);
    this.open(run, window);
  }
  tellFeed(one) {
    const shown = one.window.shown(), wish = JSON.stringify(shown.want);
    if (wish === one.wish && Date.now() - one.toldAt < PIECES.feedMs) return;
    Object.assign(one, { wish, toldAt: Date.now() });
    say(one.id, 'run.feed', { ...shown, until: null });
  }
  /** It sends nothing ahead any more, and nobody waits for the PC to fetch it. */
  forget(id) { const one = this.aheadOf(id); if (one) { this.ahead = this.ahead.filter((other) => other !== one); tables().q.setStatus.run({ id, from: 'feeding', status: 'queued' }); this.close(id, one.window); } if (this.called?.id === id) this.called = null; }

  /** Whoever's turn it is begins, as long as there is a slot. The PC fetches its run later: then one is called at a time. */
  fill() {
    while (this.hasSlot()) {
      const { list } = this.look(), next = list.find((run) => this.ready(run)) ?? list.find((run) => this.could(run)), many = this.jobs.length;
      if (next) this.work.start(next);
      if (this.jobs.length === many) return;
    }
  }
  /** The slot is his. Gives the Job, for the one who does the work. */
  begin(run, { workerId = null } = {}) {
    const { q } = tables();
    q.start.run({ id: run.id, at: Date.now(), workerId });
    const ahead = this.aheadOf(run.id), window = ahead ? ahead.window : run.kind === 'file' ? new Window({ parts: run.parts, passes: run.passes, d: run.columns, max: this.windowBytes(), at: [run.pass, run.part] }) : null;
    if (ahead) this.ahead = this.ahead.filter((one) => one !== ahead);
    this.called = null;
    this.places.delete(run.id);
    const job = new Job(this, q.runById.get({ id: run.id }), this.numbers, window), { pauses, attempt } = job.run;
    job.log.add('slot', { attempt: run.startedAt === null ? 1 : Math.max(2, (job.file ? pauses : 0) + attempt) });
    this.jobs.push(job);
    this.seen = null;
    return job;
  }
  /** From Job: the slot is free. turn: it only makes room, or had to end through no fault of its own, and doesn't stand behind the others for it. */
  free(job, status = null, { turn = false } = {}) {
    this.jobs = this.jobs.filter((one) => one !== job);
    this.seen = null;
    if (!turn) { this.served.delete(job.run.owner); this.served.set(job.run.owner, Date.now()); }
    if (this.served.size > 1000) this.served.delete(this.served.keys().next().value);
    if (status === 'done' && !job.file) this.pace.learn(job.run.model, job.run.ops, job.before);
    // Not from one whose visitor was away or too late: that says nothing about the next one.
    if (job.file && (status === 'done' || job.leaving === 'slice')) arrivals.learn(job.took * inPiece(job.run), Date.now() - job.since);
    // Twice, so that whoever asked meanwhile is answered between the end of this one and the beginning of the next.
    setImmediate(() => setImmediate(() => this.tick()));
  }
  /** What this process would know if it had been here before: [{ owner, finishedAt }], the latest first. */
  knew(served) { for (const { owner, finishedAt } of served.reverse()) { this.served.delete(owner); this.served.set(owner, finishedAt); } this.seen = null; }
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
  windowOf(id) { return this.jobOf(id)?.window ?? this.aheadOf(id)?.window ?? null; }
}

/** The same for the lines of the visitors: [{ rows, columns, passes, ms }] of files, the latest first. */
export const knewFiles = (runs) => { for (const { rows, columns, passes, ms } of runs.reverse()) arrivals.learn(rows * (columns + 1) * passes, ms); };

export const lanes = {};
/** on: the runs of before are being read right now, after a start. Until then nobody is told a wait. */
export function setLearning(on) { learning = on; for (const lane of Object.values(lanes)) lane.seen = null; }
let timer = null;
/** `every`: ms between two looks. Nothing of this runs while nobody waits or trains. */
export function addLane(lane) { lanes[lane.name] = lane; }
const busy = () => Object.values(lanes).some((lane) => lane.jobs.length || lane.rows().length);
const EVERY = Math.min(1000, PIECES.lateMs / 10, PIECES.awayMs / 5), hooks = [];
/** Called after each look at both lines: place.js. */
export const onLook = (then) => { hooks.push(then); };
const tickAll = () => { for (const lane of Object.values(lanes)) lane.tick(); for (const then of hooks) then(); };
export function look() {
  if (!available()) return;
  tickAll();
  if (timer || !busy()) return;
  timer = setInterval(() => { tickAll(); if (!busy()) { clearInterval(timer); timer = null; } }, EVERY);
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
    for (const one of [...lane.ahead, lane.called]) if (one && !q.runById.get({ id: one.id })) lane.forget(one.id);
  }
  lookSoon();
}
onWork('gone', letGoOfDeleted);
