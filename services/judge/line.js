// The API's half: it lets a press into the line, tells places and passes on what the judge says. It never waits for
// anything: what comes later goes to whoever listens.

import { monitorEventLoopDelay } from 'node:perf_hooks';
import logger from '../../helpers/logger.js';
import { publish } from './broker.js';
import { AWAY_MS, KEEP, LIMITS } from './config.js';
import { JudgeError, notFound, notReady } from './errors.js';
import { ending, passedOn, said, stoppedResult } from './events.js';
import { orderIn } from './input.js';
import { countTime, limitsFor, takePress } from './limits.js';
import { careful, order as inOrder, waits } from './order.js';
import * as store from './store.js';
import { listenForJudge } from './wire.js';

const TICK_MS = 1000, SOON_MS = 150, LAG_MS = 2000;
const GONE_MS = 2 * 60_000;                            // the judge is away for longer than a restart takes
const HISTORY_AGAIN_MS = 5000;

const ears = new Map();                                // id → Set of hear(event, last). event: { seq, type, bytes }, or null: ask again
const left = new Map();                                // id → when its last listener went
const live = new Map();                                // id → the events of a press that is at work
let wire = null, timers = [], delay = null, begun = Date.now();

const tell = (id, event, last = false) => { for (const hear of [...(ears.get(id) ?? [])]) hear(event, last); };
const hangUp = (id) => tell(id, null, true);

/** What the judge said of itself, or null when nothing was heard of it for too long. */
function judge(now = Date.now()) { const at = store.judgeNow(); return at && now - at.beatAt < AWAY_MS ? at : null; }

// ── Places ──────────────────────────────────────────────────────

/** id → { position, estimateMs }: how many are to be begun until it is its turn, itself counted, and when that will be. */
function places(now = Date.now()) {
  const { waiting, ...more } = store.line(now), { running } = more;
  // One that is prepared already, while the one before it still runs, is the first of them.
  const list = [...running.filter((r) => !r.startedAt), ...inOrder(waiting, { ...more, now })];
  const ms = careful(list, waits(list, { running: running.filter((r) => r.startedAt), slots: judge(now)?.slots || 1, now }), now);
  newest = { all: new Map(list.map((run, i) => [run.id, { position: i + 1, estimateMs: ms.get(run.id) }])), waiting, running, at: now };
  return newest;
}
let newest = null;
/** One that was looked up a moment ago is good enough, unless this run is newer. */
const placeOf = (id) => (newest && Date.now() - newest.at < 100 && newest.all.get(id)) || places().all.get(id);
const told = new Map();                                // id → what its listeners were told last
/** Tells a listener the place, or all of them. */
const sayPlace = (id, place, more = {}, hear = (event) => tell(id, event)) => { if (!place) return; told.set(id, place); hear(said(null, 'queued', { ...place, ...more }), false); };
function tellPlaces(now = places()) {
  for (const id of told.keys()) if (!now.all.has(id) || !ears.has(id)) told.delete(id);
  for (const id of ears.keys()) {
    const place = now.all.get(id), was = told.get(id);
    if (!place || (was && was.position === place.position && Math.abs(was.estimateMs - place.estimateMs) < 1000)) continue;
    sayPlace(id, place);
  }
}
let soon = null;
const placesSoon = () => { soon ??= setTimeout(() => { soon = null; guarded('places', tellPlaces); }, SOON_MS); soon.unref?.(); };

// ── What is over ────────────────────────────────────────────────

const WORDS = { accepted: 'Accepted', wrong: 'Wrong answer', time: 'Time limit exceeded', memory: 'Memory limit exceeded', error: 'Runtime error', compile: 'Compile error', output: 'Output limit exceeded' };
let book;                                              // services/algo, the history of every visitor
const history = () => { book ??= import('../algo/fromJudge.js').catch((err) => { if (err.code !== 'ERR_MODULE_NOT_FOUND') logger.error('[judge] the history is not there', err.code ?? err.message); return null; }); return book; };
/** What the history gets of it, or null when it isn't for the history. */
function forHistory(row) { const brief = row.status === 'done' && row.kept ? store.briefly(row.id) : null; return brief?.verdict in WORDS ? brief : null; }

const settling = new Map(), later = new Map();         // id → promise, id → not before this moment
/** Its time is counted and the history has it. → its name in there, or null. */
function settle(id) {
  if (settling.has(id)) return settling.get(id);
  const work = (async () => {
    const row = store.runOf(id);
    if (!row?.finishedAt) return null;
    if (row.told === 2) return row.saved;
    if (row.told === 0 && store.setCounted(id)) countTime(row);
    const brief = forHistory(row);
    let saved = null;
    if (brief) {
      const to = await history();
      if (to) try {
        const order = store.orderOf(id);
        if (!order) return null;                       // deleted in between
        ({ id: saved } = await to.keep({ runId: id, owner: row.owner, ip: row.ip, slug: row.slug, kind: row.kind, lang: row.lang, version: row.version, result: { ...brief, verdict: WORDS[brief.verdict] }, code: order.code }));
      } catch (err) { later.set(id, Date.now() + HISTORY_AGAIN_MS); logger.warn('[judge] the history did not take a run, it is tried again', err.code ?? err.message); return null; }
    }
    later.delete(id);
    store.setTold(id, saved ?? null);
    return saved ?? null;
  })().catch((err) => { later.set(id, Date.now() + HISTORY_AGAIN_MS); logger.error('[judge] a run could not be settled', err.code ?? err.message); return null; }).finally(() => settling.delete(id));
  settling.set(id, work);
  return work;
}
/** Tells the end of a run to those who listen, in the words that stand in the file, and sees to the rest. */
function finish(id, hear = ears.has(id) && ((event, last) => tell(id, event, last))) {
  live.delete(id);
  const row = store.runOf(id);
  if (!row) { if (hear) hear(null, true); return; }
  if (!row.finishedAt) return;
  if (!hear) { settle(id); return; }
  const { text, same } = store.textOf(id) ?? {}, kept = forHistory(row) !== null;
  hear(ending(row, text, same), !kept);
  const settled = settle(id);
  if (kept) settled.then((saved) => hear(said(null, 'saved', { id: saved }), true));
}

// ── The judge says something ────────────────────────────────────

/** text: what a program said, already as it goes to the page. */
function heard(m, text) {
  if (m.type === 'event') {
    const { id, seq, is } = m, before = is === 'compiling' ? [] : live.get(id) ?? [];
    if (m.old && live.get(id)?.some((e) => e.seq === seq)) return;
    const event = passedOn(m, text);
    live.set(id, [...before, event]);
    tell(id, event);
    if (is === 'compiling') placesSoon();
  } else if (m.type === 'over') { finish(m.id); placesSoon(); } else if (m.type === 'hello') for (const id of [...live.keys()]) if (!m.runs.includes(id)) cutOff(id);
}
/** It isn't at work any more: over, or back in the line. */
function cutOff(id) {
  live.delete(id);
  const row = store.runOf(id);
  if (!row || row.finishedAt) { finish(id); return; }
  if (row.status !== 'queued') return;
  sayPlace(id, places().all.get(id), { again: true });
}

// ── The clock ───────────────────────────────────────────────────

const guarded = (what, fn) => { try { fn(); } catch (err) { logger.error(`[judge] ${what}`, err.code ?? err.message); } };
const quietFor = (id, from, now) => (ears.has(id) ? 0 : now - Math.max(left.get(id) ?? 0, from, begun));
function tick(now = Date.now()) {
  for (const row of store.untold()) if (!settling.has(row.id) && (later.get(row.id) ?? 0) <= now) settle(row.id);
  const { waiting, running } = store.counts();
  if (!waiting && !running && !ears.size) return;
  const at = places(now), beat = store.judgeNow(), gone = !beat || now - beat.beatAt > GONE_MS;
  for (const run of at.waiting) {
    const code = gone && now - Math.max(run.queuedAt, begun) > AWAY_MS ? 'AWAY' : now - run.queuedAt > KEEP.waitMs ? 'WAITED' : run.kind !== 'submit' && quietFor(run.id, run.queuedAt, now) > KEEP.awayMs ? 'LEFT' : null;
    if (code && store.endWaiting(run.id, 'failed', code)) { at.all.delete(run.id); finish(run.id); }
  }
  // What the short way didn't tell, because it was away.
  const active = new Set([...at.waiting, ...at.running].map((r) => r.id));
  for (const id of [...ears.keys()]) if (!active.has(id) && !settling.has(id)) finish(id);
  tellPlaces(at);
}

export function startLine() {
  if (wire) return;
  begun = Date.now();
  // What has gathered in the log beside the file is written into it by the judge. The API would have to wait for the disk.
  store.tables().db.pragma('wal_autocheckpoint = 0');
  wire = listenForJudge({ hear: (m, text) => guarded('a message of the judge could not be read', () => heard(m, text)) });
  delay = monitorEventLoopDelay({ resolution: 10 });
  delay.enable();
  const every = (ms, what, fn) => { const t = setInterval(() => guarded(what, fn), ms); t.unref(); timers.push(t); };
  every(TICK_MS, 'the line could not be looked at', tick);
  every(LAG_MS, 'lag', () => { wire.send({ type: 'lag', ms: Math.max(0, delay.percentile(90) / 1e6 - 10) }); delay.reset(); });
  // The judge deletes what is old. When it isn't there nothing new comes, and this does the same in its place.
  every(5000, 'old runs could not be deleted', () => { if (!judge()) store.tidy(); for (const [id, at] of left) if (Date.now() - at > KEEP.waitMs) left.delete(id); });
}
export async function stopLine() {
  timers.forEach(clearInterval);
  timers = [];
  clearTimeout(soon);
  soon = null;
  delay?.disable();
  await Promise.allSettled([...settling.values()]);    // what goes into the history right now
  await wire?.close();
  wire = null;
}

// ── What a visitor can do ───────────────────────────────────────

const full = () => new JudgeError(503, 'FULL', 'Very many people are running code right now. Please try again in a minute.', { retryAfterMs: 30_000 });
/** What runs here now: the languages, none while the judge or its room isn't there. */
export const offer = () => { const at = judge(); return at?.ok ? at.languages : []; };

/** doorMs: whoever would have to wait for longer isn't let in. */
export function create(who, body, { doorMs = LIMITS.doorMs } = {}) {
  const now = Date.now(), at = judge(now);
  if (!at?.ok) throw notReady();
  if (store.size() > KEEP.fileBytes) throw full();
  const { order, same } = orderIn(body, at.languages), { kind, lang, version, slug = null } = order;
  const run = { id: store.newId(), owner: who.owner, ip: who.ip, kind, lang, version, slug, same, guess: store.guessOf({ kind, lang, version, slug }), kept: Number(!!slug && !order.only), queuedAt: now };
  const known = store.sameRun(same, now);
  if (known) {
    takePress(who);
    store.add({ ...run, status: 'done', made: known, finishedAt: now }, order);
    return { id: run.id, position: 0, estimateMs: 0 };
  }
  // The last third of the line is for those who have nothing in it yet.
  if (store.counts().waiting >= LIMITS.line * (store.countAt(who.ip) ? 1 : 1.5)) throw full();
  takePress(who);
  store.add(run, order);
  const place = places(now).all.get(run.id);
  // Its own place counts, not the length of the line: a first press stands before all second ones.
  if (place.estimateMs > doorMs && store.endWaiting(run.id, 'failed', 'WAITED')) throw full();
  wire?.send({ type: 'look' });
  publish(run.id);
  placesSoon();                                        // the others hear at once that somebody goes before them
  return { id: run.id, ...place };
}

const mine = (who, id) => { const row = store.runOf(id); if (!row || !who.owners.has(row.owner)) throw notFound(); return row; };

/** Everything that has happened and everything that comes goes to hear(event, last). → a function that ends it. */
export function follow(who, id, hear) {
  const row = mine(who, id);
  if (row.finishedAt) { finish(id, hear); return () => {}; }
  if (!ears.has(id)) ears.set(id, new Set());
  ears.get(id).add(hear);
  left.delete(id);
  if (!row.startedAt) sayPlace(id, placeOf(id), {}, hear); else for (const event of live.get(id) ?? []) hear(event, false);
  return () => {
    const all = ears.get(id);
    if (!all?.delete(hear) || all.size) return;
    ears.delete(id);
    left.set(id, Date.now());
  };
}

export function stop(who, id) {
  const row = mine(who, id);
  if (row.finishedAt) return;
  if (store.endWaiting(id, 'done', null, stoppedResult(row))) { finish(id); placesSoon(); return; }
  store.askStop(id);
  wire?.send({ type: 'stop', id });
}

export function status(who) {
  const at = judge(), { waiting, running } = store.counts();
  return { ready: !!at?.ok, languages: at?.languages ?? [], queue: { waiting, running, slots: at?.slots ?? 0 }, limits: limitsFor(who) };
}

/** Somebody deletes their account, what this browser has here, or one run of their history (saved). What the programs needed stays counted. */
export function forgetOwner(owner, saved = null) {
  const all = store.dropAll(owner, { saved });
  for (const { id, ip, cpuMs } of all) {
    live.delete(id);
    told.delete(id);
    hangUp(id);
    wire?.send({ type: 'stop', id });
    guarded('the time of a run could not be counted', () => countTime({ owner, ip, cpuMs }));
  }
  if (all.length) store.emptyLog();
}
export const lineNow = () => ({ ...store.counts(), listening: ears.size });
