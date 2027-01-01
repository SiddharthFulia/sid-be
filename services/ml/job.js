// A run that has the slot, in either place. The child process (lane.js) and the worker of the graphics card
// (card.js) tell it what happens; it writes that down, hands out the pieces of a file, watches the time, and
// ends in exactly one of these ways: done, failed, stopped, or back in the line with what it has learned.

import logger from '../../helpers/logger.js';
import { LIMITS, PIECES } from './config.js';
import { Curves } from './curves.js';
import { ENDS, endOf } from './errors.js';
import { Log, lastLines } from './facts.js';
import { addWork, isUsedUp, roomLeft, timeLeft } from './limits.js';
import { headAndRest } from './pack.js';
import { afterRun } from './pictures.js';
import { tables } from './schema.js';
import { Diary, addModel, dropEvents, dropGiven, endsAt, eventsAfter, inOne, modelIdOf, newId, showRun, sizeOf, wipeSoon, withLarge } from './store.js';
import { write } from './large.js';
import { isFromBefore, note, quietFor, say } from './stream.js';
import { asJson } from './thin.js';

const day = (at = Date.now()) => new Date(at).toISOString().slice(0, 10);
const AGAIN = 100;                                                     // ms. So long the slot of a line that is known to be slow waits for the next piece
const PAUSES = new Set(['late', 'away', 'visitor', 'time', 'card']);

/** The last line of a run, from wherever it ends. Everything a visitor may still ask for is in place before the event goes out. state: { id, bytes } of the trained model, which is written already. log: of its turn (facts.js). tested: on so many rows. */
export function close(run, { status, code = null, note: why = null, early = null, result = null, curves = null, state = null, tooLarge = false, scores = null, step = run.step, ms = run.ms, memory = run.memory, temperature = run.temperature, diary = new Diary(run.id), log = null, tested = 0 }) {
  const { q, p } = tables(), at = Date.now();
  if (!q.runById.get({ id: run.id })) { log?.take(); return; }           // deleted while its model was written
  let notKept = tooLarge ? 'TOO_LARGE' : null;
  dropGiven(run.id);
  if (run.finishedAt) p.dropFailed.run({ id: run.id });                  // only the result of a PC that was away comes after an end
  p.setResult.run({ id: run.id, result, curves: curves && JSON.stringify(curves), note: why });
  if (state) {
    notKept = state.bytes > LIMITS.stateBytes ? 'TOO_LARGE' : roomLeft(run.owner, 'models', state.bytes);
    if (!notKept) addModel(state.id, run.id, state.bytes);
  }
  inOne(() => {
    q.finish.run({ id: run.id, status, code, early, scores: scores && JSON.stringify(scores), step, ms: Math.round(ms), memory: Math.round(memory ?? 0), temperature: temperature ?? null, bytes: sizeOf(run.id), at, endsAt: endsAt(run.owner, at) });
    q.addDay.run({ day: day(at), model: run.model, lane: run.lane, ending: code ?? status, ms: Math.round(ms), waitedMs: Math.max(0, (run.startedAt ?? at) - run.createdAt), memory: Math.round(memory ?? 0), temperature: temperature ?? null });
  });
  lastLines(diary, log, { status, ms, code: code ?? early, tested, saved: state && !notKept ? state.bytes : 0 });
  const line = q.runById.get({ id: run.id }), shown = showRun(line, { modelId: modelIdOf(line) });
  if (status === 'failed') note(diary, 'run.failed', { run: shown, code, message: why ?? endOf(code, run.lane) });
  else note(diary, `run.${status}`, { run: shown, result: result ? JSON.parse(result) : null, ...(notKept && { notKept }) });
  q.setBytes.run({ id: run.id, bytes: sizeOf(run.id) });               // the last event has the result once more
  afterRun(run.owner);
}

export class Job {
  /** lane: line.js. window: of a run with a file. adopted: the PC goes on with it while this server was restarted. numbers: SERVER or CARD. hand: { stop(), pause(), kill() } of whoever does the work. */
  constructor(lane, run, numbers, window = null, { adopted = false } = {}) {
    Object.assign(this, { lane, run, numbers, window, hand: null, ended: false, leaving: null, stopping: false, asking: null, waitingSince: null, waited: 0, byUs: 0, learned: [], given: null });
    Object.assign(this, { before: run.ms, since: Date.now(), diary: new Diary(run.id), curves: new Curves(), written: 0, feedAt: 0, fresh: 0, took: 0, lates: run.late });
    Object.assign(this, { memory: run.memory, temperature: run.temperature, step: run.step, goesOn: run.kind === 'file' && run.pass + run.part > 0 });
    this.log = new Log(this.diary);
    if (this.goesOn || adopted || run.attempt > 1) this.remember(this.goesOn || adopted);
    if (window) { window.changed = () => this.moved(); window.atWork = true; window.resize(lane.windowBytes()); }
  }
  get file() { return this.run.kind === 'file'; }
  /** At work so far, in ms. */
  ms() { return this.before + (this.ended ? 0 : Date.now() - this.since); }
  /** How long it may still work. */
  left() { return Math.max(1000, Math.min((this.file ? this.numbers.streamMs : this.numbers.runMs) - this.before, Math.max(30_000, timeLeft(this.run.owner, this.lane.name) * 1000))); }

  /** After a pause or a restart the curves go on: their points stand in the events. One that begins anew leaves them behind. */
  remember(goesOn) {
    if (!goesOn) { const { diary } = this, { bytes } = diary; diary.bytes = 0; dropEvents(this.run.id, diary.seq).catch((err) => { diary.bytes += bytes; logger.warn('Machine learning: the events of a run that begins anew could not be cleared', err.code ?? err.message); }); return; }
    for (let after = 0, list; (list = eventsAfter(this.run.id, after)).length; after = list.at(-1).seq) for (const e of list) if (e.type === 'run.progress') { try { const was = JSON.parse(e.body); this.curves.add(was.points); this.log.knew(was); } catch { /* one picture less */ } }
  }
  /** bytes, ms: of its numbers in memory, and how long it took to get them there. */
  started({ rows = this.run.rows, features = this.run.columns, bytes = 0, ms = null } = {}) {
    if (this.ended) return;
    if (bytes > 0) this.log.add('loaded', { rows, columns: features, bytes, ms });
    note(this.diary, 'run.started', { attempt: this.run.attempt, goesOn: this.goesOn, rows, features });
    if (this.window) this.feed();
  }
  progress({ phase = null, step = 0, of = 0, points = [], memory = 0, temperature = null, load = null, frames, views, say: words, eq, put }) {
    if (this.ended) return;
    this.curves.add(points);
    this.step = step;
    this.memory = Math.max(this.memory ?? 0, memory || 0);
    if (Number.isFinite(temperature)) this.temperature = Math.max(this.temperature ?? -99, temperature);
    this.log.steps({ step, of, phase, frames, points });
    this.log.use({ memory, temperature, load });
    const pieces = this.learned.splice(0);
    note(this.diary, 'run.progress', { phase, step, of, ...(frames && { frames }), ...(words && { say: words }), ...(eq && { eq }), ...(put && { put }), points, ...(views && { views }), ...(pieces.length && { pieces }), ms: Math.round(this.ms()), memory: Math.round(memory || 0), ...(Number.isFinite(temperature) && { temperature }) });
    if (Date.now() - this.written < 2000) return;                        // the line in the big database: not with each event
    this.written = Date.now();
    tables().q.progress.run({ id: this.run.id, phase, step, steps: of, ms: Math.round(this.ms()), memory: Math.round(this.memory), temperature: this.temperature });
  }

  // ── The pieces of a file ──

  /** The next piece, for whoever learns: a pack, or null when the slot is to be given back (this.leaving says why). `ms`: gives undefined after so long without one. */
  next(pass, part, ms = Infinity) {
    const k = this.window.number(pass, part);
    if (this.given?.k === k) return Promise.resolve(this.given.pack);             // the answer got lost on its way to the PC
    if (k !== this.window.next) this.window.back([pass, part]);          // after a restart of this server the PC may be further than what is known here
    this.given = null;
    this.learnedTo(k);
    this.asking?.(undefined);
    if (!this.leaving && this.sliceIsOver()) this.leaving = 'slice';
    if (this.leaving) return Promise.resolve(null);
    const now = this.window.next === k ? this.window.take() : null;
    if (now) { this.came(now.ours); return Promise.resolve(this.hold(k, now.pack)); }
    this.waitingSince ??= Date.now();
    if (this.lane.slow.has(this.run.id)) { clearTimeout(this.lookTimer); this.lookTimer = setTimeout(() => { if (!this.ended) this.lookAtWait(Date.now()); }, AGAIN + 5); }
    return new Promise((resolve) => {
      const timer = Number.isFinite(ms) ? setTimeout(() => answer(undefined), ms) : null;
      const answer = (pack) => { clearTimeout(timer); if (this.asking === answer) this.asking = null; resolve(pack); };
      this.asking = answer;
      this.feed();
    });
  }
  hold(k, pack) { this.took += 1; this.held = { rows: headAndRest(pack, PIECES.headBytes).head.n, bytes: pack.length }; this.given = { k, pack: this.lane.resends ? pack : null }; if (!this.lane.resends) this.given = null; this.last = k; return pack; }
  learnedTo(k) {
    if (this.last === undefined || k <= this.last) return;
    const [pass, part] = this.window.pair(this.last);
    this.learned.push([pass, part]);
    this.log.piece({ pass: pass + 1, passes: this.run.passes, part: part + 1, parts: this.run.parts, ...this.held });
    if (this.learned.length > 64) this.learned.shift();
    this.fresh += 1;
    if (this.fresh >= PIECES.forgiven) this.lates = 0;
    this.last = undefined;
  }
  /** ours: what the server itself kept this piece waiting. That is not the fault of the line. */
  came(ours) {
    if (this.waitingSince) { const waits = Date.now() - this.waitingSince, kept = Math.min(waits, ours); this.waited += waits - kept; this.byUs += kept; }
    this.waitingSince = null;
  }
  /** How long the next piece has kept this slot waiting by now, without what the server took of it. */
  waits(now) { return this.waitingSince ? Math.max(0, now - this.waitingSince - this.window.ours()) : 0; }
  /**
   * A line that is slower than the training: the slot waits more than it works. Then somebody else has it while the next pieces
   * come, and this run goes on as soon as its window is full. What it has sent stays, and it keeps its turn. The next times it
   * is known already: then the slot is given back as soon as the window is empty, and next() doesn't wait for the beat to see it.
   */
  isSlow(now) {
    const waits = this.waits(now), waited = this.waited + waits, kept = this.byUs + now - this.waitingSince - waits, known = this.lane.slow.has(this.run.id);
    return (known ? waits >= AGAIN : waited > PIECES.slowMs && waited > (now - this.since - kept) / 2) && this.lane.rest(this.run) > PIECES.slowMs && this.lane.othersReady();
  }
  /** Something came into the window or went out of it. */
  moved() {
    if (this.ended) return;
    const answer = this.asking;
    if (answer && this.window.here.has(this.window.next)) {
      this.asking = null;                                                // first: taking a piece calls this again
      const { pass, part, pack, ours } = this.window.take();
      this.came(ours);
      answer(this.hold(this.window.number(pass, part), pack));
    }
    clearImmediate(this.soon);
    this.soon = setImmediate(() => this.feed());
  }
  shownFeed() { return this.window && !this.window.closed ? { ...this.window.shown(), until: this.waitingSince ? this.waitingSince + Math.round(this.window.ours()) + PIECES.lateMs : null } : null; }
  /** Said when the wish changes, and again every few seconds while something is missing. */
  feed() {
    if (this.ended || !this.window || this.window.closed) return;
    const shown = this.shownFeed(), wish = JSON.stringify([shown.want, shown.until]);
    if (wish === this.wish && Date.now() - this.feedAt < PIECES.feedMs) return;
    Object.assign(this, { wish, feedAt: Date.now() });
    say(this.run.id, 'run.feed', shown);
  }
  sliceIsOver() { return this.file && this.lane.sliceIsOver(this.run, Date.now() - this.since) && this.lane.othersReady(); }

  /** Does the slot wait too long for the next piece? */
  lookAtWait(now) {
    if (!this.waitingSince || this.leaving) return;
    const waits = this.waits(now), comes = this.window.arriving();
    // After a restart its page may not be back yet: then somebody else goes first, and it keeps its turn.
    if (!this.window.begun && !comes && isFromBefore(this.run.createdAt)) { if (waits > PIECES.firstMs && this.lane.othersReady()) this.leave('restart'); return; }
    // While a piece is visibly arriving and nobody else could go, there is nothing to win by letting go.
    if (waits > PIECES.lateMs && !comes) this.leave('late');
    else if (waits > PIECES.awayMs && !comes && quietFor(this.run.id, this.since) > PIECES.awayMs) this.leave('away');
    else if (waits > PIECES.lateMs ? this.lane.othersReady() : this.isSlow(now)) this.leave('slow');
  }

  // ── Looked at every second ──

  beat() {
    if (this.ended) return;
    const now = Date.now();
    if (this.file) {
      if (this.window.want().length && now - this.feedAt > PIECES.feedMs) this.feed();
      this.lookAtWait(now);
      if (!this.leaving && isUsedUp(this.run.owner, this.lane.name, this.since, Math.min(...this.lane.jobs.map((job) => job.since)), now)) this.leave('time');
    }
    this.hand?.beat?.(now);
  }
  /** Give the slot back at the next border of a piece. */
  leave(why) {
    if (this.ended || this.stopping || !this.file) return;
    this.leaving ??= why;
    if (this.asking) this.asking(null);
    this.hand?.pause?.();
  }
  /** The visitor has enough: the training ends now, and the scores and the model of what was learned have a few seconds. Written down too, or a restart in these seconds would begin the run anew. */
  stop() {
    if (this.ended || this.stopping) return;
    Object.assign(this, { stopping: true, stopBy: Date.now() + this.numbers.stopMs });
    if (this.asking) this.asking(null);
    try { tables().q.stopping.run({ id: this.run.id }); note(this.diary, 'run.stopping', { within: this.numbers.stopMs }); } finally { this.hand.stop(); }
  }

  // ── How it ends ──

  /** What a pause needs. body: packed JSON. Its file is written first, then the line points to it, then the one from before goes. */
  kept(at, body) { this.keeping = (this.keeping ?? Promise.resolve()).then(() => this.keep(at, body)); return this.keeping; }
  async keep([pass, part], body) {
    if (this.ended || body.length > LIMITS.keepBytes) return false;
    const { id } = this.run, file = `${id}.${newId()}`;
    try {
      await write('keeps', file, body);
      if (this.ended) { wipeSoon([['keeps', file]]); return false; }
      const { q, p } = tables(), before = p.keep.get({ id });
      p.setKeep.run({ id, pass, part, file, bytes: body.length });
      Object.assign(this.run, { pass, part });
      q.kept.run({ id, pass, part, bytes: sizeOf(id) });
      if (before) wipeSoon([['keeps', before.file]]);
      this.log.add('kept', { bytes: body.length });
      return true;
    } catch (err) { logger.warn('Machine learning: a run could not be kept', err.code ?? err.message); return false; }
  }
  /** counts: no visitor pays twice for a run that has to begin anew through no fault of theirs. */
  over(counts = true) {
    if (this.ended) return false;
    const ms = this.ms();
    if (counts) addWork(this.run.owner, this.run.ipHash, this.lane.name, this.since, Date.now());
    this.ended = true;
    this.before = ms;
    clearImmediate(this.soon); clearTimeout(this.lookTimer);
    if (this.asking) this.asking(null);
    this.hand?.kill?.();
    return true;
  }
  /**
   * How much of its work is still there: all of it, or what was kept before the PC went away. The time of the rest doesn't
   * count as its own, and the wait of everybody behind it isn't reckoned from it.
   */
  keptPart(why) { if (!['restart', 'room'].includes(why) || !this.window?.next) return 1; const { run, window } = this; return Math.min(1, (run.pass * run.parts + run.part) / window.next); }
  /** Back into the line, or a pause. What was kept last is what it goes on with. */
  letGo(why = this.leaving ?? 'slice') {
    if (this.stopping) { this.stopped(); return; }                       // told to stop while it was already giving back: it doesn't go on later
    if (!this.over(this.file)) return;
    const { q } = tables(), { id } = this.run, at = Date.now(), [step, ms] = this.file ? [this.step, Math.round(this.before * this.keptPart(why))] : [0, 0];
    q.progress.run({ id, phase: null, step, steps: this.run.steps, ms, memory: Math.round(this.memory ?? 0), temperature: this.temperature ?? null });
    const late = why === 'late' ? this.lates + 1 : this.lates, said = why === 'slow' ? 'late' : why, { slow } = this.lane;
    // Somebody with a slow line makes room again and again. All of that together is one turn.
    if (why === 'slow' && !slow.has(id)) slow.set(id, this.since);
    const aside = why === 'slow' && at - slow.get(id) < this.numbers.sliceMs;
    if (!aside) slow.delete(id);
    this.log.gave(said);
    if (PAUSES.has(why) && (why !== 'late' || late >= PIECES.lates)) { this.lane.pause(this.run, why, this.diary); if (this.window) this.lane.close(id, this.window); } else {
      // After a restart of the server, when that was too busy to begin, or when the PC had no room, it has the place it had. Everybody else goes to the end.
      const back = ['restart', 'busy', 'room'].includes(why);
      q.again.run({ id, at: back || aside ? this.run.queuedAt : at, late, attempt: back ? this.run.attempt : 0, pauses: back && (why !== 'room' || this.file) ? 0 : 1 });
      this.lane.free(this, null, { turn: back || aside });               // before it is asked where it stands now: what is at work counts
      note(this.diary, 'run.queued', { ...this.lane.placeOf(id), where: this.lane.name, why: said });
      if (this.window) { this.window.changed = null; this.window.atWork = false; if (!aside) this.window.resize(PIECES.aheadBytes); this.window.back([this.run.pass, this.run.part]); this.lane.hand(id, this.window); }
      return;
    }
    this.lane.free(this);
  }
  /** isStill(): asked when everything is written and only the line is missing. false: meanwhile something else became of this run. */
  async end({ model = null, isStill = () => true, ...how }) {
    if (!this.over()) return;
    this.lane.slow.delete(this.run.id);
    this.window?.close();
    let written = false;
    const last = (more) => { written = true; if (!isStill()) { this.log.take(); return; } close(this.run, { curves: this.curves.shown(), step: this.step, ms: this.before, memory: this.memory, temperature: this.temperature, diary: this.diary, log: this.log, ...how, ...more }); };
    try {
      // When its model can't be written a run still has its result.
      if (model) await withLarge('states', model, (id) => last({ state: { id, bytes: model.length } })).catch((err) => { if (written) throw err; logger.warn('Machine learning: a trained model could not be kept', err.code ?? err.message); });
      if (!written) last(model && { tooLarge: true });
    } catch (err) { logger.error('Machine learning: the end of a run could not be written down', err.code ?? err.message); }
    this.lane.free(this, how.status);
  }
  /** result: thinned already. state: packed JSON or null. */
  done({ result, state = null, tooLarge = false, isStill }) {
    const scores = result.scores ? { test: result.scores.test ?? null, train: result.scores.train ?? null } : null;
    const user = this.stopping || result.stopped === 'user';
    if (this.file && !this.ended && !user && !result.stopped && this.last !== undefined) this.learnedTo(this.last + 1);    // nobody asks for one after the last
    // Kept beside the result, because a list of runs must not read all their results for it: 50 large ones take 200 ms.
    const early = !user && ['time', 'memory'].includes(result.stopped) ? result.stopped : null;
    return this.end({ status: user ? 'stopped' : 'done', early, result: asJson(result, LIMITS.resultBytes), model: state, tooLarge, scores, tested: result.held?.rows ?? 0, isStill });
  }
  /** note: a sentence that may be shown, only for UNFIT. */
  failed(code, words = null) { if (this.stopping) this.end({ status: 'stopped' }); else this.end({ status: 'failed', code: ENDS[code] ? code : 'FAILED', note: code === 'UNFIT' && words ? String(words).slice(0, 300) : null }); }
  stopped() { this.end({ status: 'stopped' }); }
  /** The run was deleted: nothing of it is written down any more. */
  gone() { if (this.over()) { this.lane.slow.delete(this.run.id); this.log.take(); this.window?.close(); this.lane.free(this); } }
}